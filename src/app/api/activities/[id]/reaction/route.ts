import { NextResponse } from "next/server";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { react, REACTIONS } from "@/lib/friends";
import { getUser } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

const Reaction = z.object({ emoji: z.enum(REACTIONS, "Pick one of 🔥 👏 ❤️ 📚") });

export const PUT = route(async (req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const { emoji } = await body(req, Reaction);
  await react(user, id, emoji);
  return new NextResponse(null, { status: 204 });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  await react(user, id, null);
  return new NextResponse(null, { status: 204 });
});
