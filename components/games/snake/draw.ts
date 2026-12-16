import { prepareCanvas } from "@/components/games/canvas";
import { BONUS_TIME, GRID, type Cell, type SnakeGame } from "@/components/games/snake/engine";

type Rgb = [number, number, number];

const HEAD: Rgb = [110, 231, 160];
const TAIL: Rgb = [28, 122, 128];
const DEAD_HEAD: Rgb = [251, 113, 133];
const DEAD_TAIL: Rgb = [110, 50, 72];
const PARTS = 5;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Cell, b: Cell, t: number): Cell => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
const mixColor = (a: Rgb, b: Rgb, t: number) =>
  `rgb(${a.map((value, i) => Math.round(mix(value, b[i], t))).join(" ")})`;

function drawApple(ctx: CanvasRenderingContext2D, cell: Cell, size: number, scale: number, golden: boolean) {
  const x = (cell.x + 0.5) * size;
  const y = (cell.y + 0.54) * size;
  const r = size * 0.34 * scale;
  if (r <= 0) return;

  ctx.fillStyle = golden ? "#f0cf5a" : "#e5635f";
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y, r * 0.8, 0, 2 * Math.PI);
  ctx.arc(x + r * 0.3, y, r * 0.8, 0, 2 * Math.PI);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.arc(x - r * 0.5, y - r * 0.28, r * 0.2, 0, 2 * Math.PI);
  ctx.fill();

  ctx.strokeStyle = "#8a6a4a";
  ctx.lineWidth = Math.max(r * 0.2, 1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.6);
  ctx.lineTo(x + r * 0.1, y - r * 1.15);
  ctx.stroke();

  ctx.fillStyle = "#7cc36a";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.5, y - r * 1.02, r * 0.4, r * 0.2, -0.5, 0, 2 * Math.PI);
  ctx.fill();
}

/** Moves cells by whole boards so that each one is next to the one before, also across the edge. */
function unwrap(cells: Cell[]) {
  const near = (value: number, previous: number) =>
    value - GRID * Math.round((value - previous) / GRID);
  const result = [cells[0]];
  for (const cell of cells.slice(1)) {
    const previous = result[result.length - 1];
    result.push({ x: near(cell.x, previous.x), y: near(cell.y, previous.y) });
  }
  return result;
}

function drawSnake(ctx: CanvasRenderingContext2D, game: SnakeGame, size: number) {
  const { leftCell, progress } = game;
  const path = unwrap(leftCell ? [...game.snake, leftCell] : game.snake);
  const snake = path.slice(0, game.snake.length);
  const dead = game.state === "over";
  const angle = Math.atan2(snake[0].y - snake[1].y, snake[0].x - snake[1].x);

  const head = game.moved ? between(snake[1], snake[0], progress) : snake[0];
  const points = [head, ...snake.slice(1)];
  if (leftCell) points.push(between(path[path.length - 1], snake[snake.length - 1], progress));

  // Parts beyond an edge show on the opposite side, so the snake is drawn once per board it touches.
  const boards = (values: number[]) => {
    const first = Math.floor((Math.min(...values) - 0.5) / GRID);
    const last = Math.floor((Math.max(...values) + 1.5) / GRID);
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  };
  for (const boardX of boards(points.map(({ x }) => x))) {
    for (const boardY of boards(points.map(({ y }) => y))) {
      ctx.save();
      ctx.translate(-boardX * GRID * size, -boardY * GRID * size);
      drawBody(ctx, points, angle, size, dead);
      ctx.restore();
    }
  }
}

/** Draws the snake along the points, head first and looking in the direction of `angle`. */
function drawBody(
  ctx: CanvasRenderingContext2D,
  points: Cell[],
  angle: number,
  size: number,
  dead: boolean,
) {
  const [headColor, tailColor] = dead ? [DEAD_HEAD, DEAD_TAIL] : [HEAD, TAIL];
  const head = points[0];

  const centre = (cell: Cell) => [(cell.x + 0.5) * size, (cell.y + 0.5) * size] as const;
  const last = points.length - 1;
  ctx.lineCap = "round";
  // Each cell in short pieces from tail to head, so that width and colour change smoothly.
  for (let i = last; i > 0; i--) {
    for (let part = 0; part < PARTS; part++) {
      const fromTail = last - i + part / PARTS;
      ctx.strokeStyle = mixColor(tailColor, headColor, fromTail / last);
      ctx.lineWidth = size * mix(0.3, 0.74, Math.min(fromTail / 3, 1));
      ctx.beginPath();
      ctx.moveTo(...centre(between(points[i], points[i - 1], part / PARTS)));
      ctx.lineTo(...centre(between(points[i], points[i - 1], (part + 1) / PARTS)));
      ctx.stroke();
    }
  }

  const [headX, headY] = centre(head);
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(angle); // from here on the snake looks along x

  ctx.fillStyle = mixColor(headColor, headColor, 1);
  ctx.beginPath();
  ctx.ellipse(size * 0.06, 0, size * 0.5, size * 0.43, 0, 0, 2 * Math.PI);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(size * 0.16, side * size * 0.2, size * 0.14, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#08111c";
    ctx.beginPath();
    ctx.arc(size * 0.21, side * size * 0.2, size * 0.075, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSnakeGame(canvas: HTMLCanvasElement, game: SnakeGame, now: number) {
  const target = prepareCanvas(canvas);
  if (!target) return;
  const { ctx, width } = target;
  const size = width / GRID;

  ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
  for (let y = 0; y < GRID; y++) {
    for (let x = y % 2; x < GRID; x += 2) ctx.fillRect(x * size, y * size, size, size);
  }

  const pulse = 1 + Math.sin(now / 260) * 0.06;
  if (game.apple) drawApple(ctx, game.apple, size, pulse, false);
  if (game.bonus) {
    drawApple(ctx, game.bonus, size, pulse * 1.1, true);
    // Ring that runs out with the time left
    ctx.strokeStyle = "rgba(240, 207, 90, 0.8)";
    ctx.lineWidth = Math.max(size * 0.07, 1.5);
    ctx.beginPath();
    ctx.arc(
      (game.bonus.x + 0.5) * size,
      (game.bonus.y + 0.5) * size,
      size * 0.62,
      -Math.PI / 2,
      -Math.PI / 2 + 2 * Math.PI * (game.bonusTime / BONUS_TIME),
    );
    ctx.stroke();
  }
  if (game.eaten) drawApple(ctx, game.eaten.cell, size, 1 - game.progress, game.eaten.golden);

  drawSnake(ctx, game, size);
}
