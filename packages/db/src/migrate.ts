import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { client, db } from "./index";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config();

async function runMigrations() {
  console.log("Running Drizzle migrations...");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations completed successfully.");
  await client.end();
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
