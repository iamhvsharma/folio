export type ReadingList = {
  slug: string;
  title: string;
  blurb: string;
  hue: number; // tints the list card
  books: { title: string; author: string }[];
};

export const READING_LISTS: ReadingList[] = [
  {
    slug: "booker-prize-winners",
    title: "Booker Prize winners",
    blurb: "Modern winners worth the hype, from quiet to sweeping.",
    hue: 16,
    books: [
      { title: "The Remains of the Day", author: "Kazuo Ishiguro" },
      { title: "Wolf Hall", author: "Hilary Mantel" },
      { title: "The God of Small Things", author: "Arundhati Roy" },
      { title: "Life of Pi", author: "Yann Martel" },
      { title: "Midnight's Children", author: "Salman Rushdie" },
      { title: "The Sense of an Ending", author: "Julian Barnes" },
      { title: "Shuggie Bain", author: "Douglas Stuart" },
      { title: "Prophet Song", author: "Paul Lynch" },
    ],
  },
  {
    slug: "start-with-le-guin",
    title: "Start with Ursula K. Le Guin",
    blurb: "Big ideas, small words. The best way in to one of the greats.",
    hue: 205,
    books: [
      { title: "A Wizard of Earthsea", author: "Ursula K. Le Guin" },
      { title: "The Left Hand of Darkness", author: "Ursula K. Le Guin" },
      { title: "The Dispossessed", author: "Ursula K. Le Guin" },
      { title: "The Lathe of Heaven", author: "Ursula K. Le Guin" },
      { title: "The Tombs of Atuan", author: "Ursula K. Le Guin" },
      { title: "The Word for World Is Forest", author: "Ursula K. Le Guin" },
    ],
  },
  {
    slug: "short-modern-classics",
    title: "Modern classics under 250 pages",
    blurb: "Finish a masterpiece this weekend.",
    hue: 152,
    books: [
      { title: "Of Mice and Men", author: "John Steinbeck" },
      { title: "The Old Man and the Sea", author: "Ernest Hemingway" },
      { title: "Breakfast at Tiffany's", author: "Truman Capote" },
      { title: "Small Things Like These", author: "Claire Keegan" },
      { title: "Giovanni's Room", author: "James Baldwin" },
      { title: "The Stranger", author: "Albert Camus" },
      { title: "Train Dreams", author: "Denis Johnson" },
      { title: "The Great Gatsby", author: "F. Scott Fitzgerald" },
    ],
  },
  {
    slug: "big-idea-nonfiction",
    title: "Big-idea nonfiction",
    blurb: "Books that change how you see everything else.",
    hue: 284,
    books: [
      { title: "Sapiens", author: "Yuval Noah Harari" },
      { title: "Thinking, Fast and Slow", author: "Daniel Kahneman" },
      { title: "The Selfish Gene", author: "Richard Dawkins" },
      { title: "Guns, Germs, and Steel", author: "Jared Diamond" },
      { title: "The Structure of Scientific Revolutions", author: "Thomas S. Kuhn" },
      { title: "Braiding Sweetgrass", author: "Robin Wall Kimmerer" },
      { title: "The Body Keeps the Score", author: "Bessel van der Kolk" },
    ],
  },
  {
    slug: "science-fiction-essentials",
    title: "Science fiction essentials",
    blurb: "The canon, plus a few modern favorites.",
    hue: 233,
    books: [
      { title: "Dune", author: "Frank Herbert" },
      { title: "Foundation", author: "Isaac Asimov" },
      { title: "Neuromancer", author: "William Gibson" },
      { title: "The Martian", author: "Andy Weir" },
      { title: "Project Hail Mary", author: "Andy Weir" },
      { title: "Kindred", author: "Octavia E. Butler" },
      { title: "Klara and the Sun", author: "Kazuo Ishiguro" },
    ],
  },
  {
    slug: "build-better-habits",
    title: "Build better habits",
    blurb: "Short, practical, and actually useful.",
    hue: 40,
    books: [
      { title: "Atomic Habits", author: "James Clear" },
      { title: "Deep Work", author: "Cal Newport" },
      { title: "The Power of Habit", author: "Charles Duhigg" },
      { title: "Four Thousand Weeks", author: "Oliver Burkeman" },
      { title: "Essentialism", author: "Greg McKeown" },
      { title: "Tiny Habits", author: "BJ Fogg" },
    ],
  },
];

export const getReadingList = (slug: string) => READING_LISTS.find((l) => l.slug === slug);
