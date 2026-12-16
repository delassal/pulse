"use client";

import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { PIECE_COLORS } from "@/components/games/tetris/draw";
import { ROTATIONS, type PieceType } from "@/components/games/tetris/engine";
import styles from "@/components/games/tetris/TetrisCover.module.css";

// The scene is cropped at the sides on narrow screens; about 390 units in the middle always show.
const WIDTH = 936;
const HEIGHT = 224;

const LETTER_SIZE = 17;
const LETTERS: Array<{ rows: string[]; color: PieceType }> = [
  { rows: ["XXX", ".X.", ".X.", ".X.", ".X."], color: "T" },
  { rows: ["XXX", "X..", "XX.", "X..", "XXX"], color: "O" },
  { rows: ["XXX", ".X.", ".X.", ".X.", ".X."], color: "J" },
  { rows: ["XX.", "X.X", "XX.", "X.X", "X.X"], color: "S" },
  // Only the foot: the rest of the I is a real I piece that drops in on hover.
  { rows: [".", ".", ".", ".", "X"], color: "I" },
  { rows: ["XXX", "X..", "XXX", "..X", "XXX"], color: "Z" },
];
const I_INDEX = 4;

/** Left edge of each letter in blocks, with one block between letters. */
const LETTER_X = LETTERS.map((_, index) =>
  LETTERS.slice(0, index).reduce((x, { rows }) => x + rows[0].length + 1, 0),
);
const WORD_WIDTH = LETTER_X[LETTERS.length - 1] + 3;
const WORD_LEFT = (WIDTH - WORD_WIDTH * LETTER_SIZE) / 2;
const WORD_TOP = 84;

interface FloatingPiece {
  type: PieceType;
  x: number;
  y: number;
  size: number;
  angle: number;
  /** Extra degrees of rotation when the pointer is at the edge. */
  spin: number;
}

const FAR_PIECES: FloatingPiece[] = [
  { type: "S", x: 60, y: 40, size: 11, angle: 18, spin: 10 },
  { type: "I", x: 196, y: 92, size: 11, angle: -28, spin: -14 },
  { type: "L", x: 318, y: 30, size: 11, angle: 12, spin: 12 },
  { type: "Z", x: 566, y: 42, size: 11, angle: -16, spin: -10 },
  { type: "T", x: 716, y: 96, size: 11, angle: 32, spin: 14 },
  { type: "O", x: 872, y: 36, size: 11, angle: 14, spin: -12 },
];
const NEAR_PIECES: FloatingPiece[] = [
  { type: "T", x: 106, y: 118, size: 25, angle: -18, spin: -16 },
  { type: "O", x: 226, y: 30, size: 20, angle: 20, spin: 14 },
  { type: "L", x: 694, y: 34, size: 20, angle: -12, spin: 16 },
  { type: "S", x: 812, y: 112, size: 25, angle: 16, spin: -14 },
];
const FRONT_PIECES: FloatingPiece[] = [
  { type: "J", x: -8, y: 182, size: 44, angle: 24, spin: 8 },
  { type: "Z", x: 936, y: 8, size: 44, angle: 28, spin: -8 },
];

const SKYLINE_SIZE = 18;
const SKYLINE = [
  2, 3, 3, 4, 4, 2, 2, 1, 3, 3, 2, 4, 5, 4, 2, 2, 3, 1, 1, 2, 2, 3, 2, 1, 1, 2, 3, 2, 2, 1, 1, 2, 3,
  3, 2, 1, 2, 2, 4, 4, 3, 2, 2, 5, 5, 3, 2, 3, 3, 4, 2, 2, 3, 2,
];

function Block({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  const gap = size * 0.04;
  const inner = size - 2 * gap;
  const edge = size * 0.13;
  return (
    <>
      <rect x={x + gap} y={y + gap} width={inner} height={inner} fill={color} />
      <rect x={x + gap} y={y + gap} width={inner} height={edge} fill="#fff" opacity={0.3} />
      <rect x={x + gap} y={y + size - gap - edge} width={inner} height={edge} fill="#000" opacity={0.22} />
    </>
  );
}

function Pieces({ pieces }: { pieces: FloatingPiece[] }) {
  return pieces.map(({ type, x, y, size, angle, spin }) => {
    const cells = ROTATIONS[type][0];
    const centreX = (Math.max(...cells.map(([cellX]) => cellX)) + 1) / 2;
    const centreY = (Math.max(...cells.map(([, cellY]) => cellY)) + 1) / 2;
    return (
      <g key={type} transform={`translate(${x} ${y})`}>
        <g className={styles.piece} style={{ "--angle": angle, "--spin": spin } as CSSProperties}>
          {cells.map(([cellX, cellY]) => (
            <Block
              key={`${cellX}-${cellY}`}
              x={(cellX - centreX) * size}
              y={(cellY - centreY) * size}
              size={size}
              color={PIECE_COLORS[type]}
            />
          ))}
        </g>
      </g>
    );
  });
}

/** One depth of the scene; the larger `depth`, the closer it is and the further it shifts. */
function Layer({ depth, className = "", children }: { depth: number; className?: string; children: React.ReactNode }) {
  return (
    <g className={`${styles.layer} ${className}`} style={{ "--depth": `${depth}px` } as CSSProperties}>
      {children}
    </g>
  );
}

/**
 * Still cover picture for the game. Its layers shift with the pointer, and the I of the
 * wordmark drops into place on hover. Without a pointer, scrolling does both.
 */
export function TetrisCover({ className = "" }: { className?: string }) {
  const frameRef = useRef<HTMLDivElement>(null);

  // x and y run from -1 to 1 across the frame.
  const look = (x: number, y: number) => {
    frameRef.current?.style.setProperty("--look-x", x.toFixed(3));
    frameRef.current?.style.setProperty("--look-y", y.toFixed(3));
  };

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !window.matchMedia("(hover: none)").matches) return;

    const onScroll = () => {
      const { top, height } = frame.getBoundingClientRect();
      const offset = (top + height / 2) / window.innerHeight; // 0 at the top of the screen, 1 at the bottom
      if (offset < -0.2 || offset > 1.2) return;
      const y = Math.min(Math.max(offset * 2 - 1, -1), 1);
      look(y * 0.7, y);
      frame.toggleAttribute("data-landed", offset < 0.75);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    look(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ((event.clientY - rect.top) / rect.height) * 2 - 1,
    );
  };
  const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") look(0, 0);
  };

  const iPieceX = WORD_LEFT + LETTER_X[I_INDEX] * LETTER_SIZE;

  return (
    <div className={styles.stage} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      <div ref={frameRef} className={`${styles.frame} ${className}`}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
          <Layer depth={4} className={styles.skyline}>
            {SKYLINE.flatMap((height, column) =>
              Array.from({ length: height }, (_, row) => (
                <rect
                  key={`${column}-${row}`}
                  x={(column - 1) * SKYLINE_SIZE + 1}
                  y={HEIGHT + 6 - (row + 1) * SKYLINE_SIZE + 1}
                  width={SKYLINE_SIZE - 2}
                  height={SKYLINE_SIZE - 2}
                />
              )),
            )}
          </Layer>
          <Layer depth={9} className={styles.far}>
            <Pieces pieces={FAR_PIECES} />
          </Layer>
          <Layer depth={18} className={styles.near}>
            <Pieces pieces={NEAR_PIECES} />
          </Layer>
          <Layer depth={13}>
            <g className={styles.word}>
              {LETTERS.map(({ rows, color }, index) => (
                <g key={index}>
                  {rows.flatMap((row, y) =>
                    [...row].map((cell, x) =>
                      cell === "X" ? (
                        <Block
                          key={`${x}-${y}`}
                          x={WORD_LEFT + (LETTER_X[index] + x) * LETTER_SIZE}
                          y={WORD_TOP + y * LETTER_SIZE}
                          size={LETTER_SIZE}
                          color={PIECE_COLORS[color]}
                        />
                      ) : null,
                    ),
                  )}
                </g>
              ))}
              <g className={styles.drop}>
                {[0, 1, 2, 3].map((y) => (
                  <Block
                    key={y}
                    x={iPieceX}
                    y={WORD_TOP + y * LETTER_SIZE}
                    size={LETTER_SIZE}
                    color={PIECE_COLORS.I}
                  />
                ))}
              </g>
            </g>
          </Layer>
          <Layer depth={38} className={styles.front}>
            <Pieces pieces={FRONT_PIECES} />
          </Layer>
        </svg>
        <div className={styles.light} />
      </div>
    </div>
  );
}
