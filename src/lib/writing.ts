import { readFileSync } from "node:fs";
import { join } from "node:path";

const articles = [
  {
    slug: "a-shortcut-for-dictation",
    title: "A keyboard shortcut for speaking",
    description:
      "How LocalFlow handles a double tap, a cancelled recording and a missing cursor.",
    date: "2026-12-17",
    draft: false,
  },
  {
    slug: "voice-latency",
    title: "Where a voice agent spends its time",
    description:
      "Tracing an 840 ms pause from the caller’s last word to the first audible reply.",
    date: "2026-12-17",
    draft: false,
  },
];

export const posts = articles.filter((post) => !post.draft);

export function findPost(slug: string) {
  const post = posts.find((p) => p.slug === slug);
  if (!post) return;
  const body = readFileSync(
    join(process.cwd(), "content", post.slug + ".md"),
    "utf8",
  );
  return {
    ...post,
    body,
    minutes: Math.max(1, Math.ceil(body.split(/\s+/).length / 220)),
  };
}

export function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
