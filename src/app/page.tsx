import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Hero } from "@/components/hero";
import { Experience, Projects, Volunteering } from "@/components/work";
import { Memories } from "@/components/memories";
import { GithubActivity } from "@/components/github-activity";
import { posts, dateLabel } from "@/lib/writing";
import { portfolioCard } from "@/lib/social";

export const metadata = {
  openGraph: {
    ...portfolioCard,
    title: "Anurag Tummapudi · AI Engineer",
    description:
      "I built LocalFlow, IPLAuction.fun and a portfolio you can explore on horseback.",
  },
};

export default function Home() {
  return (
    <div id="home">
      <Hero />
      <Experience />
      <Projects />
      <Volunteering />
      <Memories />
      {posts.length > 0 && (
        <section id="writing" className="column block">
          <h2>Writing</h2>
          {posts.map((post) => (
            <Link className="post" key={post.slug} href={`/blog/${post.slug}`}>
              <span>
                {post.title}
                <span className="post-summary">{post.description}</span>
              </span>
              <time dateTime={post.date}>{dateLabel(post.date)}</time>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </section>
      )}
      <GithubActivity />
    </div>
  );
}
