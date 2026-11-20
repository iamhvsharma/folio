import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { findOwnedBook } from "@/lib/library";
import { getCollections } from "@/lib/queries";
import { getUser } from "@/lib/user";

export const GET = route(async () => {
  const user = await getUser();
  return NextResponse.json({ collections: await getCollections(user.id) });
});

const NewCollection = z.object({
  name: z.string().trim().min(1, "Give it a name").max(60),
  userBookId: z.uuid().optional(), // add this book right away
});

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, NewCollection);
  if (input.userBookId) await findOwnedBook(user.id, input.userBookId);
  const id = await db.transaction(async (tx) => {
    const [c] = await tx.insert(schema.collections).values({ userId: user.id, name: input.name }).returning({ id: schema.collections.id });
    if (input.userBookId) await tx.insert(schema.collectionBooks).values({ collectionId: c.id, userBookId: input.userBookId });
    return c.id;
  });
  return NextResponse.json({ id }, { status: 201 });
});
