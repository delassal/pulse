"use client";

import { useRef, type PointerEvent } from "react";
import { drawBreakout } from "@/components/games/breakout/draw";
import { BreakoutEngine, HEIGHT, WIDTH } from "@/components/games/breakout/engine";
import { GameBoard, GameKeys, GameLayout, GamePage, GameStats } from "@/components/games/GameUi";
import { isOnControl, useGame } from "@/components/games/useGame";

const TOUCH_GAIN = 1.25; // the paddle moves a little further than the finger

const DIRECTIONS: Record<string, -1 | 1> = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };

const KEY_HELP: Array<[string, string]> = [
  ["Mouse", "move"],
  ["← →", "move"],
  ["Click", "launch"],
  ["Space", "launch"],
  ["P", "pause"],
];

export function BreakoutGame() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<BreakoutEngine | null>(null);
  const touchXRef = useRef<number | null>(null);

  const { status, resume, togglePause } = useGame("breakout", { level: 1, lives: 3 }, () => {
    const board = boardRef.current;
    if (!board) return null;

    const game = new BreakoutEngine();
    gameRef.current = game;

    const look = {
      font: getComputedStyle(board).fontFamily,
      launchHint: window.matchMedia("(pointer: coarse)").matches
        ? "Drag to aim, let go to launch"
        : "Click or press space to launch",
    };

    return {
      game,
      frame: (dt) => {
        game.update(dt);
        drawBreakout(board, game, look);
      },
      figures: () => ({ level: game.level, lives: game.lives }),
      onKeyDown: (key, event) => {
        if (game.state !== "playing") return false;
        if (key in DIRECTIONS) {
          game.paddleDirection = DIRECTIONS[key];
          return true;
        }
        if ((key !== " " || isOnControl(event)) && key !== "ArrowUp" && key !== "w") return false;
        if (!event.repeat) game.launch();
        return true;
      },
      onKeyUp: (key) => {
        // Only the key that moves the paddle right now stops it.
        if (DIRECTIONS[key] === game.paddleDirection) game.paddleDirection = 0;
      },
      onStop: () => {
        game.paddleDirection = 0;
      },
    };
  });

  const movePaddle = (event: PointerEvent) => {
    const game = gameRef.current;
    const board = boardRef.current;
    if (!game || !board) return;
    const rect = board.getBoundingClientRect();

    if (event.pointerType === "mouse") {
      game.movePaddleTo(((event.clientX - rect.left) / rect.width) * WIDTH);
    } else if (touchXRef.current !== null) {
      // Relative, so that the finger can stay below the board.
      const dx = ((event.clientX - touchXRef.current) / rect.width) * WIDTH;
      game.movePaddleTo(game.paddleX + dx * TOUCH_GAIN);
      touchXRef.current = event.clientX;
    }
  };

  return (
    <GamePage
      title="Breakout"
      action={{ label: "Pause", disabled: status.state !== "playing", onClick: togglePause }}
    >
      <GameLayout
        ratio={WIDTH / HEIGHT}
        maxHeight={760}
        hint="Drag anywhere to move the paddle"
        onPointerDown={(event) => {
          touchXRef.current = event.clientX;
        }}
        onPointerMove={movePaddle}
        onPointerUp={() => {
          touchXRef.current = null;
          gameRef.current?.launch();
        }}
        onPointerCancel={() => {
          touchXRef.current = null;
        }}
      >
        <GameStats
          items={[
            ["Score", status.score],
            ["Best", status.best],
            ["Level", status.level],
            ["Lives", status.lives],
          ]}
        />
        <GameBoard
          canvasRef={boardRef}
          title="Breakout"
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
