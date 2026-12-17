"use client";

import Image from "next/image";
import { useEffect, useRef, type MouseEvent } from "react";
import { playSound } from "@/lib/sound";
import { toggleNight, useNight } from "./preferences";
import { useScene } from "./use-scene";
import { createSpring, type Action } from "./spring/animation";
import "./forest-spring.css";

const targets = [
  ["leaves", "Shake leaves from the trees"],
  ["falls", "Send a rush of water over the falls"],
  ["light", "Bring out the moonlight"],
  ["pool", "Make a splash in the spring"],
  ["fox", "Greet the fox"],
  ["butterfly", "Send the butterfly flying"],
  ["flowers", "Scatter flower petals"],
] as const;

export function ForestSpring() {
  const { ref, visible } = useScene("spring");
  const canvas = useRef<HTMLCanvasElement>(null);
  const spring = useRef<ReturnType<typeof createSpring> | null>(null);
  const night = useNight();

  useEffect(() => {
    if (!visible || !canvas.current) return;
    const scene = createSpring(canvas.current);
    spring.current = scene;
    return () => {
      scene.dispose();
      spring.current = null;
    };
  }, [visible]);

  function activate(
    action: Action | "light",
    event: MouseEvent<HTMLButtonElement>,
  ) {
    if (action === "light") return toggleNight();
    const position = event.detail
      ? { x: event.clientX, y: event.clientY }
      : undefined;
    const activated = spring.current?.activate(action, position);
    if (activated) playSound(activated);
  }

  return (
    <div className="vista">
      <div
        ref={ref}
        className="scene spring"
        role="group"
        aria-label="A fox and a butterfly by a forest waterfall"
        data-visible={visible}
        onPointerMove={(event) => {
          if (event.pointerType === "mouse")
            spring.current?.trail(event.clientX, event.clientY);
        }}
      >
        {["day", "night"].map((light) => (
          <picture
            key={light}
            className={light === "night" ? "moonlight" : undefined}
          >
            <source
              media="(max-width: 530px), (max-resolution: 1.5dppx)"
              srcSet={`/scenes/spring-${light}-small.webp`}
            />
            <Image
              src={`/scenes/spring-${light}.webp`}
              width={2172}
              height={724}
              alt=""
              unoptimized
              loading="eager"
            />
          </picture>
        ))}
        <canvas aria-hidden="true" ref={canvas} />
        {targets.map(([action, name]) => {
          const label =
            action === "light" && night ? "Bring back the sunlight" : name;
          return (
            <button
              key={action}
              type="button"
              className={`spring-${action}`}
              title={label}
              aria-label={label}
              onClick={(event) => activate(action, event)}
            />
          );
        })}
      </div>
    </div>
  );
}
