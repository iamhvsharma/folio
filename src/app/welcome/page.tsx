import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/lib/user";
import { Onboarding } from "./onboarding";

export const metadata: Metadata = { title: "Welcome" };

export default function WelcomePage() {
  return (
    <div className="grid min-h-dvh place-items-center px-5 py-10">
      <Suspense fallback={<div className="h-[520px] w-full max-w-md animate-pulse rounded-2xl bg-muted" />}>
        <Welcome />
      </Suspense>
    </div>
  );
}

async function Welcome() {
  const user = await getUser();
  if (user.onboardedAt) redirect("/");
  return <Onboarding yearly={user.yearlyBookGoal} daily={user.dailyMinutesGoal} signedIn={!!user.account} />;
}
