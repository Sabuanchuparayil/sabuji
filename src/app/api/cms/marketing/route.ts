import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { extractToken } from "@/lib/extract-token";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import { getMarketingCmsContent, saveMarketingCmsContent } from "@/lib/cms/marketing.server";

interface JwtPayload {
  isPlatformAdmin?: boolean;
}

function authorizeCmsWrite(request: NextRequest): boolean {
  const cmsToken = process.env.CMS_UPDATE_TOKEN?.trim();
  if (cmsToken) {
    const provided =
      request.headers.get("x-cms-token") ??
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (provided === cmsToken) return true;
  }

  const bearer = extractToken(request);
  const secret = bffJwtSecret();
  if (bearer && secret) {
    try {
      const payload = jwt.verify(bearer, secret, { algorithms: ["HS256"] }) as JwtPayload;
      if (payload.isPlatformAdmin === true) return true;
    } catch {
      /* fall through */
    }
  }

  return false;
}

export async function GET() {
  const content = await getMarketingCmsContent();
  return NextResponse.json({ content });
}

export async function PUT(request: NextRequest) {
  if (!authorizeCmsWrite(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const saved = await saveMarketingCmsContent(body);
    return NextResponse.json({ ok: true, content: saved });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid payload.";
    if (message.includes("must be a JSON object")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: "Invalid JSON payload for CMS update." }, { status: 400 });
  }
}
