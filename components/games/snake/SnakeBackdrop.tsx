import type { CSSProperties } from "react";
import { GameBackdrop } from "@/components/games/GameBackdrop";
import styles from "@/components/games/GameBackdrop.module.css";

const BODY = "#7cc36a";
const OUTLINE = "#3f7d38";
const SEGMENT = 28; // length of one body segment along the path
const GAP = 6;

interface Snake {
  /** Tail first; the head sits at the end of the path. */
  path: string;
  head: [x: number, y: number];
  duration: number;
}

// Along the left and right edges and the bottom, so that they wind around the board.
const SNAKES: Snake[] = [
  {
    path: "M60 1080 C180 960 40 860 150 760 S260 560 140 470 S90 300 200 230",
    head: [200, 230],
    duration: 7,
  },
  {
    path: "M1560 -60 C1440 80 1560 200 1460 320 S1380 520 1490 620 S1560 760 1430 830",
    head: [1430, 830],
    duration: 8.5,
  },
  {
    path: "M1700 975 C1520 905 1420 995 1240 945 S980 890 860 960",
    head: [860, 960],
    duration: 6,
  },
];

const APPLES: Array<{ x: number; y: number; golden?: boolean }> = [
  { x: 340, y: 150 },
  { x: 1290, y: 190, golden: true },
  { x: 280, y: 820 },
  { x: 1340, y: 560 },
  { x: 70, y: 380 },
  { x: 1520, y: 920 },
];

const LEAVES: Array<{ x: number; y: number; length: number; angle: number; color: string }> = [
  { x: -20, y: 1010, length: 300, angle: 34, color: "#2f6b3a" },
  { x: 10, y: 1010, length: 240, angle: 8, color: "#3d8a46" },
  { x: 60, y: 1010, length: 180, angle: 52, color: "#4f9e4f" },
  { x: 1620, y: 1010, length: 300, angle: -34, color: "#2f6b3a" },
  { x: 1590, y: 1010, length: 230, angle: -8, color: "#3d8a46" },
  { x: 1540, y: 1010, length: 170, angle: -54, color: "#4f9e4f" },
];

function SnakeBody({ path, head: [hx, hy], duration }: Snake) {
  const period = SEGMENT + GAP;
  const style = { "--duration": `${duration}s`, "--period": `${-period * 4}px` } as CSSProperties;
  return (
    <g>
      <path d={path} fill="none" stroke={OUTLINE} strokeWidth={40} strokeLinecap="round" />
      <path
        className={styles.slither}
        style={style}
        d={path}
        fill="none"
        stroke={BODY}
        strokeWidth={30}
        strokeDasharray={`${SEGMENT} ${GAP}`}
        strokeLinecap="butt"
      />
      <circle cx={hx} cy={hy} r={25} fill={OUTLINE} />
      <circle cx={hx} cy={hy} r={21} fill="#8fd47b" />
      <circle cx={hx - 8} cy={hy - 6} r={6} fill="#fff" />
      <circle cx={hx + 8} cy={hy - 6} r={6} fill="#fff" />
      <circle cx={hx - 7} cy={hy - 5} r={3} fill="#08111c" />
      <circle cx={hx + 9} cy={hy - 5} r={3} fill="#08111c" />
    </g>
  );
}

function Apple({ x, y, golden, index }: { x: number; y: number; golden?: boolean; index: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={styles.pulse} style={{ "--delay": `${-index * 0.7}s` } as CSSProperties}>
        <circle r={20} fill={golden ? "#f0cf5a" : "#e5635f"} />
        <circle cx={-7} cy={-7} r={5} fill="#fff" opacity={0.35} />
        <path d="M0 -18 Q2 -28 8 -32" stroke="#8a6a4a" strokeWidth={4} fill="none" strokeLinecap="round" />
        <path d="M3 -26 Q14 -36 22 -26 Q12 -20 3 -26Z" fill="#7cc36a" />
      </g>
    </g>
  );
}

export function SnakeBackdrop() {
  return (
    <GameBackdrop game="snake">
      <defs>
        <pattern id="snake-backdrop-grid" width={40} height={40} patternUnits="userSpaceOnUse">
          <circle cx={20} cy={20} r={2.2} fill="#7cc36a" opacity={0.28} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#snake-backdrop-grid)" />
      <g opacity={0.85}>
        {SNAKES.map((snake) => (
          <SnakeBody key={snake.path} {...snake} />
        ))}
      </g>
      {APPLES.map((apple, index) => (
        <Apple key={`${apple.x}-${apple.y}`} {...apple} index={index} />
      ))}
      {LEAVES.map(({ x, y, length, angle, color }) => {
        const bulge = length * 0.2;
        return (
          <path
            key={`${x}-${angle}`}
            transform={`translate(${x} ${y}) rotate(${angle})`}
            d={`M0 0 Q${bulge} ${-length / 2} 0 ${-length} Q${-bulge} ${-length / 2} 0 0Z`}
            fill={color}
            opacity={0.9}
          />
        );
      })}
    </GameBackdrop>
  );
}
