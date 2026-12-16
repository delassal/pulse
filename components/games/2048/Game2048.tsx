"use client";

import { useRef } from "react";
import { GameBoard, GameKeys, GameLayout, GamePage, GameStats } from "@/components/games/GameUi";
import { Ai2048 } from "@/components/games/2048/ai";
import { AiControls } from "@/components/games/2048/AiControls";
import { draw2048 } from "@/components/games/2048/draw";
import { Engine2048, GOAL } from "@/components/games/2048/engine";
import styles from "@/components/games/2048/Game2048.module.css";
import { readSavedGame, storeGame } from "@/components/games/2048/saved-game";
import { useGame } from "@/components/games/useGame";
import { DIRECTION_KEYS, useSwipe } from "@/components/games/useSwipe";

const KEY_HELP: Array<[string, string]> = [
  ["← ↑ ↓ →", "slide"],
  ["W A S D", "slide"],
];

const DEFAULT_DEPTH = 4;
/** Time between two moves of the AI in ms: two frames at 60 Hz, so about 30 moves a second. */
const AI_PACE = 30;
const CALM_AI_PACE = 400; // with reduced motion
const AI_SAVE_INTERVAL = 25; // moves

interface Controls {
  move: (x: number, y: number) => void;
  toggleAi: () => void;
  setDepth: (depth: number) => void;
}

export function Game2048() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);

  const { status, resume, restart } = useGame(
    "2048",
    { highest: 0, aiActive: 0, aiDepth: DEFAULT_DEPTH },
    () => {
      const board = boardRef.current;
      if (!board) return null;

      const game = new Engine2048();
      const saved = readSavedGame();
      if (saved) game.restore(saved);

      const font = getComputedStyle(board).fontFamily;
      const pace = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? CALM_AI_PACE
        : AI_PACE;
      let drawnTurn = game.turn;
      let changedAt = -Infinity;

      let ai: Ai2048 | null = null; // built when it is first needed
      let aiActive = false;
      let aiDepth = DEFAULT_DEPTH;

      const store = () => storeGame(game.state === "over" ? null : game.save());
      const stopAi = () => {
        if (!aiActive) return;
        aiActive = false;
        store();
      };
      const playAiMove = () => {
        ai ??= new Ai2048();
        const direction = ai.chooseMove(game.tiles, aiDepth);
        if (!direction || !game.move(...direction)) return stopAi();
        game.assisted = true;
      };

      const controls: Controls = {
        // An own move takes the game back from the AI.
        move: (x, y) => {
          stopAi();
          game.move(x, y);
        },
        toggleAi: () => {
          if (aiActive) stopAi();
          else aiActive = true;
        },
        setDepth: (depth) => {
          aiDepth = depth;
        },
      };
      controlsRef.current = controls;

      return {
        game,
        timed: false,
        isOwnScore: () => !game.assisted,
        frame: (_dt, now) => {
          if (aiActive && game.state === "playing" && now - changedAt >= pace) playAiMove();
          // It also stops at 2048; switched on again after that, it plays until the game is over.
          if (game.state === "won" || game.state === "over") stopAi();

          if (game.turn !== drawnTurn) {
            drawnTurn = game.turn;
            changedAt = now;
            if (!aiActive || game.turn % AI_SAVE_INTERVAL === 0) store();
          }
          draw2048(board, game, {
            elapsed: now - changedAt,
            font,
            slideTime: aiActive && pace === AI_PACE ? pace : undefined,
          });
        },
        figures: () => ({ highest: game.highest, aiActive: Number(aiActive), aiDepth }),
        onKeyDown: (key, event) => {
          const direction = DIRECTION_KEYS[key];
          if (!direction || game.state !== "playing") return false;
          if (!event.repeat) controls.move(...direction);
          return true;
        },
      };
    },
  );
  const swipe = useSwipe((x, y) => controlsRef.current?.move(x, y));

  return (
    <GamePage
      title="2048"
      action={{ label: "New game", disabled: status.state === "ready", onClick: restart }}
    >
      <GameLayout
        className={styles.board}
        maxHeight={560}
        hint="Swipe anywhere to slide the tiles"
        {...swipe}
      >
        <GameStats
          items={[
            ["Score", status.score],
            ["Best", status.best],
            ["Highest tile", String(status.highest)],
          ]}
        />
        <GameBoard
          canvasRef={boardRef}
          title="2048"
          state={status.state}
          score={status.score}
          isNewBest={status.isNewBest}
          onResume={resume}
        />
        <AiControls
          active={status.aiActive === 1}
          reachedGoal={status.highest >= GOAL}
          depth={status.aiDepth}
          onToggle={() => {
            if (status.state !== "playing") resume();
            controlsRef.current?.toggleAi();
          }}
          onDepthChange={(depth) => controlsRef.current?.setDepth(depth)}
        />
        <GameKeys items={KEY_HELP} />
      </GameLayout>
    </GamePage>
  );
}
