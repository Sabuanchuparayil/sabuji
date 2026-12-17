import { Router, type Request, type Response } from "express";
import { publicAppOrigin, svcLog} from "@sabuji/shared";
import { prisma } from "../lib/db";
import { encrypt } from "../lib/encryption";

/** Prefix so existing plaintext Google tokens keep working. */
const seal = (value: string | null | undefined): string | null => {
  if (!value) return null;
  return value.startsWith("enc:") ? value : `enc:${encrypt(value)}`;
};

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI ?? "";

/** Public OAuth redirect target — must not require JWT (browser returns from Google without session cookie on API host). */
export const googleOAuthCallbackRouter = Router();

googleOAuthCallbackRouter.get("/callback", async (req: Request, res: Response) => {
  const code = req.query.code as string;
  const stateRaw = req.query.state as string;
  if (!code || !stateRaw) return res.status(400).json({ error: "Missing code or state" });

  let state: { type: string; clientId: string | null; agencyId: string };
  try {
    state = JSON.parse(stateRaw);
  } catch {
    return res.status(400).json({ error: "Invalid state" });
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) return res.status(502).json({ error: "Google token exchange failed" });
    const tokens = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      id_token?: string;
    };

    let email: string | null = null;
    if (tokens.id_token) {
      try {
        const payload = JSON.parse(Buffer.from(tokens.id_token.split(".")[1], "base64url").toString());
        email = payload.email ?? null;
      } catch { /* ignore */ }
    }

    if (!tokens.access_token) return res.status(502).json({ error: "No access token from Google" });

    await prisma.googleIntegration.upsert({
      where: { agencyId_type_propertyId: { agencyId: state.agencyId, type: state.type, propertyId: "pending" } },
      create: {
        agencyId: state.agencyId,
        clientId: state.clientId,
        type: state.type,
        propertyId: "pending",
        accessToken: seal(tokens.access_token) ?? tokens.access_token,
        refreshToken: seal(tokens.refresh_token),
        tokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
        email,
      },
      update: {
        accessToken: seal(tokens.access_token) ?? tokens.access_token,
        refreshToken: tokens.refresh_token ? seal(tokens.refresh_token) ?? undefined : undefined,
        tokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
        email,
      },
    });

    const dashboardUrl = publicAppOrigin();
    return res.redirect(`${dashboardUrl}/dashboard/settings?google=${encodeURIComponent(state.type)}&status=connected`);
  } catch (e) {
    svcLog.error("[google-integration] callback error:", e);
    return res.status(500).json({ error: "Failed to complete Google integration" });
  }
});
