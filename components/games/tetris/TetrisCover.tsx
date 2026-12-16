import type { CSSProperties } from "react";
import { COVER_HEIGHT, COVER_WIDTH } from "@/components/games/cover-size";
import { CoverScene, Layer } from "@/components/games/CoverScene";
import { PIECE_COLORS } from "@/components/games/tetris/draw";
import { ROTATIONS, type PieceType } from "@/components/games/tetris/engine";
import styles from "@/components/games/tetris/TetrisCover.module.css";

const BACKGROUND = `
  radial-gradient(ellipse 60% 90% at 50% 105%, rgb(87 215 203 / 0.2), transparent),
  radial-gradient(ellipse 50% 80% at 85% -10%, rgb(176 122 217 / 0.24), transparent),
  radial-gradient(ellipse 50% 80% at 12% -10%, rgb(91 127 224 / 0.24), transparent),
  var(--game-well)`;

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
const WORD_LEFT = (COVER_WIDTH - WORD_WIDTH * LETTER_SIZE) / 2;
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
  { type: "S", x: 136, y: 28, size: 9, angle: 18, spin: 10 },
  { type: "I", x: 20, y: 112, size: 9, angle: -58, spin: -14 },
  { type: "Z", x: 284, y: 24, size: 9, angle: -16, spin: -10 },
  { type: "T", x: 430, y: 132, size: 9, angle: 32, spin: 14 },
  { type: "L", x: 206, y: 196, size: 9, angle: 12, spin: 12 },
];
const NEAR_PIECES: FloatingPiece[] = [
  { type: "O", x: 64, y: 42, size: 17, angle: 20, spin: 14 },
  { type: "T", x: 214, y: 46, size: 17, angle: -18, spin: -16 },
  { type: "L", x: 396, y: 48, size: 17, angle: -12, spin: 16 },
  { type: "S", x: 362, y: 197, size: 17, angle: 12, spin: -14 },
];
const FRONT_PIECES: FloatingPiece[] = [
  { type: "J", x: 2, y: 212, size: 34, angle: 24, spin: 8 },
  { type: "Z", x: 452, y: 0, size: 34, angle: 28, spin: -8 },
];

const SKYLINE_SIZE = 18;
const SKYLINE = [2, 3, 3, 4, 2, 2, 1, 3, 3, 2, 1, 1, 2, 3, 2, 1, 2, 2, 1, 3, 4, 4, 2, 3, 5, 3, 2];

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

/** Cover picture of Tetris: the I of the wordmark drops into its gap on hover. */
export function TetrisCover() {
  const iPieceX = WORD_LEFT + LETTER_X[I_INDEX] * LETTER_SIZE;

  return (
    <CoverScene background={BACKGROUND}>
          <Layer depth={4} className={styles.skyline}>
            {SKYLINE.flatMap((height, column) =>
              Array.from({ length: height }, (_, row) => (
                <rect
                  key={`${column}-${row}`}
                  x={(column - 1) * SKYLINE_SIZE + 1}
                  y={COVER_HEIGHT + 6 - (row + 1) * SKYLINE_SIZE + 1}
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
    </CoverScene>
  );
}
