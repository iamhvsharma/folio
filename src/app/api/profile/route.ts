import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { getUser } from "@/lib/user";

const RESERVED = new Set([
  "admin", "api", "app", "auth", "folio", "help", "login", "logout", "me", "new", "profile", "root", "settings",
  "sign-in", "signin", "signup", "stats", "support", "system", "u", "user", "users", "www", "null", "undefined",
]);

const Profile = z
  .object({
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_-]{3,24}$/, "Handles are 3–24 characters: letters, numbers, - or _")
      .refine((h) => !RESERVED.has(h), "That handle is reserved")
      .nullable()
      .optional(),
    displayName: z.string().trim().max(60).nullable().optional(),
    bio: z.string().trim().max(160, "Keep the bio to 160 characters").nullable().optional(),
    isPublic: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const PATCH = route(async (req: Request) => {
  const user = await getUser();
  if (!user.account) throw new HttpError(403, "Sign in to get a public profile");
  const input = await body(req, Profile);
  const handle = input.handle !== undefined ? input.handle : user.handle;
  if (input.isPublic && !handle) throw new HttpError(400, "Pick a handle before making your profile public");

  try {
    const [updated] = await db
      .update(schema.users)
      .set({
        ...(input.handle !== undefined ? { handle: input.handle || null } : {}),
        ...(input.displayName !== undefined ? { displayName: input.displayName || null } : {}),
        ...(input.bio !== undefined ? { bio: input.bio || null } : {}),
        ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        // A profile without a handle can't be public.
        ...(input.handle === null ? { isPublic: false } : {}),
      })
      .where(eq(schema.users.id, user.id))
      .returning({ handle: schema.users.handle, displayName: schema.users.displayName, bio: schema.users.bio, isPublic: schema.users.isPublic });
    return NextResponse.json({ profile: updated });
  } catch (e) {
    const code = (e as { cause?: { code?: string }; code?: string }).cause?.code ?? (e as { code?: string }).code;
    if (code === "23505") throw new HttpError(409, "That handle is taken. Try another.");
    throw e;
  }
});
