import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route, shelfSchema } from "@/lib/api";
import { effectiveTotal, findOwnedBook, formatSchema } from "@/lib/library";
import { shelfTransition } from "@/lib/shelf";
import { getUser } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z
  .object({
    status: shelfSchema.optional(),
    currentPage: z.number().int().min(0).max(20000).optional(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    format: formatSchema.optional(),
    total: z.number().int().min(1).max(20000).nullable().optional(),
    owned: z.boolean().optional(),
    location: z.string().trim().max(80).nullable().optional(),
    shared: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const input = await body(req, Patch);
  const { ub, pageCount } = await findOwnedBook(user.id, id);

  const format = input.format ?? ub.format;
  const totalOverride = input.total !== undefined ? input.total : input.format && input.format !== ub.format ? null : ub.total;
  const total = effectiveTotal(format, totalOverride, pageCount);

  const set: Partial<typeof schema.userBooks.$inferInsert> = { updatedAt: new Date() };
  if (input.format && input.format !== ub.format) {
    set.format = input.format;
    // Progress units differ between formats; restart progress rather than show nonsense.
    set.currentPage = 0;
  }
  if (input.total !== undefined || set.format) set.total = totalOverride;
  if (input.owned !== undefined) set.owned = input.owned;
  if (input.location !== undefined) set.location = input.location || null;
  if (input.shared !== undefined) set.shareToken = input.shared ? (ub.shareToken ?? randomBytes(12).toString("base64url")) : null;
  if (input.rating !== undefined) set.rating = input.rating;

  if (input.currentPage !== undefined) set.currentPage = total ? Math.min(input.currentPage, total) : input.currentPage;
  else if (total && ub.currentPage > total && !set.format) set.currentPage = total;

  if (input.status && input.status !== ub.status) {
    Object.assign(set, shelfTransition(input.status, { ...ub, currentPage: set.currentPage ?? ub.currentPage }, total));
  } else if (input.currentPage !== undefined && ub.status === "want" && input.currentPage > 0) {
    // Logging progress on an unstarted book means you've started it.
    Object.assign(set, shelfTransition("reading", ub, total), { currentPage: set.currentPage });
  }

  const [updated] = await db.update(schema.userBooks).set(set).where(eq(schema.userBooks.id, id)).returning();
  return NextResponse.json({ item: updated });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  await findOwnedBook(user.id, id);
  await db.delete(schema.userBooks).where(eq(schema.userBooks.id, id));
  return new NextResponse(null, { status: 204 });
});
