"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useRef, useState } from "react";
import { sites } from "@/data/portfolio";
import recruitment from "../../public/projects/ntl-recruitment.png";
import styles from "./design-gallery.module.css";

const designs = [
  {
    title: "Common Credit",
    src: sites.commoncredit.src,
    alt: "Illustrated hands holding phones with a trail of coins between them above the headline “Agents earn. Credit begins here.”",
  },
  {
    ...sites.nmms,
    alt: "Purple scholarship prep page with a playful 3D wordmark and a yellow app download button.",
  },
  {
    ...sites.kin,
    alt: "A black and white illustration of a family home beneath the headline “Pay the bills back home from your stablecoins”.",
  },
  {
    title: "Next Tech Lab",
    src: recruitment,
    alt: "Recruitment poster with a roadside billboard, applications timeline and a collage of lab members.",
  },
  {
    ...sites.pte,
    alt: "PTE practice landing page showing a student dashboard and a scored essay side by side.",
  },
];

export function DesignGallery() {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<React.Touch | null>(null);
  const [index, setIndex] = useState(0);
  const current = designs[index];

  function step(direction: number) {
    setIndex((i) => (i + direction + designs.length) % designs.length);
  }

  return (
    <div id="designs" className={`column ${styles.gallery}`}>
      <button
        type="button"
        className={styles.open}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span className={styles.stack} aria-hidden="true">
          {designs.slice(0, 3).map(({ title, src }) => (
            <Image key={title} src={src} sizes="100px" alt="" />
          ))}
        </span>
        Explore my other designs
        <svg
          width="44"
          height="22"
          viewBox="0 0 44 22"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2 16Q18 4 40 10M32 2Q35 7 41 10Q35 13 30 19"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <dialog
        className={styles.viewer}
        aria-label="Design gallery"
        ref={dialog}
        onClose={() => setIndex(0)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
      >
        <div className={styles.sheet}>
          <header>
            <h3 aria-live="polite" aria-atomic="true">
              {current.title}
              <span>
                {index + 1} / {designs.length}
              </span>
            </h3>
            <button
              type="button"
              className="close"
              aria-label="Close gallery"
              onClick={() => dialog.current?.close()}
            >
              <X size={19} />
            </button>
          </header>
          <div
            className={styles.screen}
            onTouchStart={(event) => {
              start.current =
                event.touches.length === 1 ? event.touches[0] : null;
            }}
            onTouchEnd={(event) => {
              if (!start.current) return;
              const dx =
                event.changedTouches[0].clientX - start.current.clientX;
              const dy =
                event.changedTouches[0].clientY - start.current.clientY;
              start.current = null;
              if (Math.abs(dx) > Math.max(40, Math.abs(dy)))
                step(dx < 0 ? 1 : -1);
            }}
          >
            <Image
              key={current.title}
              src={current.src}
              alt={current.alt}
              placeholder="blur"
              unoptimized
            />
          </div>
          <div className={styles.controls}>
            <button
              type="button"
              aria-label="Previous design"
              onClick={() => step(-1)}
            >
              <ArrowLeft size={19} />
            </button>
            {designs.map(({ title, src }, i) => (
              <button
                type="button"
                key={title}
                aria-label={title}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              >
                <Image src={src} sizes="72px" alt="" />
              </button>
            ))}
            <button
              type="button"
              aria-label="Next design"
              onClick={() => step(1)}
            >
              <ArrowRight size={19} />
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
