"use client";

import {
  useEffect,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { useScene } from "./use-scene";
import { playSound } from "@/lib/sound";
import { toggleNight, useNight } from "./preferences";
import { Rider } from "./rider";

function SunMoon() {
  const night = useNight();
  const label = night ? "Bring back the sun" : "Bring out the moon";
  return (
    <button
      className="celestial"
      type="button"
      onClick={toggleNight}
      aria-label={label}
      title={label}
    >
      <span className="pixels disc" />
    </button>
  );
}

function Glints() {
  return (
    <div className="glints" aria-hidden="true">
      {Array.from({ length: 30 }, (_, i) => (
        <i
          key={i}
          style={{
            left: 23 + ((i * 17.4) % 37) + "%",
            top: 49 + ((i * 4.6) % 23) + "%",
            animationDelay: -i * 0.72 + "s",
          }}
        />
      ))}
    </div>
  );
}

function Wildflowers() {
  const [burst, setBurst] = useState<{ id: number; x: number; y: number }>();
  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setBurst(undefined), 1500);
    return () => clearTimeout(timer);
  }, [burst]);
  function scatter(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? (event.clientX - rect.x) / rect.width : 0.28;
    const y = event.detail ? (event.clientY - rect.y) / rect.height : 0.55;
    setBurst({ id: Date.now(), x, y });
    playSound("bloom");
  }
  return (
    <>
      <div className="fireflies" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={{
              left: 9 + ((i * 19) % 83) + "%",
              bottom: 5 + ((i * 3.1) % 11) + "%",
              animationDelay: -i * 1.27 + "s",
            }}
          />
        ))}
      </div>
      <button
        type="button"
        title="Scatter petals"
        aria-label="Scatter flower petals"
        className="wildflowers"
        onClick={scatter}
      >
        {burst && (
          <span
            className="petals"
            key={burst.id}
            style={{ left: burst.x * 100 + "%", top: burst.y * 100 + "%" }}
          >
            {Array.from({ length: 19 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    "--drift": ((i * 29) % 117) - 52 + "px",
                    "--rise": -(30 + ((i * 17) % 59)) + "px",
                    animationDelay: i * 13 + "ms",
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
      </button>
    </>
  );
}

function Lighthouse({ initial }: { initial: boolean }) {
  const [lit, setLit] = useState(initial);
  const label = lit ? "Turn off the lighthouse" : "Light the beacon";
  return (
    <button
      type="button"
      className="beacon"
      title={label}
      aria-label={label}
      data-lit={lit}
      onClick={() => {
        playSound("beacon");
        setLit(!lit);
      }}
    >
      <span className="beam" />
      <span className="lens" />
    </button>
  );
}

function Sailboat() {
  const [sailing, setSailing] = useState(false);
  const label = sailing ? "Sail back" : "Sail across the bay";
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="sailboat"
      data-sailing={sailing}
      onClick={() => {
        playSound("sail");
        setSailing(!sailing);
      }}
    >
      <span className="pixels sail" />
    </button>
  );
}

export function Coast({
  riding,
  onRide,
}: {
  riding: boolean;
  onRide: () => void;
}) {
  const { ref, visible } = useScene("coast");
  const night = useNight();
  const [arrived, setArrived] = useState(false);
  const label = "Ride to the horse portfolio";
  return (
    <div className="coast-window">
      <div
        ref={ref}
        className="scene coast"
        role="group"
        aria-label="A rider by the sea"
        data-visible={visible}
      >
        <span className="pixels panorama" />
        <SunMoon />
        <Glints />
        <Lighthouse initial={night} key={night ? "dusk" : "dawn"} />
        <Sailboat />
        <button
          className="courier"
          aria-describedby="ride-audio"
          aria-label={label}
          title={label}
          type="button"
          onClick={onRide}
          data-riding={riding}
          data-arrived={arrived}
          onAnimationEnd={(e) => {
            if (e.animationName === "arrive-coast") setArrived(true);
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setArrived(true);
          }}
        >
          <span className="shadow" />
          <Rider moving={visible && (!arrived || riding)} />
        </button>
        <span className="pixels bluff" />
        <Wildflowers />
      </div>
    </div>
  );
}
