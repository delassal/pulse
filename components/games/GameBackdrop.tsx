import type { ReactNode } from "react";
import styles from "@/components/games/GameBackdrop.module.css";
import type { GameId } from "@/components/games/types";

/** Size of the backdrop's SVG; it is scaled to cover the window and cropped at the edges. */
export const BACKDROP_WIDTH = 1600;
export const BACKDROP_HEIGHT = 1000;

/** Same numbers on every render, so the picture doesn't change from one visit to the next. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picture in the style of the game behind its page, fixed to the window. It fades out towards
 * the middle, where the board is, so it never competes with the game. Use it next to the
 * page's <main>, which must sit above it (`relative z-[1]`).
 */
export function GameBackdrop({ game, children }: { game: GameId; children: ReactNode }) {
  return (
    <div className={styles.backdrop} data-game={game} aria-hidden>
      <svg
        className={styles.art}
        viewBox={`0 0 ${BACKDROP_WIDTH} ${BACKDROP_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
      >
        {children}
      </svg>
    </div>
  );
}
