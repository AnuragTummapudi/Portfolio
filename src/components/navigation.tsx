"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  House,
  BriefcaseBusiness,
  FolderOpen,
  Images,
  Feather,
  Mail,
  Moon,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";

import { toggleNight, useNight } from "./preferences";
import { enableSound } from "@/lib/sound";

const sections = [
  ["home", "Home", House],
  ["experience", "Experience", BriefcaseBusiness],
  ["projects", "Projects", FolderOpen],
  ["hackathons", "Hackathons", Images],
  ["writing", "Writing", Feather],
  ["contact", "Contact", Mail],
] as const;

export function Navigation() {
  const path = usePathname();
  const night = useNight();
  const [sound, setSound] = useState(false);
  const themeLabel = night ? "Light mode" : "Dark mode";
  useEffect(() => {
    let muted = false;
    try {
      muted = localStorage.getItem("at:ride-muted") === "true";
    } catch { /* Use the default when storage is unavailable. */ }
    function firstClick(event: MouseEvent) {
      if (!event.isTrusted) return;
      window.removeEventListener("click", firstClick, true);
      if (event.target instanceof Element && event.target.closest(".sound-toggle"))
        return;
      // Capture runs before the illustration or button plays its own cue.
      setSound(enableSound(true, false));
    }
    if (!muted) window.addEventListener("click", firstClick, true);
    return () => {
      window.removeEventListener("click", firstClick, true);
      enableSound(false);
    };
  }, []);
  const [active, setActive] = useState<string>("home");
  useEffect(() => {
    function track() {
      let current = path.startsWith("/blog")
        ? "writing"
        : path === "/projects"
          ? "projects"
          : "home";
      for (const [id] of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= innerHeight * 0.33)
          current = id;
      }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2)
        current = "contact";
      setActive(current);
    }
    track();
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("resize", track);
    return () => {
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", track);
    };
  }, [path]);
  return (
    <nav className="dock" aria-label="Main">
      {sections.map(([id, label, Icon]) => (
        <a
          key={id}
          href={id === "contact" ? "#contact" : `/#${id}`}
          aria-label={label}
          aria-current={active === id ? "location" : undefined}
        >
          <Icon size={19} strokeWidth={1.65} />
          <span>{label}</span>
        </a>
      ))}
      <button
        type="button"
        className="theme-toggle"
        aria-label={`Switch to ${themeLabel.toLowerCase()}`}
        onClick={toggleNight}
      >
        <Moon size={19} strokeWidth={1.7} className="moon-icon" />
        <Sun size={20} strokeWidth={1.7} className="sun-icon" />
        <span>{themeLabel}</span>
      </button>
      <button
        type="button"
        className="sound-toggle"
        aria-label="Sound effects"
        aria-pressed={sound}
        onClick={() => {
          try {
            // Carry an explicit mute into the ride and future visits.
            localStorage.setItem("at:ambience", sound ? "off" : "on");
            localStorage.setItem("at:ride-muted", String(sound));
          } catch { /* The toggle works without storage. */ }
          setSound(enableSound(!sound));
        }}
      >
        {sound ? (
          <Volume2 size={19} strokeWidth={1.7} />
        ) : (
          <VolumeX size={19} strokeWidth={1.7} />
        )}
        <span>{sound ? "Mute" : "Sound on"}</span>
      </button>
    </nav>
  );
}
