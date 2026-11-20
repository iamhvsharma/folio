import { sendNotification, setVapidDetails } from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

const PUBLIC = process.env.VAPID_PUBLIC_KEY;
const PRIVATE = process.env.VAPID_PRIVATE_KEY;
const SUBJECT = process.env.VAPID_SUBJECT;

/** True when the server has VAPID keys, i.e. push can actually be sent. */
export const pushEnabled = !!(PUBLIC && PRIVATE && SUBJECT);

if (pushEnabled) setVapidDetails(SUBJECT!, PUBLIC!, PRIVATE!);

/**
 * Sends a notification to every device the reader subscribed. Gone/invalid subscriptions
 * (404/410) are deleted. Returns how many devices accepted it. No-op without VAPID keys.
 */
export async function sendPush(userId: string, payload: PushPayload): Promise<number> {
  if (!pushEnabled) return 0;
  const subs = await db.select().from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, userId));
  if (!subs.length) return 0;

  const dead: string[] = [];
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 12 });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(s.id);
        else console.error("Push failed", status, (e as Error).message);
      }
    }),
  );
  if (dead.length) await db.delete(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.id, dead));
  return sent;
}
