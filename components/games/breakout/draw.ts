import {
  BALL_RADIUS,
  BREAK_TIME,
  BRICKS_TOP,
  BRICK_HEIGHT,
  BRICK_WIDTH,
  DROP_SIZE,
  HEIGHT,
  PADDLE_HEIGHT,
  PADDLE_Y,
  WIDTH,
  type Brick,
  type BreakoutEngine,
  type DropKind,
} from "@/components/games/breakout/engine";
import { prepareCanvas } from "@/components/games/canvas";

/** Colours of the brick rows from top to bottom. */
export const ROW_COLORS = ["#e5635f", "#ee9a4d", "#f0cf5a", "#7cc36a", "#5cc8d7", "#5b7fe0", "#b07ad9", "#e079ba"];

const DROP_COLORS: Record<DropKind, string> = { wide: "#57d7cb", balls: "#f0cf5a", life: "#fb7185" };

function drawBrick(ctx: CanvasRenderingContext2D, brick: Brick) {
  const x = brick.col * BRICK_WIDTH + 1.5;
  const y = BRICKS_TOP + brick.row * BRICK_HEIGHT + 1.5;
  const width = BRICK_WIDTH - 3;
  const height = BRICK_HEIGHT - 3;

  ctx.fillStyle = ROW_COLORS[brick.row % ROW_COLORS.length];
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.fillRect(x + 3, y + 1.5, width - 6, 2);

  if (brick.hits > 1) {
    // Still takes two hits
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x + 0.75, y + 0.75, width - 1.5, height - 1.5, 2.5);
    ctx.stroke();
  }
}

function drawDrop(ctx: CanvasRenderingContext2D, kind: DropKind, x: number, y: number) {
  ctx.fillStyle = DROP_COLORS[kind];
  ctx.beginPath();
  ctx.arc(x, y, DROP_SIZE / 2, 0, 2 * Math.PI);
  ctx.fill();

  ctx.fillStyle = "#08111c";
  ctx.strokeStyle = "#08111c";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "wide") {
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y);
    ctx.moveTo(x - 2.5, y - 2.5);
    ctx.lineTo(x - 5, y);
    ctx.lineTo(x - 2.5, y + 2.5);
    ctx.moveTo(x + 2.5, y - 2.5);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x + 2.5, y + 2.5);
    ctx.stroke();
  } else if (kind === "balls") {
    for (const [dx, dy] of [[0, -2.8], [-3, 2.4], [3, 2.4]]) {
      ctx.moveTo(x + dx + 1.9, y + dy);
      ctx.arc(x + dx, y + dy, 1.9, 0, 2 * Math.PI);
    }
    ctx.fill();
  } else {
    ctx.moveTo(x, y + 4.5);
    ctx.bezierCurveTo(x - 8, y - 1, x - 3.5, y - 6.5, x, y - 2.4);
    ctx.bezierCurveTo(x + 3.5, y - 6.5, x + 8, y - 1, x, y + 4.5);
    ctx.fill();
  }
}

export function drawBreakout(
  canvas: HTMLCanvasElement,
  game: BreakoutEngine,
  { font, launchHint }: { font: string; launchHint: string },
) {
  const target = prepareCanvas(canvas);
  if (!target) return;
  const { ctx, width } = target;
  ctx.scale(width / WIDTH, width / WIDTH);

  game.bricks.forEach((brick) => drawBrick(ctx, brick));

  for (const brick of game.broken) {
    const t = brick.age / BREAK_TIME;
    const x = (brick.col + 0.5) * BRICK_WIDTH;
    const y = BRICKS_TOP + (brick.row + 0.5) * BRICK_HEIGHT;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.translate(x, y);
    ctx.scale(1 + t * 0.35, 1 + t * 0.35);
    ctx.translate(-x, -y);
    drawBrick(ctx, brick);
    ctx.restore();
  }

  game.drops.forEach(({ kind, x, y }) => drawDrop(ctx, kind, x, y));

  for (const ball of game.balls) {
    ball.trail.forEach(({ x, y }, index) => {
      const share = (index + 1) / (ball.trail.length + 1);
      ctx.fillStyle = `rgba(87, 215, 203, ${share * 0.35})`;
      ctx.beginPath();
      ctx.arc(x, y, BALL_RADIUS * share, 0, 2 * Math.PI);
      ctx.fill();
    });
    ctx.fillStyle = "#f4f8fc";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, 2 * Math.PI);
    ctx.fill();
  }

  ctx.fillStyle = "#57d7cb";
  ctx.beginPath();
  ctx.roundRect(
    game.paddleX - game.paddleWidth / 2,
    PADDLE_Y,
    game.paddleWidth,
    PADDLE_HEIGHT,
    PADDLE_HEIGHT / 2,
  );
  ctx.fill();

  if (game.serving && game.state === "playing") {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e5eef8";
    ctx.font = `700 26px ${font}`;
    ctx.fillText(`Level ${game.level}`, WIDTH / 2, HEIGHT * 0.62);
    ctx.fillStyle = "#a0afc2";
    ctx.font = `500 13px ${font}`;
    ctx.fillText(launchHint, WIDTH / 2, HEIGHT * 0.62 + 26);
  }
}
