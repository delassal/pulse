import { HIDDEN_ROWS, ROTATIONS, type Game, type PieceType } from "@/components/games/tetris/engine";

export const PIECE_COLORS: Record<PieceType, string> = {
  I: "#5cc8d7",
  J: "#5b7fe0",
  L: "#ee9a4d",
  O: "#f0cf5a",
  S: "#7cc36a",
  T: "#b07ad9",
  Z: "#e5635f",
};
const CLEARING_COLOR = "#fff6dc";

/** Matches the canvas resolution to its size and pixel density; drawing is in CSS pixels. */
function prepare(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const gap = Math.max(size * 0.04, 0.5);
  const inner = size - 2 * gap;
  const edge = size * 0.13;
  ctx.fillStyle = color;
  ctx.fillRect(x + gap, y + gap, inner, inner);
  ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
  ctx.fillRect(x + gap, y + gap, inner, edge);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fillRect(x + gap, y + size - gap - edge, inner, edge);
}

/** Draws board, landing position and falling piece, aligned to the bottom of the canvas. */
export function drawBoard(canvas: HTMLCanvasElement, game: Game) {
  const target = prepare(canvas);
  if (!target) return;
  const { ctx, width, height } = target;
  const size = width / game.cols;
  const top = (y: number) => height - (game.rows - y) * size;

  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  for (let x = 1; x < game.cols; x++) ctx.fillRect(x * size - 0.5, 0, 1, height);
  for (let y = HIDDEN_ROWS + 1; y < game.rows; y++) ctx.fillRect(0, top(y) - 0.5, width, 1);

  game.board.forEach((row, y) => {
    const clearing = game.clearingRows.includes(y);
    row.forEach((type, x) => {
      if (type) drawBlock(ctx, x * size, top(y), size, clearing ? CLEARING_COLOR : PIECE_COLORS[type]);
    });
  });

  if (!game.piece) return;
  const color = PIECE_COLORS[game.piece.type];

  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(size * 0.06, 1);
  const inset = size * 0.1;
  for (const [x, y] of game.cells(game.dropped(game.piece))) {
    ctx.strokeRect(x * size + inset, top(y) + inset, size - 2 * inset, size - 2 * inset);
  }
  ctx.globalAlpha = 1;

  for (const [x, y] of game.cells(game.piece)) drawBlock(ctx, x * size, top(y), size, color);
}

/** Draws pieces centred in equal slots, side by side or stacked depending on the canvas shape. */
export function drawPieces(canvas: HTMLCanvasElement, types: Array<PieceType | null>, dimmed = false) {
  const target = prepare(canvas);
  if (!target) return;
  const { ctx, width, height } = target;
  const horizontal = width > height * 1.5;
  const slotW = horizontal ? width / types.length : width;
  const slotH = horizontal ? height : height / types.length;
  const size = Math.min(slotW / 4.6, slotH / 2.8);
  ctx.globalAlpha = dimmed ? 0.35 : 1;

  types.forEach((type, i) => {
    if (!type) return;
    const cells = ROTATIONS[type][0];
    const xs = cells.map(([x]) => x);
    const ys = cells.map(([, y]) => y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const w = Math.max(...xs) - minX + 1;
    const h = Math.max(...ys) - minY + 1;
    const left = (horizontal ? i * slotW : 0) + (slotW - w * size) / 2;
    const up = (horizontal ? 0 : i * slotH) + (slotH - h * size) / 2;
    for (const [x, y] of cells) {
      drawBlock(ctx, left + (x - minX) * size, up + (y - minY) * size, size, PIECE_COLORS[type]);
    }
  });
}
