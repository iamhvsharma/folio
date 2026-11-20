import { NextResponse } from "next/server";
import { HttpError, route } from "@/lib/api";
import { pushEnabled, sendPush } from "@/lib/push";
import { getUser } from "@/lib/user";

/** Sends a test notification to all of the current reader's devices. */
export const POST = route(async () => {
  if (!pushEnabled) throw new HttpError(503, "Push isn't configured on this server");
  const user = await getUser();
  const sent = await sendPush(user.id, { title: "Folio", body: "Notifications are on. We'll nudge you on your reading days.", url: "/", tag: "folio-test" });
  if (!sent) throw new HttpError(404, "No subscribed device found. Turn notifications on first.");
  return NextResponse.json({ sent });
});
