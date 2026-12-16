import type { CSSProperties } from "react";
import { ROW_COLORS } from "@/components/games/breakout/draw";
import { COVER_HEIGHT, COVER_WIDTH } from "@/components/games/cover-size";
import { CoverScene, Layer } from "@/components/games/CoverScene";
import styles from "@/components/games/breakout/BreakoutCover.module.css";

const BACKGROUND = `
  radial-gradient(ellipse 70% 80% at 50% 112%, rgb(87 215 203 / 0.28), transparent),
  radial-gradient(ellipse 60% 80% at 8% -10%, rgb(224 121 186 / 0.26), transparent),
  radial-gradient(ellipse 60% 80% at 92% -10%, rgb(91 127 224 / 0.3), transparent),
  var(--game-well)`;

const LETTERS = [
  ["XX.", "X.X", "XX.", "X.X", "XX."], // B
  ["XX.", "X.X", "XX.", "X.X", "X.X"], // R
  ["XXX", "X..", "XX.", "X..", "XXX"], // E
  [".X.", "X.X", "XXX", "X.X", "X.X"], // A
  ["X.X", "X.X", "XX.", "X.X", "X.X"], // K
  ["XXX", "X.X", "X.X", "X.X", "XXX"], // O
  ["X.X", "X.X", "X.X", "X.X", "XXX"], // U
  ["XXX", ".X.", ".X.", ".X.", ".X."], // T
];
const BRICK_WIDTH = 13;
const BRICK_HEIGHT = 13;
const WORD_LEFT = (COVER_WIDTH - (LETTERS.length * 4 - 1) * BRICK_WIDTH) / 2;
const WORD_TOP = 64;

/** Bricks that come loose on hover, by letter, column and row. */
const LOOSE: Record<string, { x: number; y: number; angle: number }> = {
  "1-2-4": { x: -5, y: 34, angle: -50 },
  "3-0-4": { x: -10, y: 46, angle: 70 },
  "4-2-4": { x: 12, y: 40, angle: -65 },
  "6-1-4": { x: 6, y: 30, angle: 40 },
};

const WALL_WIDTH = 34;
const WALL_HEIGHT = 13;

const PADDLE_WIDTH = 74;
const PADDLE_Y = 198;
const BALL_RADIUS = 6.5;

function Brick({ x, y, width, height, row }: { x: number; y: number; width: number; height: number; row: number }) {
  return (
    <>
      <rect x={x + 0.75} y={y + 0.75} width={width - 1.5} height={height - 1.5} rx={2} fill={ROW_COLORS[row]} />
      <rect x={x + 2} y={y + 1.75} width={width - 4} height={1.6} rx={0.8} fill="#fff" opacity={0.35} />
    </>
  );
}

/** Cover picture of Breakout: on hover the paddle follows the pointer and the ball knocks bricks loose. */
export function BreakoutCover() {
  return (
    <CoverScene background={BACKGROUND}>
      <Layer depth={5} className={styles.wall}>
        {Array.from({ length: 3 }, (_, row) =>
          Array.from({ length: 16 }, (_, col) => (
            <Brick
              key={`${col}-${row}`}
              x={(col - 1.5 + (row % 2) / 2) * WALL_WIDTH}
              y={2 + row * WALL_HEIGHT}
              width={WALL_WIDTH}
              height={WALL_HEIGHT}
              row={row + 4}
            />
          )),
        )}
      </Layer>
      <Layer depth={13}>
        <g className={styles.word}>
          {LETTERS.flatMap((rows, letter) =>
            rows.flatMap((cells, row) =>
              [...cells].map((cell, col) => {
                if (cell !== "X") return null;
                const key = `${letter}-${col}-${row}`;
                const fall = LOOSE[key];
                const brick = (
                  <Brick
                    key={key}
                    x={WORD_LEFT + (letter * 4 + col) * BRICK_WIDTH}
                    y={WORD_TOP + row * BRICK_HEIGHT}
                    width={BRICK_WIDTH}
                    height={BRICK_HEIGHT}
                    row={row}
                  />
                );
                if (!fall) return brick;
                return (
                  <g
                    key={key}
                    className={styles.loose}
                    style={
                      { "--x": `${fall.x}px`, "--y": `${fall.y}px`, "--angle": `${fall.angle}deg` } as CSSProperties
                    }
                  >
                    {brick}
                  </g>
                );
              }),
            ),
          )}
        </g>
      </Layer>
      <g className={styles.paddle}>
        <g className={styles.ball}>
          <circle cx={COVER_WIDTH / 2} cy={PADDLE_Y - BALL_RADIUS} r={BALL_RADIUS * 2.2} fill="#57d7cb" opacity={0.18} />
          <circle cx={COVER_WIDTH / 2} cy={PADDLE_Y - BALL_RADIUS} r={BALL_RADIUS} fill="#f4f8fc" />
        </g>
        <rect
          x={(COVER_WIDTH - PADDLE_WIDTH) / 2}
          y={PADDLE_Y}
          width={PADDLE_WIDTH}
          height={10}
          rx={5}
          fill="#57d7cb"
        />
      </g>
      <Layer depth={38} className={styles.front}>
        <g transform={`translate(-14 ${COVER_HEIGHT - 26}) rotate(-16)`}>
          <Brick x={0} y={0} width={92} height={36} row={1} />
        </g>
        <g transform="translate(398 -6) rotate(14)">
          <Brick x={0} y={0} width={92} height={36} row={6} />
        </g>
      </Layer>
    </CoverScene>
  );
}
