/**
 * Server-side file upload validation.
 * Validates MIME type, extension, file size, and magic bytes.
 */

export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;  // 10 MB
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024;  // 100 MB
export const MAX_DOCUMENT_SIZE = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_IMAGE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/gif': ['.gif'],
  'image/webp': ['.webp'],
  'image/svg+xml': ['.svg'],
};

export const ALLOWED_VIDEO_TYPES: Record<string, string[]> = {
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov'],
};

export const ALLOWED_DOCUMENT_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
};

const ALL_ALLOWED_TYPES = {
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
  ...ALLOWED_DOCUMENT_TYPES,
};

// Magic byte signatures for common file types
const MAGIC_BYTES: { mime: string; bytes: number[]; offset?: number }[] = [
  { mime: 'image/jpeg', bytes: [0xFF, 0xD8, 0xFF] },
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4E, 0x47] },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46], offset: 0 }, // RIFF
  { mime: 'video/mp4', bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 },  // ftyp
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] },       // %PDF
];

/** Detect actual MIME type from file content magic bytes. */
function detectMimeFromBytes(bytes: Uint8Array): string | null {
  for (const m of MAGIC_BYTES) {
    const offset = m.offset ?? 0;
    if (bytes.length < offset + m.bytes.length) continue;
    if (m.bytes.every((b, i) => bytes[offset + i] === b)) {
      if (m.mime === 'image/webp' && bytes.length >= 12) {
        const webpSig = [0x57, 0x45, 0x42, 0x50];
        if (!webpSig.every((b, i) => bytes[8 + i] === b)) continue;
      }
      return m.mime;
    }
  }
  return null;
}

async function detectMimeFromFile(file: File): Promise<string | null> {
  try {
    const slice = file.slice(0, 16);
    const buffer = await slice.arrayBuffer();
    return detectMimeFromBytes(new Uint8Array(buffer));
  } catch {
    return null;
  }
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  category?: 'image' | 'video' | 'document';
  sanitizedName?: string;
  /** Set when magic bytes detected a different (but still allowed) type than declared. */
  correctedMime?: string;
}

/**
 * Validate an uploaded file for type, size, and content integrity.
 */
export async function validateUploadedFile(
  file: File,
  allowedCategory?: 'image' | 'video' | 'document' | 'any'
): Promise<FileValidationResult> {
  // 1. Check file exists and has content
  if (!file || file.size === 0) {
    return { valid: false, error: 'File is empty or missing' };
  }

  // 2. Check MIME type — try content detection if browser-declared type is unknown
  let mimeType = file.type.toLowerCase();
  if (!ALL_ALLOWED_TYPES[mimeType]) {
    const detected = await detectMimeFromFile(file);
    if (detected && ALL_ALLOWED_TYPES[detected]) {
      mimeType = detected;
    } else {
      return {
        valid: false,
        error: `File type "${file.type || 'unknown'}" is not allowed. Accepted: images (JPEG, PNG, GIF, WebP, SVG), videos (MP4, WebM, MOV), documents (PDF, DOCX, PPTX).`,
      };
    }
  }
  const allowedExtensions = ALL_ALLOWED_TYPES[mimeType];

  // 3. Determine category
  let category: 'image' | 'video' | 'document';
  if (ALLOWED_IMAGE_TYPES[mimeType]) category = 'image';
  else if (ALLOWED_VIDEO_TYPES[mimeType]) category = 'video';
  else category = 'document';

  // 4. Check category filter
  if (allowedCategory && allowedCategory !== 'any' && category !== allowedCategory) {
    return {
      valid: false,
      error: `Expected ${allowedCategory} file, got ${category}.`,
    };
  }

  // 5. Check file extension matches MIME (skip if type was auto-detected)
  const ext = getExtension(file.name).toLowerCase();
  if (ext && allowedExtensions && mimeType === file.type.toLowerCase() && !allowedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `File extension "${ext}" doesn't match content type "${mimeType}".`,
    };
  }

  // 6. Check file size
  const maxSize =
    category === 'video' ? MAX_VIDEO_SIZE :
    category === 'document' ? MAX_DOCUMENT_SIZE :
    MAX_IMAGE_SIZE;

  if (file.size > maxSize) {
    const maxMB = Math.round(maxSize / 1024 / 1024);
    return {
      valid: false,
      error: `File is too large (${Math.round(file.size / 1024 / 1024)}MB). Maximum for ${category} files is ${maxMB}MB.`,
    };
  }

  // 7. Verify magic bytes — auto-correct MIME if content is a valid allowed type
  const magicResult = await checkMagicBytes(file, mimeType);
  if (magicResult.rejected) {
    return {
      valid: false,
      error: magicResult.error ?? 'File content does not match its declared type. The file may be corrupted or tampered with.',
    };
  }
  const resolvedMime = magicResult.correctedMime ?? mimeType;
  if (resolvedMime !== mimeType) {
    if (ALLOWED_IMAGE_TYPES[resolvedMime]) category = 'image';
    else if (ALLOWED_VIDEO_TYPES[resolvedMime]) category = 'video';
    else category = 'document';
  }

  // 8. Sanitize filename (remove path traversal, special chars)
  const sanitizedName = sanitizeFilename(file.name);

  return { valid: true, category, sanitizedName, correctedMime: magicResult.correctedMime };
}

/**
 * Sanitize SVG content by stripping elements and attributes that can execute scripts.
 * Returns sanitized string or null if the content is not valid SVG.
 */
export function sanitizeSvg(raw: string): string | null {
  if (!raw.includes('<svg')) return null;

  const DANGEROUS_TAGS = /(<\s*\/?\s*(script|iframe|object|embed|applet|form|meta|link|base|foreignObject)\b[^>]*>)/gi;
  const EVENT_ATTRS = /\s+on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
  const HREF_SCRIPT = /\b(href|xlink:href)\s*=\s*["']\s*javascript:/gi;
  const DATA_URI_SCRIPT = /\bdata:\s*text\/html/gi;

  const sanitized = raw
    .replace(DANGEROUS_TAGS, '')
    .replace(EVENT_ATTRS, '')
    .replace(HREF_SCRIPT, 'href="about:blank"')
    .replace(DATA_URI_SCRIPT, 'data:text/plain');

  const stripped = sanitized.replace(/<[^>]*>/g, '').trim();
  if (!stripped && !/<svg[^>]*>[\s\S]*<\/svg>/i.test(sanitized)) return null;

  return sanitized;
}

async function checkMagicBytes(
  file: File,
  declaredMime: string,
): Promise<{ rejected: boolean; correctedMime?: string; error?: string }> {
  if (declaredMime === 'image/svg+xml') return { rejected: false };
  if (declaredMime.includes('openxmlformats')) return { rejected: false };

  const matchingMagic = MAGIC_BYTES.filter((m) => m.mime === declaredMime);
  if (matchingMagic.length === 0) return { rejected: false };

  try {
    const slice = file.slice(0, 16);
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    const declaredMatch = matchingMagic.some((m) => {
      const offset = m.offset ?? 0;
      return m.bytes.every((b, i) => bytes[offset + i] === b);
    });
    if (declaredMatch) return { rejected: false };

    const actualMime = detectMimeFromBytes(bytes);
    if (actualMime && ALL_ALLOWED_TYPES[actualMime]) {
      return { rejected: false, correctedMime: actualMime };
    }

    return {
      rejected: true,
      error: `File content does not match its declared type (${declaredMime}). The file may be corrupted or saved in a different format.`,
    };
  } catch {
    return { rejected: false };
  }
}

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot) : '';
}

function sanitizeFilename(name: string): string {
  // Remove path components
  const basename = name.split(/[/\\]/).pop() || 'file';
  // Remove non-alphanumeric except dots, hyphens, underscores
  return basename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
}
