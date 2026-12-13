"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, ChevronDown, Layers } from "lucide-react";

// Hover-preview interaction inspired by the Hover Preview component on 21st.dev:
// https://21st.dev/@minhxthanh/components/hover-preview
export function OtherProjects() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [open]);

  return (
    <aside className="other-projects" aria-label="Other projects">
      <div
        className="relative"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setOpen(false);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            event.stopPropagation();
          }
        }}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls="other-project-preview"
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) setOpen(true);
          }}
          onClick={() => setOpen((current) => !current)}
          className="flex w-full items-center gap-2 rounded-lg border border-edge bg-surface px-3.5 py-3 text-left text-[12px] text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Layers className="size-3.5" aria-hidden="true" />
          <span className="flex-1">Other projects</span>
          <ChevronDown className={`size-3.5 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>

        <div
          id="other-project-preview"
          className="other-project-preview pt-3"
          hidden={!open}
        >
          <a
            href="https://commoncredit.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="group block overflow-hidden rounded-xl border border-edge bg-surface shadow-xl shadow-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="overflow-hidden border-b border-edge bg-[#070b0a]">
              <Image
                src="/projects/commoncredit.webp"
                alt="CommonCredit website: Agents earn. Credit begins here."
                width={1440}
                height={900}
                sizes="(min-width: 1280px) 240px, (min-width: 640px) 320px, 90vw"
                className="aspect-[16/10] w-full object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            </div>
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-foreground">CommonCredit</h3>
                <ArrowUpRight className="size-4 text-muted" aria-hidden="true" />
              </div>
              <p className="text-[11px] leading-5 text-muted">
                A credit union for AI agents. Pool revenue, access liquidity, and build verifiable credit on Hedera.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {["Hedera", "ENS", "x402"].map((tag) => (
                  <span key={tag} className="rounded border border-edge px-1.5 py-0.5 text-[10px] text-muted">{tag}</span>
                ))}
              </div>
              <p className="flex items-center gap-1.5 pt-1 text-[10px] text-muted">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Visit website
              </p>
            </div>
          </a>
        </div>
      </div>
    </aside>
  );
}
