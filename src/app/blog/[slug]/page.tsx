import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Markdown from "react-markdown";
import hljs from "highlight.js/lib/common";
import "highlight.js/styles/github.css";
import { sites } from "@/data/portfolio";
import { SiteLink } from "@/components/preview";
import { portfolioCard } from "@/lib/social";
import { dateLabel, findPost, posts } from "@/lib/writing";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  if (!post) notFound();
  const { title, description, date } = post;
  return {
    title,
    description,
    openGraph: {
      ...portfolioCard,
      title,
      description,
      type: "article",
      publishedTime: date,
    },
  };
}

export default async function Article({ params }: Props) {
  const post = findPost((await params).slug);
  if (!post) notFound();
  return (
    <article className="column subpage prose">
      <Link href="/#writing">
        <ArrowLeft size={15} /> Writing
      </Link>
      <h1>{post.title}</h1>
      <p className="byline">
        Anurag Tummapudi · {dateLabel(post.date)} · {post.minutes} min read
      </p>
      <Markdown
        components={{
          code({ className, children }) {
            const language = className?.match(/language-([\w-]+)/)?.[1];
            if (!language || !hljs.getLanguage(language))
              return <code>{children}</code>;
            return (
              <code
                className="hljs"
                dangerouslySetInnerHTML={{
                  __html: hljs.highlight(String(children), { language }).value,
                }}
              />
            );
          },
          a({ href, children }) {
            const site = Object.values(sites).find(
              (site) =>
                site.href === href ||
                site.href.replace("www.", "").replace(/\/$/, "") === href,
            );
            if (site) return <SiteLink site={site}>{children}</SiteLink>;
            return href?.endsWith(".mp4") ? (
              <video
                controls
                preload="metadata"
                src={href}
                aria-label={String(children)}
              />
            ) : (
              <a href={href}>{children}</a>
            );
          },
        }}
      >
        {post.body}
      </Markdown>
      <Link href="/#writing">
        <ArrowLeft size={15} /> Back to writing
      </Link>
    </article>
  );
}
