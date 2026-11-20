import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { findOwnedBook } from "@/lib/library";
import { listMyChallenges } from "@/lib/social";
import { getUser } from "@/lib/user";

export const GET = route(async () => {
  const user = await getUser();
  return NextResponse.json({ challenges: await listMyChallenges(user.id) });
});

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31");

const NewChallenge = z
  .object({
    name: z.string().trim().min(1, "Give it a name").max(60),
    kind: z.enum(["minutes", "pages", "books", "book"]),
    target: z.number().int().min(1).max(1_000_000).nullish(),
    userBookId: z.uuid().nullish(),
    startsOn: isoDay,
    endsOn: isoDay,
  })
  .refine((v) => v.endsOn >= v.startsOn, { message: "The end date is before the start date", path: ["endsOn"] })
  .refine((v) => (v.kind === "book" ? !!v.userBookId : !!v.target), { message: "Pick a book or set a target", path: ["target"] });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, NewChallenge);
  let bookId: string | null = null;
  if (input.kind === "book") {
    const { ub } = await findOwnedBook(user.id, input.userBookId!);
    const [book] = await db.select({ olKey: schema.books.olKey }).from(schema.books).where(eq(schema.books.id, ub.bookId));
    // Hand-added books are private to their creator, so they can't be shared.
    if (book?.olKey.startsWith("manual:")) throw new HttpError(400, "Books you added by hand can't be used for a buddy read");
    bookId = ub.bookId;
  }
  if (input.kind === "books" && input.target! > 1000) throw new HttpError(400, "That's a lot of books. Try 1000 or fewer.");

  const id = await db.transaction(async (tx) => {
    const [c] = await tx
      .insert(schema.challenges)
      .values({
        ownerId: user.id,
        name: input.name,
        kind: input.kind,
        target: input.kind === "book" ? null : input.target!,
        bookId,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        inviteToken: randomBytes(12).toString("base64url"),
      })
      .returning({ id: schema.challenges.id });
    await tx.insert(schema.challengeMembers).values({ challengeId: c.id, userId: user.id });
    return c.id;
  });
  return NextResponse.json({ id }, { status: 201 });
});
