import type { CSSProperties } from "react";
import { BACKDROP_HEIGHT, BACKDROP_WIDTH, GameBackdrop, seededRandom } from "@/components/games/GameBackdrop";
import styles from "@/components/games/GameBackdrop.module.css";
import { PIECE_COLORS } from "@/components/games/tetris/draw";
import { ROTATIONS, type PieceType } from "@/components/games/tetris/engine";

const TYPES = Object.keys(ROTATIONS) as PieceType[];

/** Pieces falling past at three depths: small, slow and faint far away, big and quick near. */
const DEPTHS = [
  { count: 16, size: 22, duration: 70, opacity: 0.4 },
  { count: 10, size: 38, duration: 48, opacity: 0.65 },
  { count: 5, size: 62, duration: 32, opacity: 0.85 },
];

const SKYLINE_SIZE = 40;

function Block({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  const gap = size * 0.05;
  const inner = size - 2 * gap;
  const edge = size * 0.14;
  return (
    <>
      <rect x={x + gap} y={y + gap} width={inner} height={inner} rx={size * 0.08} fill={color} />
      <rect x={x + gap} y={y + gap} width={inner} height={edge} fill="#fff" opacity={0.3} />
      <rect x={x + gap} y={y + size - gap - edge} width={inner} height={edge} fill="#000" opacity={0.2} />
    </>
  );
}

function Piece({ type, size, rotation }: { type: PieceType; size: number; rotation: number }) {
  return ROTATIONS[type][rotation].map(([x, y]) => (
    <Block key={`${x}-${y}`} x={x * size} y={y * size} size={size} color={PIECE_COLORS[type]} />
  ));
}

function FallingPieces() {
  const random = seededRandom(7);
  return DEPTHS.map((depth, layer) => (
    <g key={layer} opacity={depth.opacity}>
      {Array.from({ length: depth.count }, (_, i) => {
        const type = TYPES[Math.floor(random() * TYPES.length)];
        // Spread over the width in equal slots, a little off the grid.
        const x = ((i + 0.15 + random() * 0.7) / depth.count) * BACKDROP_WIDTH;
        const duration = depth.duration * (0.8 + random() * 0.4);
        const style = {
          "--duration": `${duration}s`,
          "--delay": `${-random() * duration}s`,
          "--angle": `${Math.round(random() * 4) * 90 + (random() - 0.5) * 30}deg`,
          "--spin": `${(random() - 0.5) * 120}deg`,
          "--rest": `${random() * BACKDROP_HEIGHT}px`,
        } as CSSProperties;
        return (
          <g key={i} transform={`translate(${x.toFixed(0)} 0)`}>
            <g className={styles.fall} style={style}>
              <Piece type={type} size={depth.size} rotation={Math.floor(random() * 4)} />
            </g>
          </g>
        );
      })}
    </g>
  ));
}

/** Locked blocks along the bottom, a ragged stack with holes, as late in a round. */
function Skyline() {
  const random = seededRandom(19);
  const columns = Math.ceil(BACKDROP_WIDTH / SKYLINE_SIZE);
  const blocks = [];
  for (let column = 0; column < columns; column++) {
    // Higher at the sides, low in the middle under the board.
    const side = Math.abs(column / (columns - 1) - 0.5) * 2;
    const height = Math.round(1 + side * 4 + random() * 2.5);
    for (let row = 0; row < height; row++) {
      if (random() < 0.12) continue;
      const type = TYPES[Math.floor(random() * TYPES.length)];
      blocks.push(
        <Block
          key={`${column}-${row}`}
          x={column * SKYLINE_SIZE}
          y={BACKDROP_HEIGHT - (row + 1) * SKYLINE_SIZE}
          size={SKYLINE_SIZE}
          color={PIECE_COLORS[type]}
        />,
      );
    }
  }
  return <g opacity={0.35}>{blocks}</g>;
}

export function TetrisBackdrop() {
  return (
    <GameBackdrop game="tetris">
      <FallingPieces />
      <Skyline />
    </GameBackdrop>
  );
}
