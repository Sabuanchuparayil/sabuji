const MIN_LENGTH = 8;

export function validatePassword(password: string): { valid: boolean; message?: string } {
  if (typeof password !== "string") {
    return { valid: false, message: `Password must be at least ${MIN_LENGTH} characters` };
  }
  if (password.length < MIN_LENGTH) {
    return { valid: false, message: `Password must be at least ${MIN_LENGTH} characters` };
  }
  if (!/[0-9]/.test(password) && !/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: "Password should include a number or special character" };
  }
  return { valid: true };
}
