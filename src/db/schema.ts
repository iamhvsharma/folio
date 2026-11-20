import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  smallint,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const shelf = pgEnum("shelf", ["want", "reading", "finished"]);
export const noteKind = pgEnum("note_kind", ["note", "quote"]);

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable("users", {
  id: uuid("id").primaryKey(), // = folio_uid cookie
  yearlyBookGoal: integer("yearly_book_goal").notNull().default(24),
  dailyMinutesGoal: integer("daily_minutes_goal").notNull().default(30),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// Shared catalog cache of Open Library works.
export const books = pgTable("books", {
  id: uuid("id").primaryKey().defaultRandom(),
  olKey: text("ol_key").notNull().unique(), // "/works/OL82563W"
  title: text("title").notNull(),
  authors: text("authors").notNull(),
  coverUrl: text("cover_url"),
  pageCount: integer("page_count"),
  publishedYear: integer("published_year"),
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
    currentPage: integer("current_page").notNull().default(0),
    rating: smallint("rating"),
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

export type Shelf = (typeof shelf.enumValues)[number];
export type NoteKind = (typeof noteKind.enumValues)[number];
