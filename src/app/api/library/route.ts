import { NextResponse } from "next/server";
import { z } from "zod";
import { body, route, shelfSchema } from "@/lib/api";
import { recordStartedByUserBook, shelfForKey } from "@/lib/friends";
import { addBookToLibrary, catalogKeySchema, coverUrlSchema, formatSchema } from "@/lib/library";
import { getLibrary } from "@/lib/queries";
import { getUser } from "@/lib/user";

export const GET = route(async (req: Request) => {
  const user = await getUser();
  const shelf = shelfSchema.optional().parse(new URL(req.url).searchParams.get("status") ?? undefined);
  return NextResponse.json({ items: await getLibrary(user.id, shelf) });
});

const AddBook = z.object({
  olKey: catalogKeySchema,
  title: z.string().trim().min(1).max(500),
  authors: z.string().trim().min(1).max(500),
  coverUrl: coverUrlSchema.nullish(),
  pageCount: z.number().int().positive().max(20000).nullish(),
  publishedYear: z.number().int().min(-3000).max(3000).nullish(),
  isbn: z.string().regex(/^(\d{9}[\dX]|\d{13})$/).nullish(),
  format: formatSchema.optional(),
  status: shelfSchema,
});

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, AddBook);
  const prior = input.status === "reading" ? await shelfForKey(user.id, input.olKey) : null;
  const id = await addBookToLibrary(user.id, input);
  if (input.status === "reading" && prior !== "reading") await recordStartedByUserBook(user.id, id);
  return NextResponse.json({ id }, { status: 201 });
});
