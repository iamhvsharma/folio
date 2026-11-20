import { NextResponse } from "next/server";
import { z } from "zod";
import { body, route, shelfSchema } from "@/lib/api";
import { recordStartedByUserBook } from "@/lib/friends";
import { addBookToLibrary, formatSchema } from "@/lib/library";
import { getUser } from "@/lib/user";

const ManualBook = z
  .object({
    title: z.string().trim().min(1, "Add a title").max(500),
    authors: z.string().trim().min(1, "Add an author").max(500),
    format: formatSchema,
    pageCount: z.number().int().positive().max(20000).nullish(),
    minutes: z.number().int().positive().max(20000).nullish(),
    publishedYear: z.number().int().min(-3000).max(3000).nullish(),
    status: shelfSchema,
    // shortcut: covers are stored inline as small JPEG data URLs; move to object storage (S3/R2) when uploads grow.
    coverUrl: z
      .string()
      .max(350_000, "That cover photo is too large")
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/, "Cover must be a JPEG photo")
      .nullish(),
  })
  .refine((v) => v.format !== "audio" || v.minutes, { message: "Add the audiobook's length in minutes", path: ["minutes"] });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, ManualBook);
  const id = await addBookToLibrary(user.id, {
    olKey: `manual:${crypto.randomUUID()}`,
    createdBy: user.id,
    title: input.title,
    authors: input.authors,
    coverUrl: input.coverUrl ?? null,
    pageCount: input.format === "audio" ? null : (input.pageCount ?? null),
    publishedYear: input.publishedYear ?? null,
    format: input.format,
    total: input.format === "audio" ? input.minutes! : null,
    status: input.status,
  });
  if (input.status === "reading") await recordStartedByUserBook(user.id, id);
  return NextResponse.json({ id }, { status: 201 });
});
