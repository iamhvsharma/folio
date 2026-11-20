import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { myInviteCode } from "@/lib/friends";
import { getUser } from "@/lib/user";

export const GET = route(async () => {
  const user = await getUser();
  return NextResponse.json({ code: await myInviteCode(user) });
});
