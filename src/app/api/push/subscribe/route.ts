import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { pushEnabled } from "@/lib/push";
import { getUser } from "@/lib/user";

const Subscription = z.object({
  endpoint: z.url().refine((u) => u.startsWith("https://"), "Push endpoint must be https"),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});

/** Save (or move to this reader) a browser's push subscription. */
export const POST = route(async (req: Request) => {
  if (!pushEnabled) throw new HttpError(503, "Push isn't configured on this server");
  const user = await getUser();
  const sub = await body(req, Subscription);
  await db
    .insert(schema.pushSubscriptions)
    .values({ userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .onConflictDoUpdate({
      target: schema.pushSubscriptions.endpoint,
      set: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    });
  return NextResponse.json({ ok: true }, { status: 201 });
});

const Unsubscribe = z.object({ endpoint: z.url() });

export const DELETE = route(async (req: Request) => {
  const user = await getUser();
  const { endpoint } = await body(req, Unsubscribe);
  await db
    .delete(schema.pushSubscriptions)
    .where(and(eq(schema.pushSubscriptions.endpoint, endpoint), eq(schema.pushSubscriptions.userId, user.id)));
  return new NextResponse(null, { status: 204 });
});
