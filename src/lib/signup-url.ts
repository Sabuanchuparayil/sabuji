/** Agency signup link that keeps referral and Pulse scan attribution. */
export function agencySignupUrl(opts?: { ref?: string | null; scanId?: string | null; email?: string | null }): string {
  const params = new URLSearchParams();
  const ref = opts?.ref?.trim();
  const scanId = opts?.scanId?.trim();
  const email = opts?.email?.trim();
  if (ref) params.set("ref", ref);
  if (email) params.set("email", email);
  if (scanId) params.set("scanId", scanId);
  const query = params.toString();
  return query ? `/auth/signup?${query}` : "/auth/signup";
}
