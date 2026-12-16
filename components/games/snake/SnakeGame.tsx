"use client";

import { useRef } from "react";
import { GameBoard, GameKeys, GameLayout, GamePage, GameStats } from "@/components/games/GameUi";
import { drawSnakeGame } from "@/components/games/snake/draw";
import { SnakeGame as Engine, START_LENGTH } from "@/components/games/snake/engine";
import { isOnControl, useGame } from "@/components/games/useGame";
import { DIRECTION_KEYS, useSwipe } from "@/components/games/useSwipe";

const KEY_HELP: Array<[string, string]> = [
  ["← ↑ ↓ →", "steer"],
  ["W A S D", "steer"],
  ["Space", "pause"],
];

export function SnakeGame() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const turnRef = useRef<((x: number, y: number) => void) | null>(null);

  const { status, resume, togglePause } = useGame(
    "snake",
    { score: START_LENGTH, length: START_LENGTH },
    () => {
      const board = boardRef.current;
      if (!board) return null;

      const game = new Engine();
      const turn = (x: number, y: number) => {
        if (game.state === "ready") game.start();
        game.turn(x, y);
      };
      turnRef.current = turn;

      return {
        game,
        frame: (dt, now) => {
          game.update(dt);
          drawSnakeGame(board, game, now);
        },
        figures: () => ({ length: game.snake.length }),
        onKeyDown: (key, event) => {
          const direction = DIRECTION_KEYS[key];
          if (direction) {
            if (!event.repeat) turn(...direction);
            return true;
          }
          if (key !== " " || isOnControl(event)) return false;
          if (!event.repeat) game.togglePause();
          return true;
        },
      };
    },
  );
  const swipe = useSwipe((x, y) => turnRef.current?.(x, y), true);

  return (
    <GamePage
      title="Snake"
      action={{ label: "Pause", disabled: status.state !== "playing", onClick: togglePause }}
    >
      <GameLayout maxHeight={620} hint="Swipe anywhere to steer" {...swipe}>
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
          onResume={resume}
        />
        <GameKeys items={KEY_HELP} />
      </GameLayout>
    </GamePage>
  );
}
