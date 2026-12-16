import type { CSSProperties } from "react";
import { COVER_HEIGHT, COVER_WIDTH } from "@/components/games/cover-size";
import { CoverScene, Layer } from "@/components/games/CoverScene";
import styles from "@/components/games/snake/SnakeCover.module.css";

const BACKGROUND = `
  radial-gradient(ellipse 60% 80% at 78% 0%, rgb(240 207 90 / 0.16), transparent),
  radial-gradient(ellipse 80% 90% at 40% 110%, rgb(94 225 160 / 0.22), transparent),
  var(--game-well)`;

// The tail runs below the word from right to left, then the body turns up into the S.
const BODY =
  "M418 194 C396 184 378 204 356 194 S318 184 296 194 S258 204 236 194 S198 184 176 194 S138 204 116 194 " +
  "H60 A17 17 0 0 1 60 160 H94 A20 20 0 0 0 94 120 H68 A20 20 0 0 1 68 80 H108";
const LETTERS = [
  "M154 160 V80 L196 160 V80", // N
  "M220 160 L246 80 L272 160 M230 134 H262", // A
  "M298 160 V80 M338 80 L299 122 L338 160", // K
  "M402 80 H364 V160 H402 M364 120 H396", // E
];

const STARS: Array<[x: number, y: number, r: number]> = [
  [34, 34, 1.4], [78, 18, 1], [132, 44, 1.2], [176, 22, 1.5], [214, 50, 0.9], [262, 16, 1.2],
  [300, 46, 1], [328, 24, 1.3], [424, 72, 1.1], [18, 84, 1], [436, 22, 1.2], [116, 14, 0.8],
];

interface Leaf {
  x: number;
  y: number;
  length: number;
  angle: number;
  /** Extra degrees when the pointer is at the edge. */
  sway: number;
}

const BACK_LEAVES: Leaf[] = [
  { x: 24, y: 232, length: 74, angle: -14, sway: 6 },
  { x: 40, y: 234, length: 60, angle: 14, sway: 7 },
  { x: 132, y: 236, length: 46, angle: -20, sway: 8 },
  { x: 148, y: 236, length: 52, angle: 8, sway: 6 },
  { x: 288, y: 236, length: 48, angle: -10, sway: 7 },
  { x: 304, y: 236, length: 40, angle: 22, sway: 8 },
  { x: 410, y: 232, length: 78, angle: -8, sway: 6 },
  { x: 428, y: 234, length: 62, angle: 18, sway: 7 },
];
const FRONT_LEAVES: Leaf[] = [
  { x: -10, y: 246, length: 150, angle: 22, sway: 9 },
  { x: -22, y: 240, length: 130, angle: -4, sway: 7 },
  { x: 462, y: 246, length: 150, angle: -20, sway: 9 },
  { x: 474, y: 238, length: 120, angle: 4, sway: 7 },
];

function Leaves({ leaves }: { leaves: Leaf[] }) {
  return leaves.map(({ x, y, length, angle, sway }) => {
    const bulge = length * 0.16;
    return (
      <g key={x} transform={`translate(${x} ${y})`}>
        <path
          className={styles.leaf}
          style={{ "--angle": angle, "--sway": sway } as CSSProperties}
          d={`M0 0 C${-bulge} ${-length * 0.35} ${-bulge} ${-length * 0.7} 0 ${-length} C${bulge} ${-length * 0.7} ${bulge} ${-length * 0.35} 0 0Z`}
        />
      </g>
    );
  });
}

function Apple({ x, y, size, className }: { x: number; y: number; size: number; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className={className}>
        <path d="M0 -7 Q1 -11 3 -13" fill="none" stroke="#8a6a4a" strokeWidth={2} strokeLinecap="round" />
        <ellipse cx={7} cy={-11} rx={4.5} ry={2.2} fill="#7cc36a" transform="rotate(-24 7 -11)" />
        <circle cx={-3.4} r={8.6} fill="#e5635f" />
        <circle cx={3.4} r={8.6} fill="#e5635f" />
        <circle cx={-5.4} cy={-3} r={2} fill="#fff" opacity={0.5} />
      </g>
    </g>
  );
}

/** Cover picture of Snake: the S is the snake, which watches the pointer and slithers on hover. */
export function SnakeCover() {
  return (
    <CoverScene background={BACKGROUND}>
      <Layer depth={3}>
        <circle cx={368} cy={38} r={22} fill="#f7ecc4" opacity={0.85} />
        <circle cx={361} cy={32} r={4} fill="#000" opacity={0.07} />
        <circle cx={374} cy={45} r={6} fill="#000" opacity={0.07} />
        {STARS.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#fff" opacity={0.45} />
        ))}
      </Layer>
      <Layer depth={6}>
        <path
          d={`M-30 ${COVER_HEIGHT + 30} V168 C40 130 96 150 150 170 S270 196 330 160 S430 140 ${COVER_WIDTH + 30} 164 V${COVER_HEIGHT + 30}Z`}
          className={styles.hill}
        />
      </Layer>
      <Layer depth={9} className={styles.back}>
        <Leaves leaves={BACK_LEAVES} />
      </Layer>
      <Layer depth={13}>
        <path d={LETTERS.join(" ")} className={styles.letters} />
        <Apple x={246} y={61} size={1.05} className={styles.apple} />

        <path d={BODY} className={styles.body} />
        <path d={BODY} pathLength={600} className={styles.scales} />
        <path d="M120 80 H131 M131 80 L136 76.5 M131 80 L136 83.5" className={styles.tongue} />
        <ellipse cx={111} cy={80} rx={14} ry={12} fill="#6ee7a0" />
        {[74.5, 85.5].map((y) => (
          <g key={y}>
            <circle cx={114} cy={y} r={4.4} fill="#fff" />
            <circle cx={114.6} cy={y} r={2.3} fill="#08111c" className={styles.pupil} />
          </g>
        ))}
      </Layer>
      <Layer depth={38} className={styles.front}>
        <Leaves leaves={FRONT_LEAVES} />
      </Layer>
    </CoverScene>
  );
}
