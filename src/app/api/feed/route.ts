import { NextResponse } from "next/server";
import { HttpError, route } from "@/lib/api";
import { getFeed } from "@/lib/friends";
import { getUser } from "@/lib/user";

export const GET = route(async (req: Request) => {
  const user = await getUser();
  if (!user.account) throw new HttpError(403, "Sign in to see your friends' activity");
  return NextResponse.json(await getFeed(user.id, new URL(req.url).searchParams.get("cursor")));
});
