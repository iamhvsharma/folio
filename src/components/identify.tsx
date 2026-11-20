"use client";

import { useEffect } from "react";
import { identify } from "@/lib/analytics";

/** Ties analytics events to the reader id (never the email). Renders nothing. */
export function Identify({ readerId }: { readerId: string }) {
  useEffect(() => identify(readerId), [readerId]);
  return null;
}
