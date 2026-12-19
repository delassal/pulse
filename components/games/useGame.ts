import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  readBestScore,
  saveBestScore,
  subscribeBestScores,
  syncBestScores,
} from "@/components/games/best-score";
import type { GameId, GameState } from "@/components/games/types";

interface Engine {
  readonly state: GameState;
  readonly score: number;
  /** Starts a new round. */
  start: () => void;
  /** Pauses the round or goes on with it, also after "won". */
  togglePause: () => void;
}

interface GameSetup<Figures> {
  game: Engine;
  /** Advances the game by `dt` ms and draws it. */
  frame: (dt: number, now: number) => void;
  /** Figures to show besides score and best score. */
  figures: () => Figures;
  /** Handles a key press; true if the key belongs to the game. */
  onKeyDown?: (key: string, event: KeyboardEvent) => boolean;
  onKeyUp?: (key: string) => void;
  /** Called whenever the round stops: pause, win or end. */
  onStop?: () => void;
  /** False for games without a clock: nothing to pause. */
  timed?: boolean;
  /** False while the score is not the player's own and must not become the best score. */
  isOwnScore?: () => boolean;
}

type Status<Figures> = Figures & {
  state: GameState;
  score: number;
  best: number;
  isNewBest: boolean;
};

const keyName = (event: KeyboardEvent) =>
  event.key.length === 1 ? event.key.toLowerCase() : event.key;

/** True when a link or button has the focus; it handles Enter and the space bar itself. */
export const isOnControl = (event: KeyboardEvent) =>
  event.target instanceof Element && event.target.closest("a, button") !== null;

/**
 * Everything around a game's own rules: frame loop, pausing, keyboard, best score and the
 * status shown on the page. `setup` runs once in the browser, when the canvases exist.
 */
export function useGame<Figures extends Record<string, number>>(
  id: GameId,
  initialFigures: Figures & { score?: number },
  setup: () => GameSetup<Figures> | null,
) {
  const [status, setStatus] = useState<Status<Figures>>({
    score: 0,
    ...initialFigures,
    state: "ready",
    best: 0,
    isNewBest: false,
  });
  const controlsRef = useRef({ resume: () => {}, restart: () => {}, togglePause: () => {} });
  const createGame = useEffectEvent(setup);

  useEffect(() => {
    const created = createGame();
    if (!created) return;
    const { game, frame, figures, onKeyDown, onKeyUp, onStop, timed = true, isOwnScore } = created;
    let previousBest = readBestScore(id);
    /** Last score the player reached alone in this round. */
    let ownScore = 0;

    const keepScore = () => {
      saveBestScore(id, ownScore);
    };
    const restart = () => {
      keepScore();
      previousBest = readBestScore(id);
      ownScore = 0;
      game.start();
    };
    const resume = () => {
      if (game.state === "paused" || game.state === "won") game.togglePause();
      else if (game.state !== "playing") restart();
    };
    const togglePause = () => {
      if (timed && (game.state === "playing" || game.state === "paused")) game.togglePause();
    };
    controlsRef.current = { resume, restart, togglePause };

    // A higher score from another browser counts as soon as the server sends it; the
    // player's own saved score must not, or this round could never be a new best.
    const unsubscribeScores = subscribeBestScores(() => {
      const stored = readBestScore(id);
      if (stored > ownScore) previousBest = Math.max(previousBest, stored);
    });
    void syncBestScores();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = keyName(event);

      if (onKeyDown?.(key, event)) {
        event.preventDefault();
      } else if (key === "p" || key === "Escape") {
        if (!event.repeat) togglePause();
      } else if (key === "Enter" && game.state !== "playing" && !isOnControl(event)) {
        event.preventDefault();
        if (!event.repeat) resume();
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => onKeyUp?.(keyName(event));
    const pauseIfPlaying = () => {
      if (game.state === "playing") togglePause();
    };
    const handleVisibility = () => {
      if (document.hidden) pauseIfPlaying();
    };

    let shownState: GameState | null = null;
    let frameId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame(Math.min(now - last, 100), now);
      last = now;

      const { state, score } = game;
      const isOwn = isOwnScore?.() ?? true;
      // Before the first round there may already be a score, such as the length of the snake.
      if (isOwn && state !== "ready") ownScore = score;
      if (state !== shownState) {
        shownState = state;
        if (state !== "playing") {
          onStop?.();
          keepScore();
        }
      }

      const current: Status<Figures> = {
        ...figures(),
        state,
        score,
        best: Math.max(previousBest, ownScore),
        isNewBest: isOwn && ownScore > previousBest,
      };
      setStatus((shown) =>
        Object.keys(current).every((key) => shown[key] === current[key]) ? shown : current,
      );
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", pauseIfPlaying);
    window.addEventListener("pagehide", keepScore);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      keepScore();
      unsubscribeScores();
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", pauseIfPlaying);
      window.removeEventListener("pagehide", keepScore);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [id]);

  return {
    status,
    resume: () => controlsRef.current.resume(),
    restart: () => controlsRef.current.restart(),
    togglePause: () => controlsRef.current.togglePause(),
  };
}
