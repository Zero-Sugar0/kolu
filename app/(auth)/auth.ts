import { compare } from "bcrypt-ts";
import NextAuth, { type DefaultSession } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import { normalizeEmail } from "@/lib/auth/token-core";
import { DUMMY_PASSWORD } from "@/lib/constants";
import { createGuestUser, getUser } from "@/lib/db/queries";
import { resolveWorkspace } from "@/lib/workspace/queries";
import type { WorkspaceRole } from "@/lib/workspace/rules";
import { authConfig } from "./auth.config";

export type UserType = "guest" | "regular";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      // The workspace this session works in: the account's own id, or the id of
      // the team owner it belongs to. Data queries use this id.
      id: string;
      // The signed-in account itself. Personal actions (password, name, leaving
      // a team) use this id.
      actorId: string;
      role: WorkspaceRole;
      type: UserType;
    } & DefaultSession["user"];
  }

  interface User {
    email?: string | null;
    id?: string;
    type: UserType;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    type: UserType;
  }
}

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  ...authConfig,
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.type = user.type;
        token.name = user.name ?? token.name;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.actorId = token.id;
        session.user.type = token.type;
        if (token.type === "guest") {
          session.user.id = token.id;
          session.user.role = "owner";
        } else {
          const workspace = await resolveWorkspace(token.id);
          session.user.id = workspace.workspaceId;
          session.user.role = workspace.role;
        }
      }

      return session;
    },
  },
  providers: [
    Credentials({
      async authorize(credentials) {
        const email = normalizeEmail(String(credentials.email ?? ""));
        const password = String(credentials.password ?? "");
        const users = await getUser(email);

        if (users.length === 0) {
          await compare(password, DUMMY_PASSWORD);
          return null;
        }

        const [user] = users;

        // An account whose owner asked for deletion cannot sign in again.
        if (user.deletionRequestedAt) {
          await compare(password, DUMMY_PASSWORD);
          return null;
        }

        if (!user.password) {
          await compare(password, DUMMY_PASSWORD);
          return null;
        }

        const passwordsMatch = await compare(password, user.password);

        if (!passwordsMatch) {
          return null;
        }

        // Sign-up sends a link to confirm the address. Until it is used, no session.
        if (!user.emailVerified) {
          return null;
        }

        return { ...user, type: "regular" };
      },
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
    }),
    Credentials({
      async authorize() {
        const [guestUser] = await createGuestUser();
        return { ...guestUser, type: "guest" };
      },
      credentials: {},
      id: "guest",
    }),
  ],
});
