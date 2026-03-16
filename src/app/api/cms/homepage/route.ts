import { NextResponse } from "next/server";
import { getHomeCmsContent, saveHomeCmsContent } from "@/lib/cms/homepage.server";

export async function GET() {
  const content = await getHomeCmsContent();
  return NextResponse.json({ content });
}

export async function PUT(req: Request) {
  const configuredToken = process.env.CMS_UPDATE_TOKEN;
  if (!configuredToken) {
    return NextResponse.json(
      { error: "CMS_UPDATE_TOKEN is not configured on server." },
      { status: 500 }
    );
  }

  const providedToken =
    req.headers.get("x-cms-token") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (providedToken !== configuredToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const saved = await saveHomeCmsContent(body);
    return NextResponse.json({ ok: true, content: saved });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload for CMS update." },
      { status: 400 }
    );
  }
}
