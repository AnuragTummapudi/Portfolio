"use client";

import { useRef, useState } from "react";
import Image, { type StaticImageData } from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  X,
} from "lucide-react";
import { memories, type Memory } from "@/data/portfolio";
import { playSound } from "@/lib/sound";

export function Photo({
  src,
  caption,
  alt,
}: {
  src: StaticImageData;
  caption: string;
  alt: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="keepsake">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Image src={src} sizes="150px" alt="" />
        <span>{caption}</span>
      </button>
      <dialog
        ref={dialog}
        aria-label={caption}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="album">
          <button
            className="close"
            aria-label="Close photo"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
          <Image
            className="full-photo"
            src={src}
            sizes="(max-width: 800px) 90vw, 760px"
            alt={alt}
          />
          <span className="label">{caption}</span>
        </div>
      </dialog>
    </div>
  );
}

function Print({ item, full = false }: { item: Memory; full?: boolean }) {
  return (
    <span className="print">
      {full ? (
        <Image
          className="full-photo"
          src={item.photo}
          alt={item.alt}
          sizes="(max-width: 800px) 90vw, 760px"
          unoptimized
        />
      ) : (
        <span
          className="picture"
          data-crop={
            item.photo.height > item.photo.width
              ? "portrait"
              : item.photo.width / item.photo.height > 1.7
                ? "wide"
                : undefined
          }
        >
          <Image
            fill
            src={item.photo}
            alt={item.alt}
            sizes="270px"
            draggable={false}
          />
        </span>
      )}
      <span className="label">{item.name}</span>
      <span className="caption">{item.caption}</span>
    </span>
  );
}

export function Memories() {
  const strip = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ start: number; left: number; dragged: boolean } | null>(
    null,
  );
  const [index, setIndex] = useState(0);
  const item = memories[index];
  function browse(direction: number) {
    const el = strip.current!;
    const edge = el.scrollWidth - el.clientWidth;
    const step = el.querySelector<HTMLElement>(".hanging")!.offsetWidth;
    const next = el.scrollLeft + step * direction;
    el.scrollTo({
      left:
        el.scrollLeft >= edge - 2 && direction > 0
          ? 0
          : el.scrollLeft < 2 && direction < 0
            ? edge
            : next,
    });
  }
  function change(direction: number) {
    setIndex((i) => (i + direction + memories.length) % memories.length);
  }
  return (
    <section className="block memories" id="hackathons">
      <div className="column heading">
        <h2>Hackathon memories</h2>
        <div className="arrows">
          <button aria-label="Scroll left" onClick={() => browse(-1)}>
            <ArrowLeft size={17} />
          </button>
          <button aria-label="Scroll right" onClick={() => browse(1)}>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
      <div className="line-wrap">
        <div
          className="line"
          ref={strip}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button === 0)
              drag.current = {
                start: e.clientX,
                left: e.currentTarget.scrollLeft,
                dragged: false,
              };
          }}
          onPointerMove={(e) => {
            const state = drag.current;
            if (!state || e.buttons !== 1) return;
            const dx = e.clientX - state.start;
            if (Math.abs(dx) > 5 || state.dragged) {
              state.dragged = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.classList.add("dragging");
              e.currentTarget.scrollLeft = state.left - dx;
            }
          }}
          onLostPointerCapture={(e) => {
            e.currentTarget.classList.remove("dragging");
            drag.current = null;
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <div className="thread">
            <svg
              className="string"
              viewBox="0 0 100 28"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0 0 Q50 56 100 0"
                fill="none"
                stroke="#ad9069"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {memories.map((memory, i) => {
              const x = (i + 0.5) / memories.length;
              // Place each clip on the same quadratic curve as the thread.
              return (
                <div
                  className="hanging"
                  key={memory.name}
                  style={{ top: 112 * x * (1 - x) }}
                >
                  <button
                    aria-haspopup="dialog"
                    onClick={() => {
                      setIndex(i);
                      dialog.current?.showModal();
                    }}
                  >
                    <Print item={memory} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <details className="column results">
        <summary>
          Hackathon results <ChevronDown size={15} />
        </summary>
        <dl>
          <div>
            <dt>1st overall</dt>
            <dd>HackSRM 7.0</dd>
          </div>
          <div>
            <dt>Runner-up</dt>
            <dd>
              IISc SysML 2.0, CodeFusion, Zero Jam, Omnitrix and the Microsoft
              Student Community Hackathon
            </dd>
          </div>
          <div>
            <dt>Finalist</dt>
            <dd>Blueprint at IIT Delhi</dd>
          </div>
        </dl>
      </details>
      <dialog
        ref={dialog}
        aria-label="Hackathon album"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft")
            playSound("paper");
          if (e.key === "ArrowRight") change(1);
          if (e.key === "ArrowLeft") change(-1);
        }}
      >
        <div className="album">
          <button
            className="close"
            aria-label="Close album"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
          <div aria-live="polite">
            <Print key={item.name} item={item} full />
            {item.note && <p>{item.note}</p>}
            {item.link && (
              <a
                href={item.link}
                onClick={() => {
                  dialog.current?.close();
                }}
              >
                See project <ArrowUpRight size={14} />
              </a>
            )}
          </div>
          <div className="arrows">
            <button aria-label="Previous photo" onClick={() => change(-1)}>
              <ArrowLeft size={18} />
            </button>
            {index + 1} / {memories.length}
            <button aria-label="Next photo" onClick={() => change(1)}>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
