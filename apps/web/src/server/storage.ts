import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { logger } from "./logger";

function getR2Client(): S3Client | null {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export async function uploadAvatar(
  userId: string,
  buffer: Buffer,
  contentType: string,
  ext: string,
): Promise<{ url: string; provider: "r2" | "inline" }> {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_NAME ?? "meritquest-uploads";

  if (client) {
    const key = `avatars/${userId}-${Date.now()}.${ext}`;
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );

    const publicBase = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
    if (publicBase) {
      return { url: `${publicBase}/${key}`, provider: "r2" };
    }
    return {
      url: `https://${bucket}.${process.env.R2_ACCOUNT_ID}.r2.dev/${key}`,
      provider: "r2",
    };
  }

  logger.info("R2 credentials not configured; using inline data URL fallback for avatar");
  const base64 = buffer.toString("base64");
  return {
    url: `data:${contentType};base64,${base64}`,
    provider: "inline",
  };
}
