import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { ownedCollection } from "@/lib/library";
import { getUser } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z
  .object({ name: z.string().trim().min(1).max(60).optional(), shared: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const input = await body(req, Patch);
  const c = await ownedCollection(user.id, id);
  const [updated] = await db
    .update(schema.collections)
    .set({
      ...(input.name ? { name: input.name } : {}),
      ...(input.shared !== undefined ? { shareToken: input.shared ? (c.shareToken ?? randomBytes(12).toString("base64url")) : null } : {}),
    })
    .where(eq(schema.collections.id, id))
    .returning();
  return NextResponse.json({ collection: updated });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  await ownedCollection(user.id, id);
  await db.delete(schema.collections).where(eq(schema.collections.id, id));
  return new NextResponse(null, { status: 204 });
});
