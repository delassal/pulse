import type { CSSProperties } from "react";
import { ROW_COLORS } from "@/components/games/breakout/draw";
import { BACKDROP_WIDTH, GameBackdrop, seededRandom } from "@/components/games/GameBackdrop";
import styles from "@/components/games/GameBackdrop.module.css";

const BRICK_WIDTH = 76;
const BRICK_HEIGHT = 30;
const WALL_TOP = 120; // below the page header
const WALL_ROWS = ROW_COLORS.length;

// The ball's way round: up from the paddle, off the side walls and the bricks, back down.
const BALL_PATH = "M800 900 L1540 560 L1150 230 L60 520 L470 900 L1540 330 L760 230 L60 700 Z";
const BALL_DURATION = 14;
const TRAIL = [0, 0.08, 0.16, 0.24, 0.32];
// White on dark, blue on light (--ball in GameBackdrop.module.css).
const BALL_FILL = { fill: "var(--ball)" };

/** Rows of bricks with the holes of a round in progress; the middle is cleared more. */
function Wall() {
  const random = seededRandom(31);
  const columns = Math.ceil(BACKDROP_WIDTH / BRICK_WIDTH);
  const bricks = [];
  for (let row = 0; row < WALL_ROWS; row++) {
    const offset = row % 2 ? -BRICK_WIDTH / 2 : 0;
    for (let column = 0; column <= columns; column++) {
      const x = column * BRICK_WIDTH + offset;
      const middle = 1 - Math.abs((x + BRICK_WIDTH / 2) / BACKDROP_WIDTH - 0.5) * 2;
      if (random() < 0.12 + middle * 0.55 * (row / WALL_ROWS + 0.4)) continue;
      bricks.push(
        <g key={`${row}-${column}`}>
          <rect
            x={x + 3}
            y={WALL_TOP + row * BRICK_HEIGHT + 3}
            width={BRICK_WIDTH - 6}
            height={BRICK_HEIGHT - 6}
            rx={5}
            fill={ROW_COLORS[row]}
          />
          <rect
            x={x + 3}
            y={WALL_TOP + row * BRICK_HEIGHT + 3}
            width={BRICK_WIDTH - 6}
            height={5}
            rx={2}
            fill="#fff"
            opacity={0.3}
          />
        </g>,
      );
    }
  }
  return <g opacity={0.75}>{bricks}</g>;
}

/** Bricks knocked out of the wall, tumbling down past the board. */
function LooseBricks() {
  const random = seededRandom(5);
  return Array.from({ length: 12 }, (_, i) => {
    const x = ((i + 0.2 + random() * 0.6) / 12) * BACKDROP_WIDTH;
    const duration = 22 + random() * 16;
    const style = {
      "--duration": `${duration}s`,
      "--delay": `${-random() * duration}s`,
      "--angle": `${(random() - 0.5) * 60}deg`,
      "--spin": `${(random() - 0.5) * 540}deg`,
      "--rest": `${400 + random() * 500}px`,
    } as CSSProperties;
    return (
      <g key={i} transform={`translate(${x.toFixed(0)} 0)`} opacity={0.6}>
        <rect
          className={styles.fall}
          style={style}
          width={BRICK_WIDTH - 6}
          height={BRICK_HEIGHT - 6}
          rx={5}
          fill={ROW_COLORS[Math.floor(random() * ROW_COLORS.length)]}
        />
      </g>
    );
  });
}

function Ball() {
  return (
    <>
      <g className={styles.motionOnly}>
        {TRAIL.map((lag, i) => (
          <circle key={lag} r={14 - i * 2} style={BALL_FILL} opacity={i ? 0.35 - i * 0.06 : 1}>
            <animateMotion
              dur={`${BALL_DURATION}s`}
              begin={`${-lag}s`}
              repeatCount="indefinite"
              path={BALL_PATH}
            />
          </circle>
        ))}
      </g>
      <circle className={styles.stillOnly} cx={1150} cy={560} r={14} style={BALL_FILL} />
      <path d={BALL_PATH} fill="none" style={{ stroke: "var(--ball)" }} strokeWidth={2} strokeDasharray="2 14" opacity={0.25} />
    </>
  );
}

export function BreakoutBackdrop() {
  return (
    <GameBackdrop game="breakout">
      <defs>
        <radialGradient id="breakout-backdrop-glow">
          <stop offset="0%" stopColor="#57d7cb" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#57d7cb" stopOpacity={0} />
        </radialGradient>
      </defs>
      <Wall />
      <LooseBricks />
      <ellipse cx={800} cy={930} rx={260} ry={60} fill="url(#breakout-backdrop-glow)" />
      <rect x={720} y={920} width={160} height={20} rx={10} fill="#57d7cb" />
      <Ball />
    </GameBackdrop>
  );
}
