import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError, route } from "@/lib/api";
import { challengeLeaderboard, memberChallenge } from "@/lib/social";
import { getUser } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const c = await memberChallenge(user.id, id);
  return NextResponse.json({ challenge: c, leaderboard: await challengeLeaderboard(c) });
});

/** Owner only: deletes the challenge for everyone. */
export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const c = await memberChallenge(user.id, id);
  if (c.ownerId !== user.id) throw new HttpError(403, "Only the person who started the challenge can delete it");
  await db.delete(schema.challenges).where(eq(schema.challenges.id, id));
  return new NextResponse(null, { status: 204 });
});
