"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, LoaderCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

type State = "loading" | "unsupported" | "unconfigured" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

/** "Push notifications on this device" toggle, shown inside the Reminders card. */
export function PushSettings() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const detect = async (): Promise<State> => {
      if (!PUBLIC_KEY) return "unconfigured";
      if (!supported) return "unsupported";
      if (Notification.permission === "denied") return "denied";
      try {
        return (await currentSubscription()) ? "on" : "off";
      } catch {
        return "unsupported";
      }
    };
    detect().then((s) => !cancelled && setState(s));
    return () => {
      cancelled = true;
    };
  }, []);

  async function turnOn() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY!) }));
      await api("/api/push/subscribe", "POST", sub.toJSON());
      setState("on");
      toast.success("Notifications are on for this device");
    } catch (e) {
      toast.error((e as Error).message || "Couldn't turn on notifications");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      if (sub) {
        await api("/api/push/subscribe", "DELETE", { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
      toast.success("Notifications are off for this device");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      await api("/api/push/test", "POST");
      toast.success("Test notification sent");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const note = (text: string) => <p className="text-[13px] text-muted-foreground">{text}</p>;

  return (
    <div className="mt-5 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[14px] font-medium">
            {state === "on" ? <BellRing className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4 text-muted-foreground" />}
            Push notifications on this device
          </p>
          <div className="mt-0.5">
            {state === "loading" && note("Checking this browser…")}
            {state === "unconfigured" && note("Push isn't configured on this server.")}
            {state === "unsupported" &&
              note("This browser can't receive push notifications. On iPhone, add Folio to your Home Screen first (Share → Add to Home Screen).")}
            {state === "denied" && note("Notifications are blocked for Folio. Allow them in your browser's site settings, then reload.")}
            {state === "off" && note("Get reminders and due-date nudges here, using the days and time above.")}
            {state === "on" && note("Reminders arrive on this device, on the days and time above.")}
          </div>
        </div>
        {(state === "off" || state === "on") && (
          <div className="flex shrink-0 items-center gap-2">
            {state === "on" && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={sendTest} disabled={busy}>
                <Send className="h-3.5 w-3.5" />
                Send test
              </button>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={state === "on"}
              aria-label="Push notifications on this device"
              disabled={busy}
              onClick={state === "on" ? turnOff : turnOn}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-60 ${state === "on" ? "bg-primary" : "bg-input"}`}
            >
              <span className={`inline-block h-5 w-5 rounded-full bg-card shadow transition-transform ${state === "on" ? "translate-x-[22px]" : "translate-x-0.5"}`} />
              {busy && <LoaderCircle className="absolute -right-6 h-4 w-4 animate-spin text-muted-foreground" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
