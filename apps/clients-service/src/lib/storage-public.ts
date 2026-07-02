/**
 * Persist generated media (e.g. MP4) to S3 or local uploads — same env contract as BFF uploads.
 */
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

async function resolveS3ConfigFromPlatform(): Promise<{
  bucket?: string;
  accessKey?: string;
  secretKey?: string;
  region?: string;
  cdnUrl?: string;
  uploadDir?: string;
} | null> {
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (!token) return null;
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  const keys = "AWS_S3_BUCKET,AWS_ACCESS_KEY_ID,AWS_SECRET_ACCESS_KEY,AWS_REGION,AWS_S3_PUBLIC_URL,UPLOAD_DIR";
  try {
    const r = await internalFetch(`${platformUrl}/internal/settings/${keys}`);
    if (!r.ok) return null;
    const d = (await r.json()) as Record<string, string | null>;
    return {
      bucket: d.AWS_S3_BUCKET?.trim() || undefined,
      accessKey: d.AWS_ACCESS_KEY_ID?.trim() || undefined,
      secretKey: d.AWS_SECRET_ACCESS_KEY?.trim() || undefined,
      region: d.AWS_REGION?.trim() || undefined,
      cdnUrl: d.AWS_S3_PUBLIC_URL?.trim() || undefined,
      uploadDir: d.UPLOAD_DIR?.trim() || undefined,
    };
  } catch {
    return null;
  }
}

export async function persistPublicMediaBuffer(
  buffer: Buffer,
  opts: { contentType: string; fileExt: string; folder: string },
): Promise<{ url: string; fileKey: string }> {
  const ext = opts.fileExt.startsWith(".") ? opts.fileExt : `.${opts.fileExt}`;
  const folder = opts.folder.replace(/\/$/, "");

  // DB-first precedence: admin-panel values are the source of truth, env vars only
  // fill blanks. This matches platform-service `resolveSetting()` semantics.
  const envBucket = process.env.AWS_S3_BUCKET?.trim();
  const envKey = process.env.AWS_ACCESS_KEY_ID?.trim();
  const envSecret = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const envRegion = process.env.AWS_REGION?.trim();
  const envCdn = process.env.AWS_S3_PUBLIC_URL?.trim();
  const envUploadDir = process.env.UPLOAD_DIR?.trim();

  const remote = await resolveS3ConfigFromPlatform();

  const bucket = remote?.bucket || envBucket;
  const accessKey = remote?.accessKey || envKey;
  const secretKey = remote?.secretKey || envSecret;
  const region = remote?.region || envRegion || "us-east-1";
  const cdnUrl = remote?.cdnUrl || envCdn;
  const uploadDir = remote?.uploadDir || envUploadDir;

  if (bucket && accessKey && secretKey) {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const fileKey = `${folder}/${randomUUID()}${ext}`;
    const client = new S3Client({
      region,
      credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
    });
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: fileKey,
        Body: buffer,
        ContentType: opts.contentType || "application/octet-stream",
      }),
    );
    const url = cdnUrl
      ? `${cdnUrl.replace(/\/$/, "")}/${fileKey}`
      : `https://${bucket}.s3.${region}.amazonaws.com/${fileKey}`;
    return { url, fileKey };
  }

  // Only the Next.js BFF serves GET /uploads/* from local disk. clients-service (and
  // other backends) write to their own ephemeral filesystem — URLs like
  // https://www.sabujipro.com/uploads/… 404 because the file is not on the BFF.
  if (!canServeLocalPublicUploads()) {
    throw new Error(
      "S3 not fully configured (AWS_S3_BUCKET + credentials required). " +
        "Set Admin → Storage, or keep inline data URIs for preview.",
    );
  }
  const baseDir = uploadDir
    ? path.isAbsolute(uploadDir)
      ? uploadDir
      : path.join(process.cwd(), uploadDir)
    : path.join(process.cwd(), "public", "uploads");
  const fileKey = `${randomUUID()}${ext}`;
  await mkdir(baseDir, { recursive: true });
  await writeFile(path.join(baseDir, fileKey), buffer);
  const { publicAppOrigin } = await import("@sabuji/shared");
  const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || publicAppOrigin();
  return { url: `${appUrl.replace(/\/$/, "")}/uploads/${fileKey}`, fileKey };
}

/** True when this process can write to local disk and expose files at {APP_URL}/uploads/… */
function canServeLocalPublicUploads(): boolean {
  const svc = process.env.RAILWAY_SERVICE_NAME?.trim().toLowerCase();
  if (svc && svc !== "bff" && svc !== "web") return false;
  return true;
}

/** True when external platforms (Meta, X, etc.) can fetch the media over HTTP(S). */
export function isPublicMediaUrl(url: string | null | undefined): boolean {
  const t = url?.trim() ?? "";
  return t.startsWith("http://") || t.startsWith("https://");
}

/**
 * Convert a `data:` URI to a public URL by uploading it to S3/local storage.
 * Returns the input unchanged if it's already an `http(s):` URL.
 *
 * Required for AI-generated images that need to be fetched by external services
 * (e.g. Facebook /photos, Instagram media containers) — those APIs cannot
 * dereference `data:` URIs.
 */
export async function ensurePublicMediaUrl(
  urlOrDataUri: string | null | undefined,
  opts: { folder: string },
): Promise<string | null> {
  if (!urlOrDataUri) return null;
  if (!urlOrDataUri.startsWith("data:")) return urlOrDataUri;

  const match = urlOrDataUri.match(/^data:([^;,]+);base64,(.+)$/i);
  if (!match) return urlOrDataUri;
  const contentType = match[1].split(";")[0].trim() || "image/png";
  const buffer = Buffer.from(match[2], "base64");
  const ext = mimeToExt(contentType);
  try {
    const { url } = await persistPublicMediaBuffer(buffer, {
      contentType,
      fileExt: ext,
      folder: opts.folder,
    });
    return url;
  } catch (err) {
    console.warn(
      "[storage-public] failed to persist data URI, returning original:",
      err instanceof Error ? err.message : err,
    );
    return urlOrDataUri;
  }
}

function mimeToExt(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes("png")) return "png";
  if (lower.includes("jpeg") || lower.includes("jpg")) return "jpg";
  if (lower.includes("webp")) return "webp";
  if (lower.includes("gif")) return "gif";
  if (lower.includes("svg")) return "svg";
  if (lower.includes("mp4")) return "mp4";
  if (lower.includes("webm")) return "webm";
  if (lower.includes("quicktime") || lower.includes("mov")) return "mov";
  return "bin";
}
