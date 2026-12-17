"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import avatar from "../../anurag-anime.png";
import mark from "@/app/icon.svg";
import { useNight } from "./preferences";

const firstVisit = `try {
  if (location.pathname === "/" && location.hash === "#home" && sessionStorage.getItem("from-ride")) {
    sessionStorage.removeItem("from-ride");
    document.currentScript.dataset.returning = "true";
  }
  if (location.pathname === "/" && !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches && !sessionStorage.getItem("intro")) {
    document.currentScript.dataset.play = "true";
    sessionStorage.setItem("intro", "seen");
  }
} catch {}`;

export function Opening() {
  const night = useNight();
  const trigger = useRef<HTMLScriptElement>(null);
  useEffect(() => {
    function finish() {
      trigger.current?.removeAttribute("data-play");
      trigger.current?.removeAttribute("data-returning");
    }
    const events = [
      "keydown",
      "pointerdown",
      "wheel",
      "touchstart",
      "pagehide",
    ];
    events.forEach((event) =>
      window.addEventListener(event, finish, { passive: true }),
    );
    return () =>
      events.forEach((event) => window.removeEventListener(event, finish));
  }, []);
  return (
    <>
      <script
        ref={trigger}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: firstVisit }}
      />
      <div
        className="opening"
        aria-hidden="true"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget)
            trigger.current?.removeAttribute("data-play");
        }}
      >
        <div className="signature">
          <span>Anurag</span>
          <div className="reel">
            <Image src={avatar} alt="" sizes="110px" />
            <Image
              src={night ? "/scenes/coast-night.png" : "/scenes/coast-day.png"}
              width={480}
              height={182}
              alt=""
              unoptimized
            />
            <Image src={mark} width={108} height={108} alt="" unoptimized />
          </div>
          <span>Tummapudi</span>
        </div>
        <span className="intro-role">AI Engineer</span>
        <span className="skip-intro">Skip intro</span>
      </div>
      <div className="clouds return-clouds" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </>
  );
}
