import { NextResponse } from "next/server";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { follow, unfollow } from "@/lib/friends";
import { getUser } from "@/lib/user";

const Target = z.object({ handle: z.string().trim().min(1, "Enter a handle").max(40) });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const { handle } = await body(req, Target);
  return NextResponse.json({ following: true, counts: await follow(user, handle) });
});

export const DELETE = route(async (req: Request) => {
  const user = await getUser();
  const { handle } = await body(req, Target);
  return NextResponse.json({ following: false, counts: await unfollow(user, handle) });
});
