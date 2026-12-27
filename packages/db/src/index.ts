import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://meritquest:meritquest@localhost:5432/meritquest";

const globalForDb = globalThis as unknown as {
  __meritquestSql?: postgres.Sql;
};

const client =
  globalForDb.__meritquestSql ??
  postgres(connectionString, {
    prepare: false,
    max: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__meritquestSql = client;
}

export const db = drizzle(client, { schema });
export { schema, client };
export * from "./schema";
export {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  sql,
} from "drizzle-orm";
