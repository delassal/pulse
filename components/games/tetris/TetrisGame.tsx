"use client";

import { useRef, type PointerEvent } from "react";
import { drawBoard, drawPieces } from "@/components/games/tetris/draw";
import { Game } from "@/components/games/tetris/engine";
import styles from "@/components/games/tetris/TetrisGame.module.css";
import { GameBoard, GameKeys, GamePage, GameStats } from "@/components/games/GameUi";
import { useGame } from "@/components/games/useGame";

type Action = "left" | "right" | "soft" | "rotate" | "rotateBack" | "drop" | "hold";
type Actions = Record<Action, { down: () => void; up?: () => void }>;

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

const KEY_HELP: Array<[string, string]> = [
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

export function TetrisGame() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const nextRef = useRef<HTMLCanvasElement>(null);
  const holdRef = useRef<HTMLCanvasElement>(null);
  const actionsRef = useRef<Actions | null>(null);

  const { status, resume, togglePause } = useGame("tetris", { level: 1, lines: 0 }, () => {
    const board = boardRef.current;
    const next = nextRef.current;
    const hold = holdRef.current;
    if (!board || !next || !hold) return null;

    const game = new Game();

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

    const actions: Actions = {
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

    actionsRef.current = actions;

    return {
      game,
      frame: (dt) => {
        if (game.state === "playing") repeatDirection(dt);
        game.update(dt);
        drawBoard(board, game);
        drawPieces(next, game.queue.slice(0, 3));
        drawPieces(hold, [game.held], !game.canHold);
      },
      figures: () => ({ level: game.level, lines: game.lines }),
      onKeyDown: (key, event) => {
        const action = KEYS[key];
        if (!action || game.state !== "playing") return false;
        if (!event.repeat) actions[action].down();
        return true;
      },
      onKeyUp: (key) => {
        const action = KEYS[key];
        if (action) actions[action].up?.();
      },
      onStop: () => {
        directions = [];
        game.softDrop = false;
      },
    };
  });

  const pressTouch = (event: PointerEvent<HTMLButtonElement>, action: Action) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (status.state === "playing") actionsRef.current?.[action].down();
  };

  return (
    <GamePage
      title="Tetris"
      action={{ label: "Pause", disabled: status.state !== "playing", onClick: togglePause }}
    >
      <div className={styles.game}>
        <section className={styles.hold}>
          <h2 className={styles.label}>Hold</h2>
          <canvas ref={holdRef} className={styles.pieces} />
        </section>

        <GameStats
          items={[
            ["Score", status.score],
            ["Best", status.best],
            ["Level", status.level],
            ["Lines", status.lines],
          ]}
        />

        <GameBoard
          canvasRef={boardRef}
          title="Tetris"
          state={status.state}
          score={status.score}
          isNewBest={status.isNewBest}
          onResume={resume}
        />

        <section className={styles.next}>
          <h2 className={styles.label}>Next</h2>
          <canvas ref={nextRef} className={styles.pieces} />
        </section>

        <GameKeys items={KEY_HELP} />

        <div className={styles.touch}>
          {TOUCH_BUTTONS.map(({ action, label, path }) => (
            <button
              key={action}
              type="button"
              aria-label={label}
              data-primary={action === "rotate" || undefined}
              onPointerDown={(event) => pressTouch(event, action)}
              onPointerUp={() => actionsRef.current?.[action].up?.()}
              onPointerCancel={() => actionsRef.current?.[action].up?.()}
              onContextMenu={(event) => event.preventDefault()}
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={path} />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </GamePage>
  );
}
