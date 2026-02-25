import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { postToClientsService } from "@/lib/proxy-to-clients";
import { validateUploadedFile } from "@/lib/fileValidation";
import { getBaseUrl } from "@/lib/env";

export const runtime = "nodejs";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "public", "uploads");
const USE_S3 = !!(process.env.AWS_S3_BUCKET && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);

async function saveToLocal(file: File, sanitizedName: string): Promise<{ url: string; fileKey: string }> {
  const ext = path.extname(sanitizedName) || ".bin";
  const fileKey = `${randomUUID()}${ext}`;
  const dir = UPLOAD_DIR;
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, fileKey);
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buf);
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}/uploads/${fileKey}`;
  return { url, fileKey };
}

async function saveToS3(file: File, sanitizedName: string): Promise<{ url: string; fileKey: string }> {
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const ext = path.extname(sanitizedName) || ".bin";
  const fileKey = `creatives/${randomUUID()}${ext}`;
  const bucket = process.env.AWS_S3_BUCKET!;
  const region = process.env.AWS_REGION ?? "us-east-1";
  const client = new S3Client({ region });
  const buf = Buffer.from(await file.arrayBuffer());
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: fileKey,
      Body: buf,
      ContentType: file.type || "application/octet-stream",
    })
  );
  const cdnUrl = process.env.AWS_S3_PUBLIC_URL;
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
    const type = (formData.get("type") as string) || "image";
    const name = (formData.get("name") as string)?.trim() || null;
    const allowedCategory = type === "video" ? "video" : "image";

    const validation = await validateUploadedFile(file, allowedCategory);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const sanitizedName = validation.sanitizedName ?? file.name;

    let url: string;
    let fileKey: string;
    if (USE_S3) {
      const result = await saveToS3(file, sanitizedName);
      url = result.url;
      fileKey = result.fileKey;
    } else {
      const result = await saveToLocal(file, sanitizedName);
      url = result.url;
      fileKey = result.fileKey;
    }

    const creativeBody = {
      name: name ?? sanitizedName,
      type,
      url,
      fileKey,
    };

    const res = await postToClientsService(
      request,
      `/clients/${clientId}/creatives`,
      creativeBody
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: (err as { error?: string }).error ?? "Failed to create creative" },
        { status: res.status }
      );
    }
    const creative = await res.json();
    return NextResponse.json(creative, { status: 201 });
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
    console.error("[upload] error:", e);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}
