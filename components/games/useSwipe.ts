import { useRef, type PointerEvent } from "react";

const SWIPE_DISTANCE = 22; // px

/** Arrow keys and WASD as directions. */
export const DIRECTION_KEYS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  w: [0, -1],
  s: [0, 1],
};

/**
 * Pointer handlers that report swipes as directions. With `continuous`, one long drag can
 * steer several turns; otherwise a swipe counts once until the finger is lifted.
 */
export function useSwipe(onSwipe: (x: number, y: number) => void, continuous = false) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const end = () => {
    startRef.current = null;
  };

  return {
    onPointerDown: (event: PointerEvent) => {
      startRef.current = { x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event: PointerEvent) => {
      const start = startRef.current;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
      if (Math.abs(dx) > Math.abs(dy)) onSwipe(Math.sign(dx), 0);
      else onSwipe(0, Math.sign(dy));
      startRef.current = continuous ? { x: event.clientX, y: event.clientY } : null;
    },
    onPointerUp: end,
    onPointerCancel: end,
    onPointerLeave: end,
  };
}
