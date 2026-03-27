const REMOVEBG_URL = "https://api.remove.bg/v1.0/removebg";

/** Calls remove.bg; returns PNG with alpha. */
export async function removeBackgroundToPng(imageBytes: Buffer, apiKey: string): Promise<Buffer> {
  const form = new FormData();
  form.append("image_file", new Blob([new Uint8Array(imageBytes)]), "source.jpg");
  form.append("size", "auto");
  const res = await fetch(REMOVEBG_URL, {
    method: "POST",
    headers: { "X-Api-Key": apiKey },
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`remove.bg failed (${res.status}): ${errText.slice(0, 400)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/** White background, 1024×1024 contain, JPEG for marketplace thumbnails. */
export async function toMarketplaceJpeg(pngWithAlpha: Buffer): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  return sharp(pngWithAlpha)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .resize(1024, 1024, {
      fit: "contain",
      position: "centre",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}
