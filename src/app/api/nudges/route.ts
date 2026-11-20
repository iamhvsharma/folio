import { NextResponse } from "next/server";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { nudge } from "@/lib/friends";
import { getUser } from "@/lib/user";

const Nudge = z.object({ userId: z.uuid("Unknown reader") });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const { userId } = await body(req, Nudge);
  await nudge(user, userId);
  return NextResponse.json({ ok: true }, { status: 201 });
});
