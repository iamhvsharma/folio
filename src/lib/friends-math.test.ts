import { describe, expect, it } from "vitest";
import { activityLine, applyReaction, decodeCursor, encodeCursor, inviteText, isInviteCode, isStreakMilestone, leagueCut, newInviteCode, timeAgo } from "./friends-math";

describe("isStreakMilestone", () => {
  it("hits the fixed milestones", () => [7, 30, 50, 100, 150, 200, 365].forEach((d) => expect(isStreakMilestone(d)).toBe(true)));
  it("then every 100 days", () => [400, 500, 1000].forEach((d) => expect(isStreakMilestone(d)).toBe(true)));
  it("skips everything else", () => [0, 1, 6, 8, 14, 300, 366, 450].forEach((d) => expect(isStreakMilestone(d)).toBe(false)));
});

describe("cursor", () => {
  const ts = "2026-11-20T10:15:30.123456Z";
  const id = "0b7c6a2e-3c1f-4d2a-9b7e-8f1a2b3c4d5e";
  it("round-trips", () => expect(decodeCursor(encodeCursor(ts, id))).toEqual({ ts, id }));
  it("rejects junk", () => {
    expect(decodeCursor("nope")).toBeNull();
    expect(decodeCursor(null)).toBeNull();
    expect(decodeCursor(encodeCursor("not a date", id))).toBeNull();
    expect(decodeCursor(encodeCursor(ts, "x'; drop table"))).toBeNull();
  });
});

describe("activityLine", () => {
  it("describes each kind", () => {
    expect(activityLine("started", {})).toBe("started reading");
    expect(activityLine("streak", { days: 30 })).toBe("hit a 30-day reading streak");
    expect(activityLine("badge", { badgeId: "night-owl" }, { name: "Night owl", emoji: "🦉" })).toBe("earned the 🦉 Night owl badge");
    expect(activityLine("quest", { questId: "q1" }, { name: "Read on 5 days" })).toBe("completed the quest “Read on 5 days”");
  });
  it("falls back to the raw id", () => {
    expect(activityLine("badge", { badgeId: "mystery" })).toBe("earned the mystery badge");
    expect(activityLine("quest", { questId: "q9" })).toBe("completed the quest “q9”");
  });
});

describe("applyReaction", () => {
  it("adds, switches and removes", () => {
    const a = applyReaction({ "🔥": 2 }, null, "🔥");
    expect(a).toEqual({ counts: { "🔥": 3 }, mine: "🔥" });
    const b = applyReaction(a.counts, a.mine, "👏");
    expect(b).toEqual({ counts: { "🔥": 2, "👏": 1 }, mine: "👏" });
    expect(applyReaction(b.counts, b.mine, null)).toEqual({ counts: { "🔥": 2 }, mine: null });
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-20T12:00:00Z");
  it("formats relative times", () => {
    expect(timeAgo(new Date("2026-11-20T11:59:30Z"), now)).toBe("just now");
    expect(timeAgo(new Date("2026-11-20T11:55:00Z"), now)).toBe("5m ago");
    expect(timeAgo(new Date("2026-11-20T09:00:00Z"), now)).toBe("3h ago");
    expect(timeAgo(new Date("2026-11-18T12:00:00Z"), now)).toBe("2d ago");
    expect(timeAgo(new Date("2026-10-01T12:00:00Z"), now)).toBe("Oct 1");
  });
});

describe("invite codes", () => {
  it("generates valid, distinct codes", () => {
    const codes = Array.from({ length: 200 }, () => newInviteCode());
    codes.forEach((c) => expect(isInviteCode(c)).toBe(true));
    expect(new Set(codes).size).toBe(200);
  });
  it("maps every byte into the alphabet", () => {
    expect(newInviteCode((n) => new Uint8Array(n).fill(0))).toBe("aaaaaaaa");
    expect(newInviteCode((n) => new Uint8Array(n).fill(255))).toBe("99999999");
    expect(isInviteCode(newInviteCode((n) => Uint8Array.from({ length: n }, (_, i) => i * 37)))).toBe(true);
  });
  it("rejects junk", () => {
    ["", "abc", "abcdefghj", "ABCDEFGH", "abcdefgi", "abcdefg0", "abcd/efg", "../../etc"].forEach((c) => expect(isInviteCode(c)).toBe(false));
    expect(isInviteCode(null)).toBe(false);
  });
  it("prefills the share text", () => expect(inviteText("https://x.app/invite/abc")).toMatch(/^I'm tracking my reading on Folio\..*https:\/\/x\.app\/invite\/abc$/));
});

describe("leagueCut", () => {
  const m = (id: number, isMe = false) => ({ id, isMe });
  it("adds my row when I'm below the cut", () => {
    const all = [m(1), m(2), m(3), m(4, true)];
    expect(leagueCut(all, 2)).toEqual({ top: [m(1), m(2)], me: m(4, true) });
  });
  it("doesn't repeat me when I'm in the top", () => expect(leagueCut([m(1, true), m(2)], 2)).toEqual({ top: [m(1, true), m(2)], me: null }));
  it("handles leagues without me", () => expect(leagueCut([m(1), m(2), m(3)], 2)).toEqual({ top: [m(1), m(2)], me: null }));
});
