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
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const shelf = pgEnum("shelf", ["want", "reading", "finished"]);
export const noteKind = pgEnum("note_kind", ["note", "quote"]);
export const bookFormat = pgEnum("book_format", ["paper", "ebook", "audio"]);
export const loanDirection = pgEnum("loan_direction", ["lent", "borrowed"]);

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
