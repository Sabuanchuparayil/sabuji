import sharp from "sharp";

const DOWNLOAD_TIMEOUT = 15_000;
const LOGO_MAX_RATIO = 0.12;
const LOGO_PADDING_RATIO = 0.04;
const LOGO_MIN_PX = 40;

/**
 * Programmatically overlay a brand logo onto a generated image.
 * The logo is placed in the bottom-right corner at a tasteful size
 * (max 15% of the shorter image dimension) with slight padding.
 *
 * Returns a base64 data URI of the composited PNG.
 */
export async function overlayLogoOnImage(
  imageUrlOrDataUri: string,
  logoUrl: string,
): Promise<string> {
  let imageBuf: Buffer;
  try {
    imageBuf = await downloadToBuffer(imageUrlOrDataUri);
  } catch (err) {
    console.warn("[logo-overlay] failed to load base image, returning unchanged:", err instanceof Error ? err.message : err);
    return imageUrlOrDataUri;
  }

  let logoBuf: Buffer;
  try {
    logoBuf = await downloadToBuffer(logoUrl);
  } catch (err) {
    console.warn("[logo-overlay] failed to download logo, returning image without logo:", err instanceof Error ? err.message : err);
    return imageUrlOrDataUri;
  }

  try {
    const baseImage = sharp(imageBuf);
    const baseMeta = await baseImage.metadata();
    const baseW = baseMeta.width ?? 1024;
    const baseH = baseMeta.height ?? 1024;

    const shortSide = Math.min(baseW, baseH);
    const maxLogoDim = Math.max(LOGO_MIN_PX, Math.round(shortSide * LOGO_MAX_RATIO));
    const padding = Math.max(8, Math.round(shortSide * LOGO_PADDING_RATIO));

    const resizedLogo = await sharp(logoBuf)
      .resize({ width: maxLogoDim, height: maxLogoDim, fit: "inside", withoutEnlargement: true })
      .ensureAlpha()
      .png()
      .toBuffer();

    const logoMeta = await sharp(resizedLogo).metadata();
    const logoW = logoMeta.width ?? maxLogoDim;
    const logoH = logoMeta.height ?? maxLogoDim;

    const left = baseW - logoW - padding;
    const top = baseH - logoH - padding;

    // Ensure logo is fully within image bounds with a minimum inset of 4px.
    const safeLeft = Math.max(4, Math.min(left, baseW - logoW - 4));
    const safeTop = Math.max(4, Math.min(top, baseH - logoH - 4));

    const result = await baseImage
      .composite([{ input: resizedLogo, left: safeLeft, top: safeTop }])
      .png()
      .toBuffer();

    return `data:image/png;base64,${result.toString("base64")}`;
  } catch (err) {
    console.warn("[logo-overlay] composite failed, returning image without logo:", err instanceof Error ? err.message : err);
    return imageUrlOrDataUri;
  }
}

function dataUriToBuffer(dataUri: string): Buffer | null {
  const match = dataUri.match(/^data:[^;]+;base64,(.+)$/);
  if (!match) return null;
  return Buffer.from(match[1], "base64");
}

async function downloadToBuffer(url: string): Promise<Buffer> {
  if (url.startsWith("data:")) {
    const buf = dataUriToBuffer(url);
    if (!buf) throw new Error("Invalid logo data URI");
    return buf;
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT) });
  if (!res.ok) throw new Error(`Logo download failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
