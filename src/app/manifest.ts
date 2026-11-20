import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Folio — read more, every day",
    short_name: "Folio",
    description: "A calm reading tracker: daily goals, streaks, focus sessions and a finish date for every book.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF8F5",
    theme_color: "#C14E25",
    categories: ["books", "education", "productivity"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Discover books", url: "/discover", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "Library", url: "/library", icons: [{ src: "/icon/192", sizes: "192x192" }] },
    ],
  };
}
