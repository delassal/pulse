import type { CSSProperties } from "react";
import { TILE_TEXT_COLOR, tileColor } from "@/components/games/2048/tile-colors";
import { COVER_HEIGHT, COVER_WIDTH } from "@/components/games/cover-size";
import { CoverScene, Layer } from "@/components/games/CoverScene";
import styles from "@/components/games/2048/Cover2048.module.css";

const BACKGROUND = `
  radial-gradient(ellipse 60% 90% at 88% 100%, rgb(242 196 77 / 0.24), transparent),
  radial-gradient(ellipse 60% 90% at 10% 0%, rgb(98 165 230 / 0.26), transparent),
  radial-gradient(ellipse 50% 70% at 55% 50%, rgb(193 125 221 / 0.14), transparent),
  var(--game-well)`;

const TITLE_SIZE = 78;
const TITLE_GAP = 12;
const TITLE_LEFT = (COVER_WIDTH - 4 * TITLE_SIZE - 3 * TITLE_GAP) / 2;
// Each digit on a tile further up the colour scale.
const TITLE = [
  { digit: 2, color: 16, angle: -5 },
  { digit: 0, color: 64, angle: 4 },
  { digit: 4, color: 512, angle: -3 },
  { digit: 8, color: 2048, angle: 6 },
];

const CELL = 56;

/** Two equal tiles that slide together into the next one on hover. */
const PAIRS = [
  { value: 2, x: 92, y: 32, size: 30, apart: 24 },
  { value: 8, x: 336, y: 30, size: 30, apart: 26 },
  { value: 64, x: 214, y: 196, size: 32, apart: 28 },
];
const FAR_TILES = [
  { value: 4, x: 26, y: 58, size: 20, angle: -14 },
  { value: 32, x: 212, y: 22, size: 20, angle: 10 },
  { value: 16, x: 422, y: 74, size: 20, angle: 16 },
  { value: 2, x: 100, y: 200, size: 20, angle: 12 },
  { value: 128, x: 344, y: 198, size: 22, angle: -10 },
];
const FRONT_TILES = [
  { value: 1024, x: 6, y: 206, size: 74, angle: 18 },
  { value: 256, x: 446, y: 16, size: 66, angle: 22 },
];

/** A tile around its own centre. */
function Tile({ size, label, color }: { size: number; label: number; color: number }) {
  const fontSize = size * [0.6, 0.5, 0.4, 0.33][String(label).length - 1];
  return (
    <>
      <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={size * 0.14} fill={tileColor(color)} />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={fontSize}
        fontWeight={700}
        fill={TILE_TEXT_COLOR}
      >
        {label}
      </text>
    </>
  );
}

function StillTiles({ tiles }: { tiles: typeof FAR_TILES }) {
  return tiles.map(({ value, x, y, size, angle }) => (
    <g key={value} transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Tile size={size} label={value} color={value} />
    </g>
  ));
}

/** Cover picture of 2048: equal tiles merge on hover, and the title tiles straighten up. */
export function Cover2048() {
  return (
    <CoverScene background={BACKGROUND}>
      <Layer depth={4} className={styles.cells}>
        {Array.from({ length: Math.ceil(COVER_HEIGHT / CELL) + 2 }, (_, row) =>
          Array.from({ length: Math.ceil(COVER_WIDTH / CELL) + 2 }, (_, col) => (
            <rect
              key={`${col}-${row}`}
              x={(col - 1) * CELL + 4}
              y={(row - 1) * CELL + 4}
              width={CELL - 8}
              height={CELL - 8}
              rx={7}
            />
          )),
        )}
      </Layer>
      <Layer depth={9} className={styles.far}>
        <StillTiles tiles={FAR_TILES} />
      </Layer>
      <Layer depth={18}>
        {PAIRS.map(({ value, x, y, size, apart }, index) => (
          <g
            key={value}
            transform={`translate(${x} ${y})`}
            style={{ "--apart": `${apart}px`, "--delay": `${index * 130}ms` } as CSSProperties}
          >
            <g className={styles.left}>
              <Tile size={size} label={value} color={value} />
            </g>
            <g className={styles.right}>
              <Tile size={size} label={value} color={value} />
            </g>
            <g className={styles.merged}>
              <Tile size={size * 1.15} label={value * 2} color={value * 2} />
            </g>
          </g>
        ))}
      </Layer>
      <Layer depth={13}>
        {TITLE.map(({ digit, color, angle }, index) => (
          <g
            key={digit}
            transform={`translate(${TITLE_LEFT + TITLE_SIZE / 2 + index * (TITLE_SIZE + TITLE_GAP)} ${COVER_HEIGHT / 2 + 2})`}
          >
            <g
              className={styles.title}
              style={{ "--angle": `${angle}deg`, "--delay": `${index * 70}ms` } as CSSProperties}
            >
              <Tile size={TITLE_SIZE} label={digit} color={color} />
            </g>
          </g>
        ))}
      </Layer>
      <Layer depth={38} className={styles.front}>
        <StillTiles tiles={FRONT_TILES} />
      </Layer>
    </CoverScene>
  );
}
