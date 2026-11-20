import Link from "next/link";
import { getUser } from "@/lib/user";
import { ProfileForm } from "./profile-form";

/** Public profile settings (F1). Mounted in Settings inside <Suspense>. */
export async function ProfileSettings() {
  const user = await getUser();
  return (
    <section id="profile" className="card mt-4 scroll-mt-6 p-5 md:p-6">
      <h2 className="font-serif text-[21px] tracking-tight">Public profile</h2>
      <p className="mt-1 text-[13.5px] text-muted-foreground">
        An optional page that shows what you&apos;re reading, your goal, your reading days and favorite quotes. Notes always stay private.
      </p>
      {user.account ? (
        <ProfileForm
          handle={user.handle}
          displayName={user.displayName}
          bio={user.bio}
          isPublic={user.isPublic}
          suggested={user.account.email.split("@")[0].toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24)}
        />
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13.5px] text-muted-foreground">Sign in to get a public profile.</p>
          <Link href="/sign-in" className="btn btn-secondary">
            Sign in
          </Link>
        </div>
      )}
    </section>
  );
}
