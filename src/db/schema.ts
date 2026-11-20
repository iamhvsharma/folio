import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  smallint,
  boolean,
  date,
  timestamp,
  uniqueIndex,
  index,
  primaryKey,
  jsonb,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const shelf = pgEnum("shelf", ["want", "reading", "finished"]);
export const noteKind = pgEnum("note_kind", ["note", "quote"]);
export const bookFormat = pgEnum("book_format", ["paper", "ebook", "audio"]);
export const loanDirection = pgEnum("loan_direction", ["lent", "borrowed"]);
export const challengeKind = pgEnum("challenge_kind", ["minutes", "pages", "books", "book"]);

const ts = (name: string) => timestamp(name, { withTimezone: true });

/** A reader profile. Anonymous ones are keyed by the folio_uid cookie; signed-in ones link to an auth user. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  authUserId: text("auth_user_id")
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  yearlyBookGoal: integer("yearly_book_goal").notNull().default(24),
  dailyMinutesGoal: integer("daily_minutes_goal").notNull().default(30),
  // Bitmask Mon=1 … Sun=64; 0 = reminders off. Time is local "HH:MM" in reminderTimeZone.
  reminderDays: integer("reminder_days").notNull().default(0),
  reminderTime: text("reminder_time").notNull().default("20:00"),
  reminderTimeZone: text("reminder_time_zone").notNull().default("UTC"),
  lastReminderOn: date("last_reminder_on"),
  // Habit engine: rest days (bitmask Mon=1 … Sun=64) don't break a streak; freezes bridge a missed day.
  restDays: integer("rest_days").notNull().default(0),
  streakFreezes: integer("streak_freezes").notNull().default(0),
  onboardedAt: ts("onboarded_at"),
  // Public profile (/u/handle). Only shown when isPublic.
  handle: text("handle").unique(),
  displayName: text("display_name"),
  bio: text("bio"),
  isPublic: boolean("is_public").notNull().default(false),
  // Personal invite link (/invite/<code>); accepting it makes inviter and invitee follow each other.
  inviteCode: text("invite_code").unique(),
  invitedBy: uuid("invited_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/**
 * Book catalog. `olKey` is a source key: "/works/OL…W" (Open Library), "gb:<id>" (Google Books),
 * "isbn:<isbn>" (imports) or "manual:<uuid>" (added by hand, private to `createdBy`).
 */
export const books = pgTable("books", {
  id: uuid("id").primaryKey().defaultRandom(),
  olKey: text("ol_key").notNull().unique(),
  title: text("title").notNull(),
  authors: text("authors").notNull(),
  coverUrl: text("cover_url"),
  pageCount: integer("page_count"),
  publishedYear: integer("published_year"),
  isbn: text("isbn"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }),
});

export const userBooks = pgTable(
  "user_books",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id),
    status: shelf("status").notNull().default("want"),
    format: bookFormat("format").notNull().default("paper"),
    // Progress in the format's unit: pages (paper), percent (ebook) or minutes (audio).
    currentPage: integer("current_page").notNull().default(0),
    // Total in the same unit; null = use books.pageCount (paper) / 100 (ebook).
    total: integer("total"),
    owned: boolean("owned").notNull().default(true),
    location: text("location"),
    rating: smallint("rating"),
    shareToken: text("share_token").unique(),
    targetDate: date("target_date"), // "finish by" date for the daily plan
    review: text("review"),
    startedAt: ts("started_at"),
    finishedAt: ts("finished_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_books_user_book_uq").on(t.userId, t.bookId)],
);

export const readingSessions = pgTable(
  "reading_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userBookId: uuid("user_book_id")
      .notNull()
      .references(() => userBooks.id, { onDelete: "cascade" }),
    startedAt: ts("started_at").notNull(),
    endedAt: ts("ended_at").notNull(),
    minutes: integer("minutes").notNull(),
    // Unit of start/end at the time of the session; a later format change mustn't reinterpret history.
    format: bookFormat("format").notNull().default("paper"),
    startPage: integer("start_page").notNull(),
    endPage: integer("end_page").notNull(),
  },
  (t) => [
    index("reading_sessions_user_started_idx").on(t.userId, t.startedAt),
    index("reading_sessions_user_book_idx").on(t.userBookId),
  ],
);

export const notes = pgTable(
  "notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userBookId: uuid("user_book_id")
      .notNull()
      .references(() => userBooks.id, { onDelete: "cascade" }),
    kind: noteKind("kind").notNull().default("quote"),
    body: text("body").notNull(),
    page: integer("page"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("notes_user_book_idx").on(t.userBookId)],
);

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    shareToken: text("share_token").unique(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("collections_user_idx").on(t.userId)],
);

export const collectionBooks = pgTable(
  "collection_books",
  {
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    userBookId: uuid("user_book_id")
      .notNull()
      .references(() => userBooks.id, { onDelete: "cascade" }),
    addedAt: ts("added_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.userBookId] })],
);

export const loans = pgTable(
  "loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userBookId: uuid("user_book_id")
      .notNull()
      .references(() => userBooks.id, { onDelete: "cascade" }),
    direction: loanDirection("direction").notNull(),
    person: text("person").notNull(),
    startedOn: date("started_on").notNull(),
    dueOn: date("due_on"),
    returnedOn: date("returned_on"),
    lastReminderOn: date("last_reminder_on"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("loans_user_idx").on(t.userId)],
);

export type Shelf = (typeof shelf.enumValues)[number];
export type NoteKind = (typeof noteKind.enumValues)[number];
export type BookFormat = (typeof bookFormat.enumValues)[number];
export type LoanDirection = (typeof loanDirection.enumValues)[number];

/** Days a streak freeze was spent on (one row per bridged day). */
export const streakFreezeDays = pgTable(
  "streak_freeze_days",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Web Push subscriptions (one per browser/device). */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("push_subscriptions_user_idx").on(t.userId)],
);

/**
 * Buddy reads and challenges. kind: minutes/pages/books = reach `target` between the dates;
 * book = everyone reads `bookId` (progress = percent through it).
 */
export const challenges = pgTable("challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: challengeKind("kind").notNull(),
  target: integer("target"),
  bookId: uuid("book_id").references(() => books.id),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  inviteToken: text("invite_token").notNull().unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const challengeMembers = pgTable(
  "challenge_members",
  {
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: ts("joined_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.challengeId, t.userId] }), index("challenge_members_user_idx").on(t.userId)],
);

export type ChallengeKind = (typeof challengeKind.enumValues)[number];

// ─── Gamification ────────────────────────────────────────────────────────────

/** Badges a reader has unlocked. `badgeId` is a key from src/lib/achievements.ts. */
export const userAchievements = pgTable(
  "user_achievements",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeId: text("badge_id").notNull(),
    unlockedAt: ts("unlocked_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeId] })],
);

/** Weekly quests a reader completed. `week` is the ISO week of the reader's local Monday, e.g. "2026-W47". */
export const questCompletions = pgTable(
  "quest_completions",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    week: text("week").notNull(),
    questId: text("quest_id").notNull(),
    completedAt: ts("completed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.week, t.questId] })],
);

// ─── Social ──────────────────────────────────────────────────────────────────

/** One-way follow (no approval). Only readers with a public profile can be followed. */
export const follows = pgTable(
  "follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followeeId: uuid("followee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.followerId, t.followeeId] }), index("follows_followee_idx").on(t.followeeId)],
);

export const activityKind = pgEnum("activity_kind", ["started", "finished", "badge", "streak", "quest"]);

/**
 * Feed events. Always recorded; only shown to others while the author's profile is public.
 * data: started/finished → { rating? }, badge → { badgeId }, streak → { days }, quest → { questId }.
 */
export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: activityKind("kind").notNull(),
    bookId: uuid("book_id").references(() => books.id, { onDelete: "cascade" }),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("activities_user_created_idx").on(t.userId, t.createdAt)],
);

/** One reaction per reader per activity; reacting again changes the emoji. */
export const reactions = pgTable(
  "reactions",
  {
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.userId] })],
);

/** "Go read!" nudges between friends; at most one per sender → recipient per day (sender's local day). */
export const nudges = pgTable(
  "nudges",
  {
    fromId: uuid("from_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toId: uuid("to_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.fromId, t.toId, t.day] }), index("nudges_to_idx").on(t.toId, t.createdAt)],
);

export type ActivityKind = (typeof activityKind.enumValues)[number];

/** In-app beta feedback ("What's working, what's not?"). Read on /admin. */
export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    message: text("message").notNull(),
    page: text("page"),
    mood: smallint("mood"), // 1 = 😕, 2 = 😐, 3 = 🙂
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("feedback_created_idx").on(t.createdAt)],
);
