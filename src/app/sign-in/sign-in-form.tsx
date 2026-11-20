"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { LoaderCircle, Mail, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function SignInForm({ googleEnabled, devEmail }: { googleEnabled: boolean; devEmail: boolean }) {
  const params = useSearchParams();
  const linkError = params.get("error");
  // Only same-origin paths, so ?next= can't bounce to another site.
  const next = /^\/(?![/\\])/.test(params.get("next") ?? "") ? params.get("next")! : "/";
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(
    linkError ? "That sign-in link has expired or was already used. Request a new one." : null,
  );

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    const { error } = await authClient.signIn.magicLink({ email, callbackURL: next, errorCallbackURL: `/sign-in?next=${encodeURIComponent(next)}` });
    if (error) {
      setError(error.message ?? "Couldn't send the link. Try again.");
      setState("idle");
    } else setState("sent");
  }

  if (state === "sent") {
    return (
      <div className="mt-6 rounded-lg bg-accent p-4 text-accent-foreground" role="status">
        <p className="flex items-center gap-2 font-medium">
          <MailCheck className="h-4 w-4" />
          Check your inbox
        </p>
        <p className="mt-1 text-[13.5px] opacity-90">
          We sent a sign-in link to <span className="font-medium">{email}</span>. It works for 10 minutes.
          {devEmail && " (Dev mode: the link is printed in the server log.)"}
        </p>
        <button type="button" className="btn btn-ghost btn-sm mt-3 -ml-3" onClick={() => setState("idle")}>
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="mt-6">
      {googleEnabled && (
        <>
          <button
            type="button"
            className="btn btn-outline h-11 w-full"
            onClick={() => authClient.signIn.social({ provider: "google", callbackURL: next })}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.7 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z" />
            </svg>
            Continue with Google
          </button>
          <div className="my-5 flex items-center gap-3 text-[12px] text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      <form onSubmit={sendLink}>
        <label htmlFor="email" className="text-[13px] font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          className="input mt-1.5 h-11"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && (
          <p className="mt-2 text-[13px] text-destructive" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary mt-4 h-11 w-full" disabled={state === "sending"}>
          {state === "sending" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          Email me a sign-in link
        </button>
      </form>
    </div>
  );
}
