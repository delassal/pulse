"use client";

import { useEffect, useRef, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { drawBoard, drawPieces } from "@/components/games/tetris/draw";
import { Game } from "@/components/games/tetris/engine";
import { TetrisMusic } from "@/components/games/tetris/music";
import { crossSetting, musicSetting, type Setting } from "@/components/games/tetris/settings";
import type { GameState } from "@/components/games/types";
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
  ["M", "music on/off"],
  ["K", "cross on/off"],
];

const ICON_PROPS = {
  viewBox: "0 0 24 24",
  "aria-hidden": true,
  className: "h-4 w-4",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Header button for one of the player's on/off settings. */
function SettingButton({
  setting,
  name,
  shortcut,
  icon,
}: {
  setting: Setting;
  name: string;
  shortcut: string;
  icon: (on: boolean) => ReactNode;
}) {
  const on = useSyncExternalStore(setting.subscribe, setting.get, () => setting.initial);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? "Turn off" : "Turn on"} ${name.toLowerCase()}`}
      title={`${name} ${on ? "off" : "on"} (${shortcut})`}
      onClick={(event) => {
        event.currentTarget.blur(); // otherwise the space bar would trigger the button
        setting.toggle();
      }}
      className={`theme-toggle theme-text inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold tracking-wide ${on ? "" : "opacity-60"}`}
    >
      <svg {...ICON_PROPS}>{icon(on)}</svg>
      <span className="hidden sm:inline">
        {name} {on ? "on" : "off"}
      </span>
    </button>
  );
}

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
  const musicRef = useRef<TetrisMusic | null>(null);

  // Browsers only allow sound after a click or key press, so the audio starts with the first one.
  useEffect(() => {
    const music = new TetrisMusic();
    musicRef.current = music;
    const unlock = () => music.unlock();
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      music.dispose();
      musicRef.current = null;
    };
  }, []);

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
    let lastState: GameState = game.state;

    return {
      game,
      frame: (dt) => {
        if (game.state === "playing") repeatDirection(dt);
        game.setCross(crossSetting.get());
        game.update(dt);

        const music = musicRef.current;
        if (music) {
          // A new round starts the tune from the beginning; a pause only stops it.
          if (game.state === "playing" && lastState !== "playing" && lastState !== "paused") {
            music.restart();
          }
          music.setLevel(game.level);
          music.setPlaying(game.state === "playing" && musicSetting.get());
        }
        lastState = game.state;

        drawBoard(board, game);
        drawPieces(next, game.queue.slice(0, 3));
        drawPieces(hold, [game.held], !game.canHold);
      },
      figures: () => ({ level: game.level, lines: game.lines }),
      onKeyDown: (key, event) => {
        const setting = { m: musicSetting, k: crossSetting }[key];
        if (setting) {
          if (!event.repeat) setting.toggle();
          return true;
        }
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
      controls={
        <>
          <SettingButton
            setting={crossSetting}
            name="Cross"
            shortcut="K"
            icon={(on) => (
              <>
                <path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z" />
                {on ? null : <path d="M3 3l18 18" />}
              </>
            )}
          />
          <SettingButton
            setting={musicSetting}
            name="Music"
            shortcut="M"
            icon={(on) => (
              <>
                <path d="M4 9h4l5-4v14l-5-4H4z" />
                {on ? (
                  <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
                ) : (
                  <path d="M17 9l5 6M22 9l-5 6" />
                )}
              </>
            )}
          />
        </>
      }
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
