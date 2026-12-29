import { account, db, session, user, verification } from "@meritquest/db";
import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sendVerificationEmailMessage } from "./email";
import { logger } from "./logger";

// Create a fresh betterAuth instance per request to avoid better-call@0.2.5
// sharing a single `responseHeader` Headers object across warm serverless invocations.
function createAuth() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  return betterAuth({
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
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          },
        }
      : {}),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      maxPasswordLength: 128,
      sendEmailVerificationOnSignUp: true,
      sendVerificationEmail: async (email, _url, token) => {
        const baseUrl = (
          process.env.BETTER_AUTH_URL ??
          process.env.NEXT_PUBLIC_APP_URL ??
          "http://localhost:3000"
        ).replace(/\/$/, "");
        const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
        const sent = await sendVerificationEmailMessage({ to: email, verifyUrl });
        if (!sent && process.env.NODE_ENV !== "production") {
          logger.info({ email, verifyUrl }, "Verification email link (SMTP unavailable)");
        }
      },
      password: {
        hash: async (password) => bcrypt.hash(password, 10),
        verify: async (hash, password) => bcrypt.compare(password, hash),
      },
    },
  });
}

export const auth = {
  handler: (request: Request) => createAuth().handler(request),
};

export async function getSessionUser(headers: Headers) {
  const res = await createAuth().api.getSession({ headers });
  return res?.user ?? null;
}
