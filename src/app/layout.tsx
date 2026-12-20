import type { Metadata } from "next";
import localFont from "next/font/local";
import "@fontsource-variable/besley";
import "@fontsource-variable/caveat";
import "./base.css";
import "./motion.css";
import "./work.css";
import "./globals.css";
import "./night.css";
import "./scenes.css";
import { users, placements } from "@/data/portfolio";
import { portfolioCard } from "@/lib/social";
import { Footer } from "@/components/footer";
import { Navigation } from "@/components/navigation";
import { Opening } from "@/components/opening";

const switzer = localFont({
  src: "./switzer.woff2",
  weight: "100 900",
  variable: "--switzer",
});
const host =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:3000"
    : "https://www.anuragtummapudi.in");

export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: {
    default: "Anurag Tummapudi — AI Engineer",
    template: "%s · Anurag Tummapudi",
  },
  description: `AI engineer in India with wins and placements at ${placements} hackathons. I build voice agents, LocalFlow and IPLAuction.fun, a cricket auction platform with ${users} users.`,
  openGraph: portfolioCard,
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      suppressHydrationWarning
      lang="en"
      className={switzer.variable}
      data-scroll-behavior="smooth"
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try {
          if (localStorage.getItem("portfolio-theme")==="dark") document.documentElement.dataset.theme="dark";
        } catch {}`,
          }}
        />
      </head>
      <body>
        <Opening />
        <a href="#content" className="skip">
          Skip to content
        </a>
        <Navigation />
        <main id="content">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
