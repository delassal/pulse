import type { CSSProperties } from "react";
import { TILE_TEXT_COLOR, tileColor } from "@/components/games/2048/tile-colors";
import { GameBackdrop } from "@/components/games/GameBackdrop";
import styles from "@/components/games/GameBackdrop.module.css";

const CELL = 132; // grid pitch of the board pattern

interface FloatingTile {
  value: number;
  x: number;
  y: number;
  size: number;
  angle: number;
}

// Small values far out at the edges, the big ones near the corners, 2048 the largest.
const TILES: FloatingTile[] = [
  { value: 2, x: 90, y: 150, size: 84, angle: -12 },
  { value: 4, x: 240, y: 300, size: 72, angle: 9 },
  { value: 8, x: 60, y: 420, size: 96, angle: 8 },
  { value: 16, x: 230, y: 620, size: 88, angle: -14 },
  { value: 32, x: 70, y: 820, size: 112, angle: 10 },
  { value: 2048, x: 1330, y: 120, size: 176, angle: 12 },
  { value: 1024, x: 1440, y: 430, size: 132, angle: -10 },
  { value: 512, x: 1260, y: 640, size: 116, angle: 7 },
  { value: 256, x: 1450, y: 800, size: 104, angle: -8 },
  { value: 128, x: 1110, y: 860, size: 92, angle: 14 },
  { value: 64, x: 420, y: 880, size: 84, angle: -6 },
  { value: 4, x: 1510, y: 650, size: 70, angle: -16 },
];

function Tile({ value, x, y, size, angle, index }: FloatingTile & { index: number }) {
  const style = {
    "--duration": `${7 + (index % 4) * 1.5}s`,
    "--delay": `${-index * 1.3}s`,
    "--angle": `${angle}deg`,
  } as CSSProperties;
  const digits = String(value).length;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={styles.float} style={style}>
        <rect width={size} height={size} rx={size * 0.14} fill="#000" opacity={0.18} y={size * 0.06} />
        <rect width={size} height={size} rx={size * 0.14} fill={tileColor(value)} />
        <text
          x={size / 2}
          y={size / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontWeight={700}
          fontSize={size * (digits > 3 ? 0.3 : digits > 2 ? 0.36 : 0.46)}
          fill={TILE_TEXT_COLOR}
        >
          {value}
        </text>
      </g>
    </g>
  );
}

export function Backdrop2048() {
  return (
    <GameBackdrop game="2048">
      <defs>
        <pattern id="backdrop-2048-cells" width={CELL} height={CELL} patternUnits="userSpaceOnUse">
          <rect x={8} y={8} width={CELL - 16} height={CELL - 16} rx={16} fill="#94a3b8" opacity={0.12} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#backdrop-2048-cells)" />
      {TILES.map((tile, index) => (
        <Tile key={`${tile.value}-${tile.x}`} {...tile} index={index} />
      ))}
    </GameBackdrop>
  );
}
