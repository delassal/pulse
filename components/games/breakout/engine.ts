import { COLS, levelRows } from "@/components/games/breakout/levels";
import type { GameState } from "@/components/games/types";

// The board in its own units; the drawing scales them.
export const WIDTH = 360;
export const HEIGHT = 480;

export const BRICK_WIDTH = WIDTH / COLS;
export const BRICK_HEIGHT = 18;
export const BRICKS_TOP = 42;

export const BALL_RADIUS = 5.5;
export const PADDLE_Y = HEIGHT - 34;
export const PADDLE_HEIGHT = 10;
const PADDLE_WIDTH = 66;
const WIDE_PADDLE_WIDTH = 108;
const PADDLE_SPEED = 430; // units per second, with the keyboard

const BASE_SPEED = 300; // ball, units per second
const LEVEL_SPEEDUP = 20;
const BRICK_SPEEDUP = 1; // per brick, within a level
const MAX_SPEED = 480;
const MAX_STEP = 3; // units a ball moves between two collision checks
const MAX_ANGLE = Math.PI / 3; // from straight up, at the edge of the paddle
const MIN_RISE = 0.22; // keeps balls from going back and forth sideways forever

const START_LIVES = 3;
const MAX_LIVES = 5;
const BRICK_SCORE = 10; // per hit a brick takes, times the level
const DROP_CHANCE = 0.15;
const DROP_SPEED = 115;
export const DROP_SIZE = 18;
const WIDE_TIME = 12_000; // ms
const MAX_BALLS = 9;
const TRAIL_LENGTH = 9;
export const BREAK_TIME = 220; // ms a broken brick takes to vanish

export type DropKind = "wide" | "balls" | "life";

export interface Brick {
  col: number;
  row: number;
  hits: number;
}

interface Ball {
  x: number;
  y: number;
  /** Direction, length 1. */
  dx: number;
  dy: number;
  /** Earlier positions, oldest first. */
  trail: Array<{ x: number; y: number }>;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Breakout rules without any rendering. */
export class BreakoutEngine {
  state: GameState = "ready";
  score = 0;
  level = 1;
  lives = START_LIVES;
  bricks: Brick[] = [];
  /** Bricks that have just been broken, with the ms since then. */
  broken: Array<Brick & { age: number }> = [];
  balls: Ball[] = [];
  drops: Array<{ kind: DropKind; x: number; y: number }> = [];
  paddleX = WIDTH / 2;
  paddleWidth = PADDLE_WIDTH;
  /** -1, 0 or 1 while the paddle is moved with the keyboard. */
  paddleDirection = 0;
  /** The ball rests on the paddle until it is launched. */
  serving = true;
  private wideTime = 0;
  private brokenInLevel = 0;

  constructor() {
    this.loadLevel();
  }

  start() {
    this.score = 0;
    this.level = 1;
    this.lives = START_LIVES;
    this.paddleX = WIDTH / 2;
    this.loadLevel();
    this.state = "playing";
  }

  togglePause() {
    if (this.state === "playing") this.state = "paused";
    else if (this.state === "paused") this.state = "playing";
  }

  private loadLevel() {
    this.bricks = levelRows(this.level).flatMap((hits, row) =>
      hits.flatMap((count, col) => (count ? [{ col, row, hits: count }] : [])),
    );
    this.broken = [];
    this.brokenInLevel = 0;
    this.serve();
  }

  private serve() {
    this.serving = true;
    this.drops = [];
    this.wideTime = 0;
    this.balls = [{ x: this.paddleX, y: PADDLE_Y - BALL_RADIUS, dx: 0, dy: -1, trail: [] }];
  }

  launch() {
    if (this.state !== "playing" || !this.serving) return;
    this.serving = false;
    const angle = (Math.random() - 0.5) * 0.8;
    this.balls[0].dx = Math.sin(angle);
    this.balls[0].dy = -Math.cos(angle);
  }

  movePaddleTo(x: number) {
    if (this.state !== "playing") return;
    this.paddleX = clamp(x, this.paddleWidth / 2, WIDTH - this.paddleWidth / 2);
  }

  private get speed() {
    return Math.min(
      BASE_SPEED + (this.level - 1) * LEVEL_SPEEDUP + this.brokenInLevel * BRICK_SPEEDUP,
      MAX_SPEED,
    );
  }

  /** The brick a ball at this position touches. */
  private brickAt(x: number, y: number) {
    return this.bricks.find(({ col, row }) => {
      const left = col * BRICK_WIDTH;
      const top = BRICKS_TOP + row * BRICK_HEIGHT;
      const nearX = clamp(x, left, left + BRICK_WIDTH);
      const nearY = clamp(y, top, top + BRICK_HEIGHT);
      return (x - nearX) ** 2 + (y - nearY) ** 2 < BALL_RADIUS ** 2;
    });
  }

  private hit(brick: Brick) {
    this.score += BRICK_SCORE * this.level;
    brick.hits--;
    if (brick.hits > 0) return;

    this.bricks = this.bricks.filter((other) => other !== brick);
    this.broken.push({ ...brick, age: 0 });
    this.brokenInLevel++;

    if (Math.random() < DROP_CHANCE) {
      const roll = Math.random();
      this.drops.push({
        kind: roll < 0.45 ? "wide" : roll < 0.9 ? "balls" : "life",
        x: (brick.col + 0.5) * BRICK_WIDTH,
        y: BRICKS_TOP + (brick.row + 0.5) * BRICK_HEIGHT,
      });
    }
  }

  private collect(kind: DropKind) {
    if (kind === "wide") {
      this.wideTime = WIDE_TIME;
    } else if (kind === "life") {
      this.lives = Math.min(this.lives + 1, MAX_LIVES);
    } else {
      const extra = this.balls.flatMap((ball) =>
        [-0.45, 0.45].map((turn) => ({
          ...ball,
          dx: ball.dx * Math.cos(turn) - ball.dy * Math.sin(turn),
          dy: ball.dx * Math.sin(turn) + ball.dy * Math.cos(turn),
          trail: [],
        })),
      );
      this.balls = [...this.balls, ...extra].slice(0, MAX_BALLS);
      this.balls.forEach((ball) => this.straighten(ball));
    }
  }

  /** Gives a ball that flies almost sideways a minimum of up or down. */
  private straighten(ball: Ball) {
    if (Math.abs(ball.dy) >= MIN_RISE) return;
    ball.dy = ball.dy < 0 ? -MIN_RISE : MIN_RISE;
    ball.dx = Math.sign(ball.dx || 1) * Math.sqrt(1 - MIN_RISE ** 2);
  }

  /** Moves a ball by a small distance and lets it bounce; false once it has left the board. */
  private moveBall(ball: Ball, distance: number) {
    // One axis after the other, so that the side a brick is hit from is clear.
    const x = ball.x + ball.dx * distance;
    const besideBrick = this.brickAt(x, ball.y);
    if (besideBrick) this.hit(besideBrick);
    if (besideBrick || x < BALL_RADIUS || x > WIDTH - BALL_RADIUS) {
      ball.dx = besideBrick ? -ball.dx : x < BALL_RADIUS ? Math.abs(ball.dx) : -Math.abs(ball.dx);
      this.straighten(ball);
    } else {
      ball.x = x;
    }

    const y = ball.y + ball.dy * distance;
    const overBrick = this.brickAt(ball.x, y);
    if (overBrick) this.hit(overBrick);
    if (overBrick || y < BALL_RADIUS) {
      ball.dy = overBrick ? -ball.dy : Math.abs(ball.dy);
      this.straighten(ball);
    } else {
      ball.y = y;
    }

    const reach = this.paddleWidth / 2 + BALL_RADIUS;
    const offset = ball.x - this.paddleX;
    if (
      ball.dy > 0 &&
      ball.y + BALL_RADIUS >= PADDLE_Y &&
      ball.y < PADDLE_Y + PADDLE_HEIGHT &&
      Math.abs(offset) <= reach
    ) {
      // Where the ball lands on the paddle decides where it goes.
      const angle = (offset / reach) * MAX_ANGLE;
      ball.dx = Math.sin(angle);
      ball.dy = -Math.cos(angle);
      ball.y = PADDLE_Y - BALL_RADIUS;
    }

    return ball.y - BALL_RADIUS < HEIGHT;
  }

  update(dt: number) {
    if (this.state !== "playing") return;
    const seconds = dt / 1000;

    this.broken = this.broken.flatMap((brick) =>
      brick.age + dt < BREAK_TIME ? [{ ...brick, age: brick.age + dt }] : [],
    );

    this.wideTime = Math.max(this.wideTime - dt, 0);
    const width = this.wideTime > 0 ? WIDE_PADDLE_WIDTH : PADDLE_WIDTH;
    this.paddleWidth += (width - this.paddleWidth) * Math.min(seconds * 12, 1);
    this.movePaddleTo(this.paddleX + this.paddleDirection * PADDLE_SPEED * seconds);

    if (this.serving) {
      this.balls[0].x = this.paddleX;
      return;
    }

    const steps = Math.ceil((this.speed * seconds) / MAX_STEP);
    const distance = (this.speed * seconds) / steps;
    this.balls = this.balls.filter((ball) => {
      ball.trail = [...ball.trail, { x: ball.x, y: ball.y }].slice(-TRAIL_LENGTH);
      for (let step = 0; step < steps; step++) {
        if (!this.moveBall(ball, distance)) return false;
      }
      return true;
    });

    const caught: DropKind[] = [];
    this.drops = this.drops.filter((drop) => {
      drop.y += DROP_SPEED * seconds;
      const onPaddle =
        Math.abs(drop.y - (PADDLE_Y + PADDLE_HEIGHT / 2)) < (DROP_SIZE + PADDLE_HEIGHT) / 2 &&
        Math.abs(drop.x - this.paddleX) < (DROP_SIZE + this.paddleWidth) / 2;
      if (onPaddle) caught.push(drop.kind);
      return !onPaddle && drop.y < HEIGHT + DROP_SIZE;
    });
    caught.forEach((kind) => this.collect(kind));

    if (this.bricks.length === 0) {
      this.level++;
      this.loadLevel();
    } else if (this.balls.length === 0) {
      this.lives--;
      if (this.lives === 0) this.state = "over";
      else this.serve();
    }
  }
}
