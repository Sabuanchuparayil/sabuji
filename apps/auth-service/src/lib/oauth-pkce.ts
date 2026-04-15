import crypto from "crypto";
import jwt from "jsonwebtoken";

const PKCE_STATE_EXPIRY = "10m";

function base64UrlEncode(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function generateCodeVerifier(): string {
  return base64UrlEncode(crypto.randomBytes(32));
}

export function generateCodeChallengeS256(verifier: string): string {
  return base64UrlEncode(crypto.createHash("sha256").update(verifier).digest());
}

export interface PkceStatePayload {
  /** code_verifier for token exchange */
  pv: string;
  typ: "google_oauth" | "github_oauth" | "facebook_oauth";
}

export function signPkceState(payload: PkceStatePayload, secret: string): string {
  return jwt.sign(payload, secret, { algorithm: "HS256", expiresIn: PKCE_STATE_EXPIRY } as jwt.SignOptions);
}

export function verifyPkceState(token: string, secret: string): PkceStatePayload {
  const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PkceStatePayload & { typ?: string };
  if (
    decoded.typ !== "google_oauth" &&
    decoded.typ !== "github_oauth" &&
    decoded.typ !== "facebook_oauth"
  ) {
    throw new Error("Invalid PKCE state type");
  }
  if (!decoded.pv || typeof decoded.pv !== "string") {
    throw new Error("Invalid PKCE state payload");
  }
  return { pv: decoded.pv, typ: decoded.typ };
}
