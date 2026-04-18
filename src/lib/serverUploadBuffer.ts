import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { getBaseUrl, getServiceBaseUrl } from "@/lib/env";

const DEFAULT_UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "public", "uploads");

type ResolvedStorage = {
  useS3: boolean;
  uploadDir: string;
  bucket?: string;
  accessKey?: string;
  secretKey?: string;
  region: string;
  cdnUrl?: string;
};

/** DB-first precedence: admin panel values win, env vars only fill blanks. */
async function resolveStorage(): Promise<ResolvedStorage> {
  const envBucket = process.env.AWS_S3_BUCKET?.trim();
  const envKey = process.env.AWS_ACCESS_KEY_ID?.trim();
  const envSecret = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const envRegion = process.env.AWS_REGION?.trim();
  const envCdn = process.env.AWS_S3_PUBLIC_URL?.trim();
  const envUploadDir = process.env.UPLOAD_DIR?.trim();

  let dbBucket: string | undefined;
  let dbKey: string | undefined;
  let dbSecret: string | undefined;
  let dbRegion: string | undefined;
  let dbCdn: string | undefined;
  let dbUploadDir: string | undefined;

  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (token) {
    try {
      const base = getServiceBaseUrl("platform").replace(/\/$/, "");
      const keys =
        "AWS_S3_BUCKET,AWS_ACCESS_KEY_ID,AWS_SECRET_ACCESS_KEY,AWS_REGION,AWS_S3_PUBLIC_URL,UPLOAD_DIR";
      const r = await fetch(`${base}/internal/settings/${keys}`, {
        headers: { "x-internal-token": token },
        cache: "no-store",
      });
      if (r.ok) {
        const d = (await r.json()) as Record<string, string | null>;
        dbBucket = d.AWS_S3_BUCKET?.trim() || undefined;
        dbKey = d.AWS_ACCESS_KEY_ID?.trim() || undefined;
        dbSecret = d.AWS_SECRET_ACCESS_KEY?.trim() || undefined;
        dbRegion = d.AWS_REGION?.trim() || undefined;
        dbCdn = d.AWS_S3_PUBLIC_URL?.trim() || undefined;
        dbUploadDir = d.UPLOAD_DIR?.trim() || undefined;
      }
    } catch { /* fall through to env */ }
  }

  const bucket = dbBucket || envBucket;
  const accessKey = dbKey || envKey;
  const secretKey = dbSecret || envSecret;
  const region = dbRegion || envRegion || "us-east-1";
  const cdnUrl = dbCdn || envCdn;
  const uploadDirRaw = dbUploadDir || envUploadDir;
  const uploadDir = uploadDirRaw
    ? path.isAbsolute(uploadDirRaw)
      ? uploadDirRaw
      : path.join(process.cwd(), uploadDirRaw)
    : DEFAULT_UPLOAD_DIR;

  const useS3 = !!(bucket && accessKey && secretKey);
  return { useS3, uploadDir, bucket, accessKey, secretKey, region, cdnUrl };
}

/** Persist a buffer the same way client creative uploads do (S3 or local public/uploads). */
export async function persistPublicBuffer(
  buffer: Buffer,
  opts: { contentType: string; fileExt: string; s3KeyFolder: string }
): Promise<{ url: string; fileKey: string }> {
  const ext = opts.fileExt.startsWith(".") ? opts.fileExt : `.${opts.fileExt}`;
  const storage = await resolveStorage();

  if (storage.useS3 && storage.bucket && storage.accessKey && storage.secretKey) {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const fileKey = `${opts.s3KeyFolder.replace(/\/$/, "")}/${randomUUID()}${ext}`;
    const client = new S3Client({
      region: storage.region,
      credentials: {
        accessKeyId: storage.accessKey,
        secretAccessKey: storage.secretKey,
      },
    });
    await client.send(
      new PutObjectCommand({
        Bucket: storage.bucket,
        Key: fileKey,
        Body: buffer,
        ContentType: opts.contentType || "application/octet-stream",
      })
    );
    const cdnUrl = storage.cdnUrl;
    const url = cdnUrl
      ? `${cdnUrl.replace(/\/$/, "")}/${fileKey}`
      : `https://${storage.bucket}.s3.${storage.region}.amazonaws.com/${fileKey}`;
    return { url, fileKey };
  }

  const fileKey = `${randomUUID()}${ext}`;
  const dir = storage.uploadDir;
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, fileKey);
  await writeFile(filePath, buffer);
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}/uploads/${fileKey}`;
  return { url, fileKey };
}
