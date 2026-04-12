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
  region: string;
  cdnUrl?: string;
  uploadDir: string;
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
      region: d.AWS_REGION?.trim() || "us-east-1",
      cdnUrl: d.AWS_S3_PUBLIC_URL?.trim() || undefined,
      uploadDir: d.UPLOAD_DIR?.trim() || path.join(process.cwd(), "public", "uploads"),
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

  const envBucket = process.env.AWS_S3_BUCKET?.trim();
  const envKey = process.env.AWS_ACCESS_KEY_ID?.trim();
  const envSecret = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  let bucket = envBucket;
  let accessKey = envKey;
  let secretKey = envSecret;
  let region = process.env.AWS_REGION?.trim() || "us-east-1";
  let cdnUrl = process.env.AWS_S3_PUBLIC_URL?.trim();
  let uploadDir = process.env.UPLOAD_DIR?.trim();

  if (!bucket || !accessKey || !secretKey) {
    const remote = await resolveS3ConfigFromPlatform();
    if (remote) {
      bucket = bucket || remote.bucket;
      accessKey = accessKey || remote.accessKey;
      secretKey = secretKey || remote.secretKey;
      region = remote.region || region;
      cdnUrl = cdnUrl || remote.cdnUrl;
      uploadDir = uploadDir || remote.uploadDir;
    }
  }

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

  const baseDir = uploadDir
    ? path.isAbsolute(uploadDir)
      ? uploadDir
      : path.join(process.cwd(), uploadDir)
    : path.join(process.cwd(), "public", "uploads");
  const fileKey = `${randomUUID()}${ext}`;
  await mkdir(baseDir, { recursive: true });
  await writeFile(path.join(baseDir, fileKey), buffer);
  const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  return { url: `${appUrl.replace(/\/$/, "")}/uploads/${fileKey}`, fileKey };
}
