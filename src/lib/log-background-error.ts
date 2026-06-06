/** Log non-critical background fetch failures (dev-visible; prod stays quiet). */
export function logBackgroundError(context: string, err?: unknown): void {
  if (process.env.NODE_ENV === "production") return;
  console.error(`[${context}]`, err);
}
