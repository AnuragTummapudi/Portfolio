import { useEffect, useRef, useState } from "react";
import { setSceneVisible, type Scene } from "@/lib/sound";

export function useScene(name: Scene) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        const active = entry.intersectionRatio >= 0.14;
        setSceneVisible(name, active);
        setVisible(active);
      },
      { threshold: 0.14 },
    );
    observer.observe(ref.current!);
    return () => {
      setSceneVisible(name, false);
      observer.disconnect();
    };
  }, [name]);
  return { ref, visible };
}
