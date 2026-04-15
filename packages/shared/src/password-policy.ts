const MIN_LENGTH = 8;
const MAX_LENGTH = 128;

const COMMON_PASSWORDS = new Set([
  "password",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "password1",
  "iloveyou",
  "admin123",
  "welcome1",
  "letmein1",
  "monkey123",
  "sunshine1",
  "princess1",
  "football1",
  "shadow12",
  "master12",
  "dragon12",
  "trustno1",
  "baseball1",
  "abc12345",
]);

export interface PasswordValidation {
  valid: boolean;
  message?: string;
}

/** User-facing hint; must stay aligned with `validatePassword`. */
export const PASSWORD_REQUIREMENTS_SUMMARY =
  "Use 8–128 characters with uppercase, lowercase, a number, and a special character.";

/** Shared rules for web app and auth-service — keep in sync by using this module only. */
export function validatePassword(password: unknown): PasswordValidation {
  if (typeof password !== "string") {
    return { valid: false, message: "Password is required" };
  }
  if (password.length < MIN_LENGTH) {
    return { valid: false, message: `Password must be at least ${MIN_LENGTH} characters` };
  }
  if (password.length > MAX_LENGTH) {
    return { valid: false, message: `Password must not exceed ${MAX_LENGTH} characters` };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: "Password must include at least one uppercase letter" };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: "Password must include at least one lowercase letter" };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: "Password must include at least one number" };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: "Password must include at least one special character" };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return { valid: false, message: "This password is too common. Choose a stronger password." };
  }
  return { valid: true };
}
