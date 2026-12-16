"use client";

import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { COVER_HEIGHT, COVER_WIDTH } from "@/components/games/cover-size";
import styles from "@/components/games/CoverScene.module.css";

/** One depth of the scene; the larger `depth`, the closer it is and the further it shifts. */
export function Layer({
  depth,
  className = "",
  children,
}: {
  depth: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <g className={`${styles.layer} ${className}`} style={{ "--depth": `${depth}px` } as CSSProperties}>
      {children}
    </g>
  );
}

/**
 * Cover picture of a game, still at rest. Its layers shift with the pointer through
 * `--look-x` and `--look-y` (-1 to 1). Covers animate more while the surrounding link is
 * hovered or focused; without a pointer, scrolling shifts the layers and sets `data-active`.
 */
export function CoverScene({ background, children }: { background: string; children: ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);

  const look = (x: number, y: number) => {
    frameRef.current?.style.setProperty("--look-x", x.toFixed(3));
    frameRef.current?.style.setProperty("--look-y", y.toFixed(3));
  };

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !window.matchMedia("(hover: none)").matches) return;

    const onScroll = () => {
      const { top, height } = frame.getBoundingClientRect();
      const offset = (top + height / 2) / window.innerHeight; // 0 at the top of the screen, 1 at the bottom
      if (offset < -0.2 || offset > 1.2) return;
      const y = Math.min(Math.max(offset * 2 - 1, -1), 1);
      look(y * 0.7, y);
      frame.toggleAttribute("data-active", offset < 0.75);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    look(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ((event.clientY - rect.top) / rect.height) * 2 - 1,
    );
  };
  const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") look(0, 0);
  };

  return (
    <div className={styles.stage} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      <div ref={frameRef} className={styles.frame} style={{ background }}>
        <svg viewBox={`0 0 ${COVER_WIDTH} ${COVER_HEIGHT}`} aria-hidden>
          {children}
        </svg>
        <div className={styles.light} />
      </div>
    </div>
  );
}
