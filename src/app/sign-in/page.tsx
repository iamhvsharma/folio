import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="rise w-full max-w-sm">
        <Link href="/" className="mx-auto flex w-fit items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-primary font-serif text-[19px] italic leading-none text-primary-foreground">f</span>
          <span className="font-serif text-[22px] font-medium tracking-tight">Folio</span>
        </Link>
        <div className="card mt-8 p-6">
          <h1 className="font-serif text-[26px] leading-tight tracking-tight">Keep your library everywhere</h1>
          <p className="mt-2 text-[14px] text-muted-foreground">
            Sign in to save your books, sessions and notes to an account and open them on any device. Anything you&apos;ve already logged in this browser comes with you.
          </p>
          <Suspense>
            <SignInForm googleEnabled={googleEnabled} devEmail={!process.env.RESEND_API_KEY} />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-[13px] text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Keep reading without an account
          </Link>
        </p>
      </div>
    </div>
  );
}
