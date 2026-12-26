import type { NextAuthConfig } from "next-auth";
import { getAuthSecret } from "@/lib/auth/secret";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const authConfig = {
  basePath: "/api/auth",
  callbacks: {},
  pages: {
    newUser: `${base}/`,
    signIn: `${base}/login`,
  },
  providers: [],
  secret: getAuthSecret(),
  trustHost: true,
} satisfies NextAuthConfig;
