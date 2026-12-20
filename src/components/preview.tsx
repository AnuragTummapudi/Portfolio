"use client";

import Image, { type StaticImageData } from "next/image";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowUpRight } from "lucide-react";
import type { Site } from "@/data/portfolio";

export function SiteLink({
  site,
  children,
}: {
  site: Site;
  children?: ReactNode;
}) {
  if (!site.src) return <a href={site.href}>{children ?? site.title}</a>;

  return (
    <Preview
      href={site.href}
      src={site.src}
      caption={
        site.href.startsWith("https://github.com/")
          ? `${site.title} on GitHub`
          : site.title
      }
    >
      {children ?? site.title}
    </Preview>
  );
}

export function Preview({
  children,
  src,
  caption,
  href,
  square = false,
}: {
  children: ReactNode;
  src?: StaticImageData;
  caption: string;
  href?: string;
  square?: boolean;
}) {
  const [show, setShow] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const popup = useRef<HTMLSpanElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const touch = useRef(false);

  function cancelHover() {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
  }
  const close = useCallback(() => {
    cancelHover();
    setShow(false);
  }, []);
  useEffect(() => cancelHover, []);
  useLayoutEffect(() => {
    if (!show) return;
    const box = popup.current!;
    const trigger = wrap.current!;
    function position() {
      const anchor = trigger.getBoundingClientRect();
      const width = box.offsetWidth;
      const left = Math.min(
        document.documentElement.clientWidth - width - 14,
        Math.max(14, anchor.left + (anchor.width - width) / 2),
      );
      box.style.left = left - anchor.left + "px";
      box.classList.toggle(
        "below",
        anchor.top < box.offsetHeight + 86 &&
          innerHeight - anchor.bottom > anchor.top - 86,
      );
    }
    function dismiss(e: Event) {
      if (!trigger.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (trigger.contains(document.activeElement))
          trigger
            .querySelector<HTMLElement>(".preview-trigger")
            ?.focus({ preventScroll: true });
        close();
      }
    }
    position();
    window.addEventListener("resize", position);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [show, close]);
  return (
    <span
      ref={wrap}
      className="preview"
      onPointerMove={(e) => {
        // Wait for deliberate movement so the opening animation can't trigger a card.
        if (e.pointerType !== "mouse" || show || hoverTimer.current) return;
        hoverTimer.current = window.setTimeout(() => {
          hoverTimer.current = undefined;
          setShow(true);
        }, 150);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") close();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      {href ? (
        <a
          href={href}
          className="preview-trigger"
          onPointerDown={(e) => {
            touch.current = e.pointerType === "touch";
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setShow(true);
          }}
          onClick={(e) => {
            if (e.detail > 0 && touch.current && !show) {
              e.preventDefault();
              setShow(true);
            } else close();
          }}
        >
          {children}
        </a>
      ) : (
        <button
          className="preview-trigger"
          type="button"
          aria-expanded={show}
          onClick={() => {
            cancelHover();
            setShow(!show);
          }}
        >
          {children}
        </button>
      )}
      {show && (
        <span className="popover" ref={popup}>
          {href && src ? (
            <a className="paper" href={href} onClick={close} tabIndex={-1}>
              <Image src={src} sizes="(max-width: 400px) 84vw, 340px" alt="" />
              <span>
                {caption} <ArrowUpRight size={14} />
              </span>
            </a>
          ) : (
            <span className={square ? "paper square" : "paper"}>
              {src ? (
                <Image src={src} width={280} height={280} alt="" />
              ) : (
                <span className="soundbars" aria-hidden="true">
                  {Array.from({ length: 27 }, (_, i) => (
                    <i key={i} style={{ animationDelay: `-${i * 0.185}s` }} />
                  ))}
                </span>
              )}
              {caption}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
