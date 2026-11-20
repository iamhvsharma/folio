import { followCounts, isFollowing } from "@/lib/friends";
import { getUser } from "@/lib/user";
import { FollowButton } from "./follow-button";

/** Follower counts and the Follow button for a public profile. */
export async function FollowSection({ userId, handle }: { userId: string; handle: string }) {
  const viewer = await getUser().catch(() => null);
  const signedIn = !!viewer?.account;
  const [counts, following] = await Promise.all([followCounts(userId), signedIn ? isFollowing(viewer!.id, userId) : false]);
  return <FollowButton handle={handle} counts={counts} following={following} mode={viewer?.id === userId ? "self" : signedIn ? "follow" : "signed-out"} />;
}
