import "./env";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { client, db } from "./index";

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
