"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { readBestScore, saveBestScore } from "@/components/games/tetris/best-score";
import { drawBoard, drawPieces } from "@/components/games/tetris/draw";
import { Game, type GameState } from "@/components/games/tetris/engine";
import styles from "@/components/games/tetris/TetrisGame.module.css";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

type Action = "left" | "right" | "soft" | "rotate" | "rotateBack" | "drop" | "hold";

interface Controls {
  press: (action: Action) => void;
  release: (action: Action) => void;
  resume: () => void;
  togglePause: () => void;
}

interface Status {
  state: GameState;
  score: number;
  best: number;
  level: number;
  lines: number;
  isNewBest: boolean;
}

const REPEAT_DELAY = 160; // ms until a held left/right repeats
const REPEAT_RATE = 40;

// Y and Z both rotate back, so it fits German and English keyboards.
const KEYS: Record<string, Action> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "soft",
  ArrowUp: "rotate",
  x: "rotate",
  y: "rotateBack",
  z: "rotateBack",
  " ": "drop",
  c: "hold",
  Shift: "hold",
};

const KEY_HELP = [
  ["← →", "move"],
  ["↑ / X", "rotate"],
  ["Y / Z", "rotate back"],
  ["↓", "faster"],
  ["Space", "drop"],
  ["C", "hold"],
  ["P", "pause"],
];

const TOUCH_BUTTONS: Array<{ action: Action; label: string; path: string }> = [
  { action: "left", label: "Move left", path: "M15 5l-7 7 7 7" },
  { action: "right", label: "Move right", path: "M9 5l7 7-7 7" },
  { action: "soft", label: "Fall faster", path: "M5 9l7 7 7-7" },
  { action: "drop", label: "Drop", path: "M12 3v12M6 10l6 6 6-6M5 20h14" },
  { action: "hold", label: "Hold", path: "M4 9h14l-4-4M20 15H6l4 4" },
  { action: "rotate", label: "Rotate", path: "M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5" },
];

const format = (value: number) => value.toLocaleString("de-DE");
const keyName = (event: KeyboardEvent) =>
  event.key.length === 1 ? event.key.toLowerCase() : event.key;

function getOverlay(status: Status) {
  switch (status.state) {
    case "ready":
      return { title: "Tetris", text: "", button: "Play" };
    case "paused":
      return { title: "Paused", text: "", button: "Resume" };
    case "over":
      return {
        title: "Game over",
        text: `${format(status.score)} points${status.isNewBest ? " – new best!" : ""}`,
        button: "Play again",
      };
    default:
      return null;
  }
}

export function TetrisGame() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const nextRef = useRef<HTMLCanvasElement>(null);
  const holdRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [status, setStatus] = useState<Status>({
    state: "ready",
    score: 0,
    best: 0,
    level: 1,
    lines: 0,
    isNewBest: false,
  });

  useEffect(() => {
    const board = boardRef.current;
    const next = nextRef.current;
    const hold = holdRef.current;
    if (!board || !next || !hold) return;

    const game = new Game();
    let previousBest = readBestScore();

    // The direction pressed last is at the end and wins.
    let directions: number[] = [];
    let repeatTimer = 0;

    const pressDirection = (dx: number) => {
      directions = [...directions.filter((d) => d !== dx), dx];
      repeatTimer = REPEAT_DELAY;
      game.move(dx);
    };
    const releaseDirection = (dx: number) => {
      directions = directions.filter((d) => d !== dx);
      repeatTimer = REPEAT_DELAY;
    };
    const repeatDirection = (dt: number) => {
      if (!directions.length) return;
      repeatTimer -= dt;
      while (repeatTimer <= 0) {
        repeatTimer += REPEAT_RATE;
        game.move(directions[directions.length - 1]);
      }
    };

    const actions: Record<Action, { down: () => void; up?: () => void }> = {
      left: { down: () => pressDirection(-1), up: () => releaseDirection(-1) },
      right: { down: () => pressDirection(1), up: () => releaseDirection(1) },
      soft: {
        down: () => {
          game.softDrop = true;
        },
        up: () => {
          game.softDrop = false;
        },
      },
      rotate: { down: () => game.rotate(1) },
      rotateBack: { down: () => game.rotate(-1) },
      drop: { down: () => game.hardDrop() },
      hold: { down: () => game.hold() },
    };

    const controls: Controls = {
      press: (action) => {
        if (game.state === "playing") actions[action].down();
      },
      release: (action) => actions[action].up?.(),
      resume: () => {
        if (game.state === "paused") {
          game.togglePause();
        } else if (game.state !== "playing") {
          previousBest = readBestScore();
          game.start();
        }
      },
      togglePause: () => game.togglePause(),
    };
    controlsRef.current = controls;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = keyName(event);

      if (key === "p" || key === "Escape") {
        if (!event.repeat) controls.togglePause();
        return;
      }
      if (key === "Enter" && game.state !== "playing") {
        // A focused link or button handles Enter itself.
        if (event.target instanceof Element && event.target.closest("a, button")) return;
        event.preventDefault();
        if (!event.repeat) controls.resume();
        return;
      }
      const action = KEYS[key];
      if (!action || game.state !== "playing") return;
      event.preventDefault();
      if (!event.repeat) controls.press(action);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const action = KEYS[keyName(event)];
      if (action) controls.release(action);
    };
    const pauseIfPlaying = () => {
      if (game.state === "playing") game.togglePause();
    };
    const onVisibilityChange = () => {
      if (document.hidden) pauseIfPlaying();
    };
    const keepScore = () => saveBestScore(game.score);

    let shownState: GameState | null = null;
    let frameId = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      if (game.state === "playing") repeatDirection(dt);
      game.update(dt);

      if (game.state !== shownState) {
        shownState = game.state;
        if (shownState !== "playing") {
          directions = [];
          game.softDrop = false;
          keepScore();
        }
      }

      drawBoard(board, game);
      drawPieces(next, game.queue.slice(0, 3));
      drawPieces(hold, [game.held], !game.canHold);

      const current: Status = {
        state: game.state,
        score: game.score,
        best: Math.max(previousBest, game.score),
        level: game.level,
        lines: game.lines,
        isNewBest: game.score > previousBest,
      };
      setStatus((shown) =>
        (Object.keys(current) as Array<keyof Status>).every((key) => shown[key] === current[key])
          ? shown
          : current,
      );
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", pauseIfPlaying);
    window.addEventListener("pagehide", keepScore);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      keepScore();
      controlsRef.current = null;
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", pauseIfPlaying);
      window.removeEventListener("pagehide", keepScore);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const overlay = getOverlay(status);

  const pressTouch = (event: PointerEvent<HTMLButtonElement>, action: Action) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    controlsRef.current?.press(action);
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className="flex items-baseline gap-4">
          <Link href="/dashboard" className="theme-subtle text-sm hover:underline">
            ← Pulse
          </Link>
          <h1 className="text-lg font-semibold sm:text-2xl">Tetris</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={status.state !== "playing"}
            onClick={(event) => {
              event.currentTarget.blur(); // otherwise the space bar would trigger the button
              controlsRef.current?.togglePause();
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

      <div className={styles.game}>
        <section className={styles.hold}>
          <h2 className={styles.label}>Hold</h2>
          <canvas ref={holdRef} className={styles.pieces} />
        </section>

        <dl className={styles.stats}>
          {[
            ["Score", format(status.score)],
            ["Best", format(status.best)],
            ["Level", status.level],
            ["Lines", status.lines],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className={styles.label}>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.field}>
          <canvas ref={boardRef} role="img" aria-label="Tetris board" />
          {overlay ? (
            <div className={styles.overlay}>
              <p className={styles.overlayTitle}>{overlay.title}</p>
              {overlay.text ? <p>{overlay.text}</p> : null}
              <button type="button" onClick={() => controlsRef.current?.resume()}>
                {overlay.button}
              </button>
            </div>
          ) : null}
        </div>

        <section className={styles.next}>
          <h2 className={styles.label}>Next</h2>
          <canvas ref={nextRef} className={styles.pieces} />
        </section>

        <dl className={styles.keys}>
          {KEY_HELP.map(([keys, effect]) => (
            <div key={keys}>
              <dt>{keys}</dt>
              <dd className="theme-muted">{effect}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.touch}>
          {TOUCH_BUTTONS.map(({ action, label, path }) => (
            <button
              key={action}
              type="button"
              aria-label={label}
              data-primary={action === "rotate" || undefined}
              onPointerDown={(event) => pressTouch(event, action)}
              onPointerUp={() => controlsRef.current?.release(action)}
              onPointerCancel={() => controlsRef.current?.release(action)}
              onContextMenu={(event) => event.preventDefault()}
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={path} />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
