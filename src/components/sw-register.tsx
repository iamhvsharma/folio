"use client";

import { useEffect } from "react";

/** Registers the push-only service worker. updateViaCache "none" so a new sw.js is always picked up. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
