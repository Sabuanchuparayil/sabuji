import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./db";
import bcrypt from "bcryptjs";
import { getStakeholderMemberships } from "./rbac";

const authSecret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
// Don't throw at module load - build may not have env vars; runtime check in auth route
const secret = authSecret || (process.env.NODE_ENV === "production" ? "build-placeholder" : undefined);

export const { auth, handlers, signIn, signOut } = NextAuth({
  secret,
  providers: [
    CredentialsProvider({
      credentials: {
        email: { label: "Email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
          include: { agency: { select: { suspended: true } } },
        });

        if (!user) return null;
        if (user.agency?.suspended) return null;

        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user.password
        );

        if (!passwordMatch) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        const memberships = await getStakeholderMemberships(token.sub);
        const user = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { agencyId: true, agencyRole: true },
        });
        (session as { stakeholderClients?: { clientId: string; role: string }[] }).stakeholderClients = memberships;
        (session as { agencyRole?: string }).agencyRole = user?.agencyRole ?? undefined;
        (session as { agencyId?: string | null }).agencyId = user?.agencyId ?? undefined;
        (session as { isPlatformAdmin?: boolean }).isPlatformAdmin = user?.agencyId === null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth/login",
  },
});
