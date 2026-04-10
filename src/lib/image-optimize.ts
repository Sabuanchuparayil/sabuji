interface OptimizeOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: "webp" | "jpeg";
}

/**
 * Resize and optionally convert an image file client-side before upload.
 * Returns the original file unchanged for SVGs, GIFs, and small images (<100 KB).
 */
export async function optimizeImage(
  file: File,
  options: OptimizeOptions = {},
): Promise<File> {
  const {
    maxWidth = 2048,
    maxHeight = 2048,
    quality = 0.85,
    format = "webp",
  } = options;

  if (!file.type.startsWith("image/")) return file;
  if (file.type === "image/svg+xml" || file.type === "image/gif") return file;
  if (file.size < 100_000) return file;

  return new Promise<File>((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width <= maxWidth && height <= maxHeight) {
        resolve(file);
        return;
      }
      const ratio = Math.min(maxWidth / width, maxHeight / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const ext = format === "webp" ? "webp" : "jpg";
          const optimized = new File(
            [blob],
            file.name.replace(/\.\w+$/, `.${ext}`),
            { type: `image/${format}` },
          );
          resolve(optimized.size < file.size ? optimized : file);
        },
        `image/${format}`,
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
