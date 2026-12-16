import { prepareCanvas } from "@/components/games/canvas";
import { SIZE, type Engine2048 } from "@/components/games/2048/engine";
import { CELL_COLORS, TILE_TEXT_COLOR, tileColor } from "@/components/games/2048/tile-colors";

const SLIDE_TIME = 110; // ms
const POP_TIME = 150; // ms, after sliding
const GAP = 0.12; // share of a tile

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Draws the board `elapsed` ms after its last move. Tiles slide for `slideTime` ms; below the
 * normal time they come to rest right away, without the pop of new and merged ones.
 */
export function draw2048(
  canvas: HTMLCanvasElement,
  game: Engine2048,
  { elapsed, font, slideTime = SLIDE_TIME }: { elapsed: number; font: string; slideTime?: number },
) {
  const target = prepareCanvas(canvas);
  if (!target) return;
  const { ctx, width } = target;
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const size = width / (SIZE + GAP * (SIZE + 1));
  const at = (cell: number) => (cell + GAP * (cell + 1)) * size;

  const box = (x: number, y: number, scale: number, color: string) => {
    const side = size * scale;
    const inset = (size - side) / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(at(x) + inset, at(y) + inset, side, side, side * 0.13);
    ctx.fill();
  };
  const drawTile = (x: number, y: number, value: number, scale = 1) => {
    if (scale <= 0) return;
    box(x, y, scale, tileColor(value, theme));
    const digits = String(value).length;
    const fontSize = size * scale * (digits < 3 ? 0.46 : digits === 3 ? 0.38 : digits === 4 ? 0.31 : 0.25);
    ctx.fillStyle = TILE_TEXT_COLOR;
    ctx.font = `700 ${fontSize}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(value), at(x) + size / 2, at(y) + size * 0.53);
  };

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) box(x, y, 1, CELL_COLORS[theme]);
  }

  if (elapsed < slideTime && game.moved.length) {
    const t = easeOut(elapsed / slideTime);
    for (const tile of game.moved) {
      drawTile(
        tile.fromX + (tile.x - tile.fromX) * t,
        tile.fromY + (tile.y - tile.fromY) * t,
        tile.value,
      );
    }
    return;
  }

  const t =
    slideTime < SLIDE_TIME
      ? 1
      : Math.min((elapsed - (game.moved.length ? slideTime : 0)) / POP_TIME, 1);
  for (const tile of game.tiles) {
    const scale =
      tile.origin === "new" ? easeOut(t) : tile.origin === "merged" ? 1 + 0.14 * Math.sin(Math.PI * t) : 1;
    drawTile(tile.x, tile.y, tile.value, scale);
  }
}
