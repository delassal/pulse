import Link from "next/link";
import type { CSSProperties, HTMLAttributes, ReactNode, RefObject } from "react";
import styles from "@/components/games/GameUi.module.css";
import type { GameState } from "@/components/games/types";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export const formatScore = (value: number) => value.toLocaleString("de-DE");

/** Page frame with the way back, the title and one button above the game, plus optional extra controls. */
export function GamePage({
  title,
  action,
  controls,
  children,
}: {
  title: string;
  action: { label: string; disabled: boolean; onClick: () => void };
  controls?: ReactNode;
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
          {controls}
          <button
            type="button"
            disabled={action.disabled}
            onClick={(event) => {
              event.currentTarget.blur(); // otherwise the space bar would trigger the button
              action.onClick();
            }}
            className="theme-toggle theme-text rounded-full px-4 py-2 text-xs font-semibold tracking-wide enabled:cursor-pointer disabled:opacity-45"
          >
            {action.label}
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
    won: { title: "You did it!", button: "Keep going" },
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

/**
 * Board between figures and key help. On phones the figures go on top, and the space below
 * the board belongs to the game too, so that it can be steered from there.
 */
export function GameLayout({
  ratio = 1,
  maxHeight,
  hint,
  className = "",
  children,
  ...handlers
}: {
  /** Width of the board divided by its height. */
  ratio?: number;
  /** Height limit of the board on large screens, in px. */
  maxHeight: number;
  /** How to play by touch. */
  hint: string;
  /** For a game with other board colours, see --board-* in the stylesheet. */
  className?: string;
  children: ReactNode;
} & Pick<
  HTMLAttributes<HTMLDivElement>,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onPointerLeave"
>) {
  return (
    <div
      className={`${styles.layout} ${className}`}
      style={{ "--board-ratio": ratio, "--board-max": `${maxHeight}px` } as CSSProperties}
      {...handlers}
    >
      {children}
      <p className={styles.hint}>{hint}</p>
    </div>
  );
}

export function GameStats({ items }: { items: Array<[label: string, value: number | string]> }) {
  return (
    <dl className={styles.stats} style={{ "--stats-count": items.length } as CSSProperties}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className={styles.label}>{label}</dt>
          <dd>{typeof value === "number" ? formatScore(value) : value}</dd>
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
