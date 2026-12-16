import type { GameState } from "@/components/games/types";

export interface Cell {
  x: number;
  y: number;
}

export const GRID = 17; // cells per side
export const START_LENGTH = 4;

const SLOWEST_STEP = 150; // ms per cell
const FASTEST_STEP = 75;
const SPEEDUP = 2; // ms less per apple

const APPLE_GROWTH = 1; // cells
const BONUS_GROWTH = 5;
const BONUS_EVERY = 5; // apples
export const BONUS_TIME = 6000; // ms a golden apple stays

const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

/** Snake rules without any rendering. */
export class SnakeGame {
  state: GameState = "ready";
  /** Head first. */
  snake: Cell[] = [];
  /** False until the first step of a round. */
  moved = false;
  /** Cell the tail has just left, or null if the snake grew in the last step. */
  leftCell: Cell | null = null;
  apple: Cell | null = null;
  bonus: Cell | null = null;
  bonusTime = 0;
  /** What the head is just reaching, so that it can be drawn until it is there. */
  eaten: { cell: Cell; golden: boolean } | null = null;
  private apples = 0;
  private growth = 0; // cells still to grow, one per step
  private direction: Cell = { x: 1, y: 0 };
  private turns: Cell[] = [];
  private stepTimer = 0;

  constructor() {
    this.reset();
  }

  private reset() {
    const y = Math.floor(GRID / 2);
    this.snake = Array.from({ length: START_LENGTH }, (_, i) => ({ x: START_LENGTH + 1 - i, y }));
    this.moved = false;
    this.leftCell = null;
    this.apple = { x: GRID - 5, y };
    this.bonus = null;
    this.bonusTime = 0;
    this.eaten = null;
    this.apples = 0;
    this.growth = 0;
    this.direction = { x: 1, y: 0 };
    this.turns = [];
    this.stepTimer = 0;
  }

  start() {
    this.reset();
    this.state = "playing";
  }

  togglePause() {
    if (this.state === "playing") this.state = "paused";
    else if (this.state === "paused") this.state = "playing";
  }

  /** Queues a turn, so that two quick key presses both count. */
  turn(x: number, y: number) {
    if (this.state !== "playing" || this.turns.length >= 2) return;
    const current = this.turns[this.turns.length - 1] ?? this.direction;
    // Neither straight on nor back into the own neck.
    if ((x !== 0) === (current.x !== 0)) return;
    this.turns.push({ x, y });
  }

  /** The score is simply the length of the snake. */
  get score() {
    return this.snake.length;
  }

  private get stepTime() {
    return Math.max(SLOWEST_STEP - this.apples * SPEEDUP, FASTEST_STEP);
  }

  /** How far the snake is between the last cell and the current one, from 0 to 1. */
  get progress() {
    return Math.min(this.stepTimer / this.stepTime, 1);
  }

  private randomFreeCell() {
    const taken = [...this.snake, this.apple, this.bonus];
    const free: Cell[] = [];
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if (!taken.some((cell) => cell && same(cell, { x, y }))) free.push({ x, y });
      }
    }
    return free[Math.floor(Math.random() * free.length)] ?? null;
  }

  private step() {
    this.direction = this.turns.shift() ?? this.direction;
    // Leaving the board on one side leads back in on the other.
    const head = {
      x: (this.snake[0].x + this.direction.x + GRID) % GRID,
      y: (this.snake[0].y + this.direction.y + GRID) % GRID,
    };
    const eatsApple = this.apple !== null && same(head, this.apple);
    const eatsBonus = this.bonus !== null && same(head, this.bonus);
    if (eatsApple) this.growth += APPLE_GROWTH;
    if (eatsBonus) this.growth += BONUS_GROWTH;
    const grows = this.growth > 0;
    // The tail moves on in the same step, so its cell is free unless the snake grows.
    const body = grows ? this.snake : this.snake.slice(0, -1);

    if (body.some((cell) => same(cell, head))) {
      this.state = "over";
      return false;
    }

    if (grows) this.growth--;
    this.moved = true;
    this.leftCell = grows ? null : this.snake[this.snake.length - 1];
    this.snake = [head, ...body];
    this.eaten = null;

    if (eatsApple) {
      this.eaten = { cell: head, golden: false };
      this.apples++;
      this.apple = null;
      this.apple = this.randomFreeCell();
      if (!this.apple) {
        this.state = "over"; // the board is full
        return false;
      }
      if (this.apples % BONUS_EVERY === 0) {
        this.bonus = this.randomFreeCell();
        this.bonusTime = BONUS_TIME;
      }
    } else if (eatsBonus) {
      this.eaten = { cell: head, golden: true };
      this.bonus = null;
    }
    return true;
  }

  update(dt: number) {
    if (this.state !== "playing") return;

    if (this.bonus) {
      this.bonusTime -= dt;
      if (this.bonusTime <= 0) this.bonus = null;
    }

    this.stepTimer += dt;
    while (this.stepTimer >= this.stepTime) {
      const overshoot = this.stepTimer - this.stepTime;
      if (!this.step()) return; // keeps the timer, so the head stays where it hit
      this.stepTimer = overshoot;
    }
  }
}
