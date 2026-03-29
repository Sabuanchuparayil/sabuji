import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 16;
const AUTH_TAG_LEN = 16;
const KEY_VERSION = 0x01;

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error("ENCRYPTION_KEY must be set (at least 32 chars; 64 hex chars recommended)");
  }
  if (/^[0-9a-fA-F]+$/.test(raw) && raw.length >= 64) {
    return Buffer.from(raw.slice(0, 64), "hex");
  }
  const salt = process.env.ENCRYPTION_SALT?.trim();
  if (process.env.NODE_ENV === "production" && !salt) {
    throw new Error("ENCRYPTION_SALT is required in production");
  }
  return scryptSync(raw, salt || "dev-salt", KEY_LEN);
}

export function encrypt(plaintext: string): string {
  const key = getKey();
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const version = Buffer.from([KEY_VERSION]);
  return Buffer.concat([version, iv, tag, enc]).toString("base64");
}

export function decrypt(ciphertext: string): string {
  const key = getKey();
  const buf = Buffer.from(ciphertext, "base64");

  let iv: Buffer, tag: Buffer, enc: Buffer;
  if (buf.length >= 1 + IV_LEN + AUTH_TAG_LEN && buf[0] === KEY_VERSION) {
    iv = buf.subarray(1, 1 + IV_LEN);
    tag = buf.subarray(1 + IV_LEN, 1 + IV_LEN + AUTH_TAG_LEN);
    enc = buf.subarray(1 + IV_LEN + AUTH_TAG_LEN);
  } else if (buf.length >= IV_LEN + AUTH_TAG_LEN) {
    iv = buf.subarray(0, IV_LEN);
    tag = buf.subarray(IV_LEN, IV_LEN + AUTH_TAG_LEN);
    enc = buf.subarray(IV_LEN + AUTH_TAG_LEN);
  } else {
    throw new Error("Invalid ciphertext");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(enc) + decipher.final("utf8");
}

/**
 * Checks if a string looks like it was already encrypted (base64 with proper length).
 * Used during migration to avoid double-encrypting.
 */
export function looksEncrypted(value: string): boolean {
  try {
    const buf = Buffer.from(value, "base64");
    return buf.length >= IV_LEN + AUTH_TAG_LEN + 1;
  } catch {
    return false;
  }
}
