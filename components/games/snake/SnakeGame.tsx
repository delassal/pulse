"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { readBestScore, saveBestScore } from "@/components/games/best-score";
import { GameBoard, GameKeys, GamePage, GameStats } from "@/components/games/GameUi";
import { drawSnakeGame } from "@/components/games/snake/draw";
import { SnakeGame as Engine, START_LENGTH } from "@/components/games/snake/engine";
import styles from "@/components/games/snake/SnakeGame.module.css";
import type { GameState } from "@/components/games/types";

interface Controls {
  turn: (x: number, y: number) => void;
  resume: () => void;
  togglePause: () => void;
}

interface Status {
  state: GameState;
  score: number;
  best: number;
  length: number;
  isNewBest: boolean;
}

const SWIPE_DISTANCE = 22; // px

const TURNS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  w: [0, -1],
  s: [0, 1],
};

const KEY_HELP: Array<[string, string]> = [
  ["← ↑ ↓ →", "steer"],
  ["W A S D", "steer"],
  ["Space", "pause"],
];

export function SnakeGame() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const [status, setStatus] = useState<Status>({
    state: "ready",
    score: START_LENGTH,
    best: 0,
    length: START_LENGTH,
    isNewBest: false,
  });

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const game = new Engine();
    let previousBest = readBestScore("snake");

    const controls: Controls = {
      turn: (x, y) => {
        if (game.state === "ready") controls.resume();
        game.turn(x, y);
      },
      resume: () => {
        if (game.state === "paused") {
          game.togglePause();
        } else if (game.state !== "playing") {
          previousBest = readBestScore("snake");
          game.start();
        }
      },
      togglePause: () => game.togglePause(),
    };
    controlsRef.current = controls;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

      const turn = TURNS[key];
      if (turn) {
        event.preventDefault();
        if (!event.repeat) controls.turn(...turn);
        return;
      }
      // A focused link or button handles Enter and the space bar itself.
      const onControl = event.target instanceof Element && event.target.closest("a, button");
      if (key === "p" || key === "Escape" || (key === " " && !onControl)) {
        event.preventDefault();
        if (!event.repeat) controls.togglePause();
      } else if (key === "Enter" && !onControl && game.state !== "playing") {
        event.preventDefault();
        if (!event.repeat) controls.resume();
      }
    };
    const pauseIfPlaying = () => {
      if (game.state === "playing") game.togglePause();
    };
    const onVisibilityChange = () => {
      if (document.hidden) pauseIfPlaying();
    };
    // The snake has a length, and so a score, before the first round starts.
    const keepScore = () => {
      if (game.state !== "ready") saveBestScore("snake", game.score);
    };

    let shownState: GameState | null = null;
    let frameId = 0;
    let last = performance.now();
    const frame = (now: number) => {
      game.update(Math.min(now - last, 100));
      last = now;

      if (game.state !== shownState) {
        shownState = game.state;
        if (shownState !== "playing") keepScore();
      }
      drawSnakeGame(board, game, now);

      const current: Status = {
        state: game.state,
        score: game.score,
        best: game.state === "ready" ? previousBest : Math.max(previousBest, game.score),
        length: game.snake.length,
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
    window.addEventListener("blur", pauseIfPlaying);
    window.addEventListener("pagehide", keepScore);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      keepScore();
      controlsRef.current = null;
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", pauseIfPlaying);
      window.removeEventListener("pagehide", keepScore);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const startSwipe = (event: PointerEvent) => {
    swipeRef.current = { x: event.clientX, y: event.clientY };
  };
  const moveSwipe = (event: PointerEvent) => {
    const start = swipeRef.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
    if (Math.abs(dx) > Math.abs(dy)) controlsRef.current?.turn(Math.sign(dx), 0);
    else controlsRef.current?.turn(0, Math.sign(dy));
    // Starts over from here, so one long drag can steer several turns.
    swipeRef.current = { x: event.clientX, y: event.clientY };
  };
  const endSwipe = () => {
    swipeRef.current = null;
  };

  return (
    <GamePage
      title="Snake"
      state={status.state}
      onPause={() => controlsRef.current?.togglePause()}
    >
      <div
        className={styles.game}
        onPointerDown={startSwipe}
        onPointerMove={moveSwipe}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
        onPointerLeave={endSwipe}
      >
        <GameStats
          items={[
            ["Score", status.score],
            ["Best", status.best],
            ["Length", status.length],
          ]}
        />
        <GameBoard
          canvasRef={boardRef}
          title="Snake"
          state={status.state}
          score={status.score}
          isNewBest={status.isNewBest}
          onResume={() => controlsRef.current?.resume()}
        />
        <GameKeys items={KEY_HELP} />
        <p className={styles.hint}>Swipe anywhere to steer</p>
      </div>
    </GamePage>
  );
}
