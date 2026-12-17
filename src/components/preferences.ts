"use client";

import { useSyncExternalStore } from "react";
import { playSound } from "@/lib/sound";

const eventName = "portfolio-theme";

function subscribe(refresh: () => void) {
  window.addEventListener(eventName, refresh);
  return () => window.removeEventListener(eventName, refresh);
}

const night = () => document.documentElement.dataset.theme === "dark";
export function useNight() {
  return useSyncExternalStore(subscribe, night, () => false);
}

export function toggleNight() {
  const theme = night() ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(eventName, theme);
  } catch {
    // The switch also works without storage.
  }
  window.dispatchEvent(new Event(eventName));
  playSound(theme === "dark" ? "night" : "day");
}
