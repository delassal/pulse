import Link from "next/link";
import type { ReactNode, RefObject } from "react";
import styles from "@/components/games/GameUi.module.css";
import type { GameState } from "@/components/games/types";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export const formatScore = (value: number) => value.toLocaleString("de-DE");

/** Page frame with the way back, title and pause button above the game. */
export function GamePage({
  title,
  state,
  onPause,
  children,
}: {
  title: string;
  state: GameState;
  onPause: () => void;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className="flex items-baseline gap-4">
          <Link href="/dashboard" className="theme-subtle text-sm hover:underline">
            ← Pulse
          </Link>
          <h1 className="text-lg font-semibold sm:text-2xl">{title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={state !== "playing"}
            onClick={(event) => {
              event.currentTarget.blur(); // otherwise the space bar would trigger the button
              onPause();
            }}
            className="theme-toggle theme-text rounded-full px-4 py-2 text-xs font-semibold tracking-wide enabled:cursor-pointer disabled:opacity-45"
          >
            Pause
          </button>
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

/** Board canvas; while no round is running, a message with the button to go on covers it. */
export function GameBoard({
  canvasRef,
  title,
  state,
  score,
  isNewBest,
  onResume,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  title: string;
  state: GameState;
  score: number;
  isNewBest: boolean;
  onResume: () => void;
}) {
  const overlay = {
    playing: null,
    ready: { title, button: "Play" },
    paused: { title: "Paused", button: "Resume" },
    over: { title: "Game over", button: "Play again" },
  }[state];

  return (
    <div className={styles.field}>
      <canvas ref={canvasRef} role="img" aria-label={`${title} board`} />
      {overlay ? (
        <div className={styles.overlay}>
          <p className={styles.overlayTitle}>{overlay.title}</p>
          {state === "over" ? (
            <p>
              {formatScore(score)} points{isNewBest ? " – new best!" : ""}
            </p>
          ) : null}
          <button type="button" onClick={onResume}>
            {overlay.button}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function GameStats({ items }: { items: Array<[label: string, value: number]> }) {
  return (
    <dl className={styles.stats}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className={styles.label}>{label}</dt>
          <dd>{formatScore(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function GameKeys({ items }: { items: Array<[keys: string, effect: string]> }) {
  return (
    <dl className={styles.keys}>
      {items.map(([keys, effect]) => (
        <div key={keys}>
          <dt>{keys}</dt>
          <dd className="theme-muted">{effect}</dd>
        </div>
      ))}
    </dl>
  );
}
