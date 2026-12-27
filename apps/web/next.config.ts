import path from "node:path";
import type { NextConfig } from "next";

try {
  const loadEnv = (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile;
  loadEnv?.(path.resolve(process.cwd(), "../../.env"));
} catch {
  // ignore if root .env is absent in production
}

const nextConfig: NextConfig = {
  transpilePackages: ["@meritquest/db", "@meritquest/shared"],
  serverExternalPackages: ["pino", "pino-pretty", "ioredis", "postgres", "bcryptjs", "nodemailer"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
