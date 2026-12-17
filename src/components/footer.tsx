"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { email, github, linkedin } from "@/data/portfolio";
import { Coast } from "./scenes";
import { playRide, playSound } from "@/lib/sound";

const game = process.env.NEXT_PUBLIC_GAME_URL || "/ride";

function Counter() {
  const [count, setCount] = useState<number>();
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/visits", { method: "POST" });
        if (response.status === 200) setCount((await response.json()).count);
      } catch {
        /* The footer works offline. */
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []);
  return count ? (
    <span>
      {count.toLocaleString("en")} {count === 1 ? "visit" : "visits"}
    </span>
  ) : null;
}

export function Footer() {
  const [copied, setCopied] = useState(false);
  const [riding, setRiding] = useState(false);
  function ride() {
    if (riding) return;
    playRide();
    setRiding(true);
  }
  useEffect(() => {
    const reset = () => setRiding(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  useEffect(() => {
    if (!riding) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const handoff = setTimeout(() => location.assign(game), reduced ? 0 : 880);
    return () => clearTimeout(handoff);
  }, [riding]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      playSound("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      location.assign(`mailto:${email}`);
    }
  }
  return (
    <footer id="contact" className="block">
      <div className="column">
        <h2>Say hello</h2>
        <p className="contact-text">
          You can reach me at <a href={`mailto:${email}`}>{email}</a>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Copied" : "Copy email"}
          >
            {copied ? <Check size={16} /> : <Copy size={15} />}
          </button>
          or find me on <a href={github}>GitHub</a> and{" "}
          <a href={linkedin}>LinkedIn</a>.
        </p>
        <div className="credits">
          <span>© {new Date().getFullYear()} Anurag Tummapudi</span>
          <Counter />
        </div>
      </div>
      <div className="seaside">
        <span id="ride-audio" hidden>
          The ride opens with cloud sounds. Use Ambience and Music to mute them separately.
        </span>
        <button
          type="button"
          className="invitation"
          aria-describedby="ride-audio"
          onClick={ride}
        >
          Explore my other world <ArrowUpRight size={16} />
        </button>
        <Coast onRide={ride} riding={riding} />
      </div>
      {riding && (
        <div className="clouds" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      )}
    </footer>
  );
}
