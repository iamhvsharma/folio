import { NextResponse } from "next/server";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { acceptInvite } from "@/lib/friends";
import { getUser } from "@/lib/user";

const Accept = z.object({ code: z.string().trim().min(1).max(40) });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const { code } = await body(req, Accept);
  return NextResponse.json(await acceptInvite(user, code));
});
