import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// One small pool per server instance, reused across dev hot reloads. In production point
// DATABASE_URL at Neon's pooled (`-pooler`) endpoint: PgBouncer does the real pooling, so each
// serverless instance only needs a few sockets, and idle ones close before Neon scales to zero.
const g = globalThis as unknown as { folioPool?: Pool };
const pool = (g.folioPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000, // covers a Neon cold start (usually well under a second)
}));

export const db = drizzle(pool, { schema });
export { schema };
