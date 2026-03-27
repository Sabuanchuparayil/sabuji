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

async function resolveStorage(): Promise<ResolvedStorage> {
  const envBucket = process.env.AWS_S3_BUCKET?.trim();
  const envKey = process.env.AWS_ACCESS_KEY_ID?.trim();
  const envSecret = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  if (envBucket && envKey && envSecret) {
    return {
      useS3: true,
      uploadDir: DEFAULT_UPLOAD_DIR,
      bucket: envBucket,
      accessKey: envKey,
      secretKey: envSecret,
      region: process.env.AWS_REGION?.trim() || "us-east-1",
      cdnUrl: process.env.AWS_S3_PUBLIC_URL?.trim(),
    };
  }
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (!token) {
    return { useS3: false, uploadDir: DEFAULT_UPLOAD_DIR, region: "us-east-1" };
  }
  try {
    const base = getServiceBaseUrl("platform").replace(/\/$/, "");
    const keys =
      "AWS_S3_BUCKET,AWS_ACCESS_KEY_ID,AWS_SECRET_ACCESS_KEY,AWS_REGION,AWS_S3_PUBLIC_URL,UPLOAD_DIR";
    const r = await fetch(`${base}/internal/settings/${keys}`, {
      headers: { "x-internal-token": token },
      cache: "no-store",
    });
    if (!r.ok) return { useS3: false, uploadDir: DEFAULT_UPLOAD_DIR, region: "us-east-1" };
    const d = (await r.json()) as Record<string, string | null>;
    const bucket = d.AWS_S3_BUCKET?.trim() || undefined;
    const accessKey = d.AWS_ACCESS_KEY_ID?.trim() || undefined;
    const secretKey = d.AWS_SECRET_ACCESS_KEY?.trim() || undefined;
    const useS3 = !!(bucket && accessKey && secretKey);
    const uploadDir = d.UPLOAD_DIR?.trim()
      ? path.isAbsolute(d.UPLOAD_DIR.trim())
        ? d.UPLOAD_DIR.trim()
        : path.join(process.cwd(), d.UPLOAD_DIR.trim())
      : DEFAULT_UPLOAD_DIR;
    return {
      useS3,
      uploadDir,
      bucket,
      accessKey,
      secretKey,
      region: d.AWS_REGION?.trim() || "us-east-1",
      cdnUrl: d.AWS_S3_PUBLIC_URL?.trim() || undefined,
    };
  } catch {
    return { useS3: false, uploadDir: DEFAULT_UPLOAD_DIR, region: "us-east-1" };
  }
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
