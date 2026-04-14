/**
 * Shared login and role-based redirect logic for Admin, Agency, and Client login pages.
 */

export interface SessionPayload {
  user: { id: string; email: string; name?: string } | null;
  agencyId: string | null;
  agencyRole?: string;
  isPlatformAdmin?: boolean;
  stakeholderClients?: { clientId: string; role: string }[];
}

export interface LoginResult {
  ok: boolean;
  user?: { id: string; email: string; name?: string };
  session?: SessionPayload;
  error?: string;
  status?: number;
  code?: string;
}

/** Call POST /api/login and return result. Does not set cookie; server sets it. */
export async function performLogin(
  email: string,
  password: string
): Promise<LoginResult> {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (res.ok) {
    const user = data.user as { id: string; email: string; name?: string } | undefined;
    const session: SessionPayload = {
      user: user ?? null,
      agencyId: (data.agencyId as string) ?? null,
      agencyRole: data.agencyRole as string | undefined,
      isPlatformAdmin: data.isPlatformAdmin as boolean | undefined,
      stakeholderClients: data.stakeholderClients as { clientId: string; role: string }[] | undefined,
    };
    return { ok: true, user, session };
  }
  return {
    ok: false,
    error: (data.error as string) || 'Invalid email or password',
    status: res.status,
    code: data.code as string | undefined,
  };
}

/**
 * When the auth microservice is unavailable, try NextAuth Credentials (local Prisma).
 * Works when the BFF has NextAuth + DB configured; dashboard still needs a matching session mode.
 */
export async function tryCredentialsSignInViaNextAuth(
  email: string,
  password: string
): Promise<LoginResult | null> {
  try {
    const { signIn, getSession: getNextAuthSession } = await import("next-auth/react");
    const r = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    if (!r || r.error || !r.ok) return null;
    const na = await getNextAuthSession();
    if (!na?.user?.email) return null;
    const ext = na as {
      agencyId?: string | null;
      agencyRole?: string;
      isPlatformAdmin?: boolean;
      stakeholderClients?: { clientId: string; role: string }[];
    };
    const session: SessionPayload = {
      user: {
        id: na.user.id ?? "",
        email: na.user.email,
        name: na.user.name ?? undefined,
      },
      agencyId: ext.agencyId ?? null,
      agencyRole: ext.agencyRole,
      isPlatformAdmin: ext.isPlatformAdmin,
      stakeholderClients: ext.stakeholderClients,
    };
    return {
      ok: true,
      user: session.user ?? undefined,
      session,
    };
  } catch {
    return null;
  }
}

/** Fetch current session (role info) from /api/auth/session. Call after login to get redirect. */
export async function getSession(): Promise<SessionPayload | null> {
  // Small delay to ensure browser has processed Set-Cookie header from login response
  await new Promise((r) => setTimeout(r, 100));
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('/api/auth/session', { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null) as SessionPayload | null;
    if (data?.user) return data;
    // Cookie may not be stored yet; wait and retry
    await new Promise((r) => setTimeout(r, 300));
  }
  return null;
}

export type LoginType = 'admin' | 'agency' | 'client';

export interface RedirectResult {
  path: string;
  denied: boolean;
  message?: string;
}

/**
 * Determine where to send the user after login based on session and which login page they used.
 */
export function getPostLoginRedirect(
  session: SessionPayload | null,
  loginType: LoginType,
  /** Pre-validated internal path (e.g. from getSafeCallbackUrl on the client). */
  returnPath?: string | null
): RedirectResult {
  if (!session?.user) {
    return { path: '/auth/login', denied: false };
  }

  const isPlatformAdmin = session.isPlatformAdmin === true;
  const hasAgency = session.agencyId != null && session.agencyId !== '';
  const hasStakeholderAccess =
    Array.isArray(session.stakeholderClients) && session.stakeholderClients.length > 0;

  const safeReturn =
    returnPath &&
    typeof returnPath === 'string' &&
    returnPath.startsWith('/') &&
    !returnPath.startsWith('//') &&
    !returnPath.startsWith('/api/');

  switch (loginType) {
    case 'admin':
      if (!isPlatformAdmin) {
        return {
          path: '/auth/admin-login',
          denied: true,
          message: 'Access denied. This login is for platform administrators only.',
        };
      }
      return { path: '/admin', denied: false };

    case 'agency':
      if (isPlatformAdmin && !hasAgency) {
        return { path: '/admin', denied: false };
      }
      if (!hasAgency) {
        return {
          path: '/auth/login',
          denied: true,
          message: 'No agency account. Use Platform Admin or Client Portal login.',
        };
      }
      if (safeReturn) {
        return { path: returnPath!, denied: false };
      }
      return { path: '/dashboard', denied: false };

    case 'client':
      if (!hasStakeholderAccess) {
        return {
          path: '/portal/login',
          denied: true,
          message: 'No brand access. Contact your account manager for an invite.',
        };
      }
      return { path: '/portal', denied: false };

    default:
      return { path: '/dashboard', denied: false };
  }
}
