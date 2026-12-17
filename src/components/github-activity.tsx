"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useNight } from "@/components/preferences";
import { github, githubUsername } from "@/data/portfolio";

const Calendar = dynamic(
  () => import("react-github-calendar").then((m) => m.GitHubCalendar),
  { ssr: false },
);

export function GithubActivity() {
  const night = useNight();
  const area = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = area.current!;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "500px" },
    );
    observer.observe(el);
    const updates = new ResizeObserver(() => {
      el.scrollLeft = el.scrollWidth;
    });
    updates.observe(el.firstElementChild!);
    return () => {
      observer.disconnect();
      updates.disconnect();
    };
  }, []);
  return (
    <section className="column block" id="github-activity">
      <h2>
        <a href={github}>
          GitHub activity <ArrowUpRight size={19} />
        </a>
      </h2>
      <div className="activity" ref={area}>
        <div>
          {visible && (
            <Calendar
              username={githubUsername}
              colorScheme={night ? "dark" : "light"}
              blockSize={9}
              blockMargin={3}
              blockRadius={2}
              fontSize={13}
              theme={{
                light: ["#eeefea", "#c3e2b4", "#89bf82", "#48915a", "#215d46"],
                dark: ["#233243", "#21554e", "#34866c", "#65bc88", "#b8e7a2"],
              }}
              errorMessage="See my latest contributions on GitHub."
            />
          )}
        </div>
      </div>
    </section>
  );
}
