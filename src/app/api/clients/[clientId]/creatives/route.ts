import { getTenantContext, canAccessClient } from "@/lib/tenant";
import { getBaseUrl } from "@/lib/env";
import { prisma } from "@/lib/db";
import { canUploadCreatives } from "@/lib/agency-rbac";
import { validateUploadedFile } from "@/lib/fileValidation";
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const clientId = (await params).clientId;
  if (!(await canAccessClient(clientId, ctx))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const list = await prisma.creative.findMany({
    where: { clientId: client.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(list);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!canUploadCreatives(ctx.user.agencyRole as "AGENCY_SUPER_ADMIN" | "AGENCY_ADMIN" | "AGENCY_EDITOR" | "AGENCY_VIEWER")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const clientId = (await params).clientId;
  if (!(await canAccessClient(clientId, ctx))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  const name = (formData.get("name") as string) || null;
  const type = (formData.get("type") as string) || "image";

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  // Validate file type, size, and content integrity
  const allowedCategory = type === "video" ? "video" : type === "document" ? "document" : "any";
  const validation = await validateUploadedFile(file, allowedCategory as "image" | "video" | "document" | "any");
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  // Use validated category and sanitized filename
  const fileCategory = validation.category || "image";
  const ext = path.extname(validation.sanitizedName || file.name) || (fileCategory === "video" ? ".mp4" : ".jpg");
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", client.id);

  try {
    await mkdir(uploadDir, { recursive: true });
    const filePath = path.join(uploadDir, safeName);
    const bytes = await file.arrayBuffer();
    await writeFile(filePath, Buffer.from(bytes));
  } catch (e) {
    console.error("File write error:", e);
    return NextResponse.json({ error: "Failed to save file" }, { status: 500 });
  }

  const baseUrl = getBaseUrl();
  const url = `${baseUrl}/uploads/${client.id}/${safeName}`;

  const creative = await prisma.creative.create({
    data: {
      clientId: client.id,
      name: name || file.name,
      type: fileCategory,
      url,
      fileKey: `uploads/${client.id}/${safeName}`,
      uploadedBy: ctx.user.id,
    },
  });

  return NextResponse.json(creative, { status: 201 });
}
