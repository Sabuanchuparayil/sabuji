import "next-auth";

declare module "next-auth" {
  interface Session {
    user: { id?: string; email?: string | null; name?: string | null };
    stakeholderClients?: { clientId: string; role: string }[];
    agencyRole?: string;
    agencyId?: string | null;
    isPlatformAdmin?: boolean;
  }
}
