import { cookies } from "next/headers";
import { cache } from "react";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class UnauthorizedError extends Error {}

function validTimeZone(tz: string | undefined): string {
  if (!tz) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

/** The current reader (created on first use) plus their timezone. Cached per request. */
export const getUser = cache(async () => {
  const jar = await cookies();
  const id = jar.get("folio_uid")?.value;
  if (!id || !UUID.test(id)) throw new UnauthorizedError("Missing reader cookie");

  const [user] = await db
    .insert(schema.users)
    .values({ id })
    .onConflictDoUpdate({ target: schema.users.id, set: { id: sql`excluded.id` } })
    .returning();

  return { ...user, timeZone: validTimeZone(jar.get("folio_tz")?.value) };
});

export type Reader = Awaited<ReturnType<typeof getUser>>;
