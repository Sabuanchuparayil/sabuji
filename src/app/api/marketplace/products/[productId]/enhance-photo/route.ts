import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import jwt from "jsonwebtoken";
import { getOrCreateCorrelationId } from "@/lib/correlation-id";
import { persistPublicBuffer } from "@/lib/serverUploadBuffer";
import { removeBackgroundToPng, toMarketplaceJpeg } from "@/lib/productPhotoEnhance";
import { bffInternalServiceToken, bffJwtSecret } from "@/lib/bff-service-secrets";

export const runtime = "nodejs";

const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGES = 20;

type PayloadShape = {
  sub?: string;
  email?: string;
  name?: string;
  agencyId?: string | null;
  agencyRole?: string;
  isPlatformAdmin?: boolean;
};

function marketplaceAuthHeaders(request: NextRequest, correlationId: string): Record<string, string> | NextResponse {
  const token = extractToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Session expired. Please sign in again.", code: "NO_TOKEN" },
      { status: 401, headers: { "x-correlation-id": correlationId } }
    );
  }
  const secret = bffJwtSecret();
  const internalToken = bffInternalServiceToken();
  let payload: PayloadShape | null = null;
  if (secret) {
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
    } catch {
      return NextResponse.json(
        { error: "Session expired or invalid.", code: "TOKEN_INVALID" },
        { status: 401, headers: { "x-correlation-id": correlationId } }
      );
    }
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "x-correlation-id": correlationId,
    Accept: "application/json",
  };
  if (internalToken && payload?.sub) {
    headers["x-internal-token"] = internalToken;
    headers["x-user-id"] = payload.sub;
    headers["x-user-email"] = payload.email ?? "";
    headers["x-user-name"] = payload.name ?? "";
    headers["x-agency-id"] = payload.agencyId ?? "";
    headers["x-agency-role"] = payload.agencyRole ?? "";
    headers["x-is-platform-admin"] = payload.isPlatformAdmin ? "true" : "false";
  }
  return headers;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const correlationId = getOrCreateCorrelationId(request);
  const { productId } = await params;
  if (!productId?.trim()) {
    return NextResponse.json(
      { error: "productId required" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }

  const apiKey = process.env.REMOVE_BG_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "Product photo enhancement is not configured (set REMOVE_BG_API_KEY on the BFF).",
        code: "REMOVE_BG_MISSING",
      },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }

  let base: string;
  try {
    base = getServiceBaseUrl("marketplace").replace(/\/$/, "");
  } catch {
    return NextResponse.json(
      { error: "Marketplace service unavailable", code: "SERVICE_CONFIG_MISSING" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }

  const hOrErr = marketplaceAuthHeaders(request, correlationId);
  if (hOrErr instanceof NextResponse) return hOrErr;
  const headers = hOrErr;

  let body: { sourceImageUrl?: string };
  try {
    body = (await request.json()) as { sourceImageUrl?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }
  const sourceImageUrl = typeof body.sourceImageUrl === "string" ? body.sourceImageUrl.trim() : "";
  if (!sourceImageUrl) {
    return NextResponse.json(
      { error: "sourceImageUrl is required" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }

  const productRes = await fetch(`${base}/products/${encodeURIComponent(productId)}`, {
    headers,
    signal: AbortSignal.timeout(60_000),
  });
  if (productRes.status === 401) {
    return NextResponse.json(
      { error: "Service authentication mismatch.", code: "UPSTREAM_AUTH_MISMATCH" },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }
  if (!productRes.ok) {
    return NextResponse.json(
      { error: "Product not found" },
      {
        status: productRes.status === 404 ? 404 : 502,
        headers: { "x-correlation-id": correlationId },
      }
    );
  }
  const product = (await productRes.json()) as { images?: string[] };
  const images = Array.isArray(product.images) ? product.images.map(String) : [];
  if (!images.includes(sourceImageUrl)) {
    return NextResponse.json(
      { error: "sourceImageUrl must be an existing image URL on this product" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }

  const imgRes = await fetch(sourceImageUrl, {
    redirect: "follow",
    signal: AbortSignal.timeout(60_000),
    headers: { Accept: "image/*,*/*" },
  });
  if (!imgRes.ok) {
    return NextResponse.json(
      { error: "Could not download source image" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }
  const buf = Buffer.from(await imgRes.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX_SOURCE_BYTES) {
    return NextResponse.json(
      { error: "Source image is empty or too large" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }

  if (images.length >= MAX_IMAGES) {
    return NextResponse.json(
      { error: `Product already has the maximum of ${MAX_IMAGES} images` },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }

  let jpeg: Buffer;
  try {
    const png = await removeBackgroundToPng(buf, apiKey);
    jpeg = await toMarketplaceJpeg(png);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Enhancement failed";
    console.error("[enhance-photo]", msg);
    return NextResponse.json(
      { error: msg },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }

  let publicUrl: string;
  try {
    const saved = await persistPublicBuffer(jpeg, {
      contentType: "image/jpeg",
      fileExt: ".jpg",
      s3KeyFolder: "marketplace-product-photos",
    });
    publicUrl = saved.url;
  } catch (e) {
    console.error("[enhance-photo] persist failed", e);
    return NextResponse.json(
      { error: "Could not store enhanced image" },
      { status: 500, headers: { "x-correlation-id": correlationId } }
    );
  }

  const nextImages = [...images, publicUrl];
  const patchRes = await fetch(`${base}/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ images: nextImages }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!patchRes.ok) {
    const err = await patchRes.text().catch(() => "");
    return NextResponse.json(
      { error: err.slice(0, 200) || "Failed to update product images" },
      { status: patchRes.status, headers: { "x-correlation-id": correlationId } }
    );
  }
  const updated = await patchRes.json();
  return NextResponse.json(
    { imageUrl: publicUrl, product: updated },
    { headers: { "x-correlation-id": correlationId } }
  );
}
