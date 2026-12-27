import { account, db, session, user, verification } from "@meritquest/db";
import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  secret: process.env.BETTER_AUTH_SECRET ?? "meritquest-dev-secret-change-in-production-32chars",
  baseURL:
    process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    password: {
      hash: async (password) => bcrypt.hash(password, 10),
      verify: async (hash, password) => bcrypt.compare(password, hash),
    },
  },
});

export async function getSessionUser(headers: Headers) {
  const res = await auth.api.getSession({ headers });
  return res?.user ?? null;
}
