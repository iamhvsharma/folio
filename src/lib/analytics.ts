// Optional product analytics (PostHog). Everything here is a no-op unless NEXT_PUBLIC_POSTHOG_KEY is set,
// and posthog-js is only downloaded when it is. Never send emails or names: readers are identified by their reader id.
import type { PostHog } from "posthog-js";

type Props = Record<string, string | number | boolean | null | undefined>;

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
let client: PostHog | undefined;
const queue: ((p: PostHog) => void)[] = [];

function run(fn: (p: PostHog) => void) {
  if (!KEY || typeof window === "undefined") return;
  if (client) fn(client);
  else if (queue.length < 50) queue.push(fn);
}

/** Called once from src/instrumentation-client.ts. Pageviews follow App Router navigations via history changes. */
export function initAnalytics() {
  if (!KEY) return;
  import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(KEY, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        defaults: "2026-08-30",
        capture_pageview: "history_change",
        person_profiles: "identified_only",
        autocapture: false,
        disable_session_recording: true,
      });
      client = posthog;
      queue.splice(0).forEach((fn) => fn(posthog));
    })
    .catch(() => {});
}

export const track = (event: string, props?: Props) => run((p) => p.capture(event, props));

export const identify = (readerId: string) => run((p) => p.get_distinct_id() !== readerId && p.identify(readerId));
