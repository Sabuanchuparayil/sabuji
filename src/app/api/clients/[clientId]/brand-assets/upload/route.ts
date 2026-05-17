import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { postToClientsService } from "@/lib/proxy-to-clients";
import { validateUploadedFile, sanitizeSvg } from "@/lib/fileValidation";
import { getBaseUrl, getServiceBaseUrl } from "@/lib/env";

export const runtime = "nodejs";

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

async function saveToLocal(
  file: File,
  sanitizedName: string,
  uploadDir: string
): Promise<{ url: string; fileKey: string }> {
  const ext = path.extname(sanitizedName) || ".bin";
  const fileKey = `${randomUUID()}${ext}`;
  await mkdir(uploadDir, { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, fileKey), buf);
  const baseUrl = getBaseUrl();
  return { url: `${baseUrl}/uploads/${fileKey}`, fileKey };
}

async function saveToS3(
  file: File,
  sanitizedName: string,
  cfg: Pick<ResolvedStorage, "bucket" | "accessKey" | "secretKey" | "region" | "cdnUrl">
): Promise<{ url: string; fileKey: string }> {
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const ext = path.extname(sanitizedName) || ".bin";
  const fileKey = `brand-assets/${randomUUID()}${ext}`;
  const bucket = cfg.bucket!;
  const region = cfg.region;
  const client = new S3Client({
    region,
    credentials: { accessKeyId: cfg.accessKey!, secretAccessKey: cfg.secretKey! },
  });
  const buf = Buffer.from(await file.arrayBuffer());
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: fileKey,
      Body: buf,
      ContentType: file.type || "application/octet-stream",
    })
  );
  const cdnUrl = cfg.cdnUrl;
  const url = cdnUrl
    ? `${cdnUrl.replace(/\/$/, "")}/${fileKey}`
    : `https://${bucket}.s3.${region}.amazonaws.com/${fileKey}`;
  return { url, fileKey };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const { clientId } = await params;
  if (!clientId) {
    return NextResponse.json({ error: "clientId required" }, { status: 400 });
  }

  let tokenError: string | null = null;
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }
    const assetType = (formData.get("type") as string)?.trim() || "image";
    const name = (formData.get("name") as string)?.trim() || null;
    const notes = (formData.get("notes") as string)?.trim() || null;

    const fileCategory = /^video/.test(file.type) ? "video" : /^application\/pdf|docx|pptx/.test(file.type) ? "document" : "image";
    const validation = await validateUploadedFile(file, fileCategory === "document" ? "document" : fileCategory === "video" ? "video" : "image");
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const sanitizedName = validation.sanitizedName ?? file.name;

    let uploadFile = file;
    const effectiveMime = validation.correctedMime ?? file.type;

    if (validation.correctedMime) {
      const buf = Buffer.from(await file.arrayBuffer());
      uploadFile = new File([buf], file.name, { type: effectiveMime });
    }

    if (effectiveMime === "image/svg+xml") {
      const rawText = await uploadFile.text();
      const sanitized = sanitizeSvg(rawText);
      if (!sanitized) {
        return NextResponse.json({ error: "Invalid SVG file" }, { status: 400 });
      }
      uploadFile = new File([sanitized], file.name, { type: "image/svg+xml" });
    }

    const storage = await resolveStorage();
    let url: string;
    let fileKey: string;
    if (storage.useS3 && storage.bucket && storage.accessKey && storage.secretKey) {
      const result = await saveToS3(uploadFile, sanitizedName, {
        bucket: storage.bucket,
        accessKey: storage.accessKey,
        secretKey: storage.secretKey,
        region: storage.region,
        cdnUrl: storage.cdnUrl,
      });
      url = result.url;
      fileKey = result.fileKey;
    } else {
      const result = await saveToLocal(uploadFile, sanitizedName, storage.uploadDir);
      url = result.url;
      fileKey = result.fileKey;
    }

    const res = await postToClientsService(
      request,
      `/clients/${clientId}/brand-assets`,
      { type: assetType, name: name ?? sanitizedName, url, fileKey, notes },
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: (err as { error?: string }).error ?? "Failed to create brand asset" },
        { status: res.status }
      );
    }
    const asset = await res.json();
    return NextResponse.json(asset, { status: 201 });
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "NO_TOKEN" || e.message === "TOKEN_INVALID") {
        tokenError = e.message;
      }
    }
    if (tokenError) {
      return NextResponse.json(
        { error: "Session expired. Please sign in again.", code: tokenError },
        { status: 401 }
      );
    }
    if (e instanceof Error && e.message === "SERVICE_CONFIG_MISSING") {
      return NextResponse.json(
        { error: "Upload service is unavailable" },
        { status: 503 }
      );
    }
    console.error("[brand-asset-upload] error:", e);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
