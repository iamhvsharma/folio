import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError, route } from "@/lib/api";
import { memberChallenge } from "@/lib/social";
import { getUser } from "@/lib/user";

export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getUser();
  const { id } = await params;
  const c = await memberChallenge(user.id, id);
  if (c.ownerId === user.id) throw new HttpError(400, "You started this challenge. Delete it instead of leaving.");
  await db
    .delete(schema.challengeMembers)
    .where(and(eq(schema.challengeMembers.challengeId, id), eq(schema.challengeMembers.userId, user.id)));
  return new NextResponse(null, { status: 204 });
});
