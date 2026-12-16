import type { GameState } from "@/components/games/types";

export const SIZE = 4; // cells per side
export const GOAL = 2048;
export const FOUR_CHANCE = 0.1; // share of new tiles that are a 4

export interface Tile {
  value: number;
  x: number;
  y: number;
}

interface MovedTile extends Tile {
  fromX: number;
  fromY: number;
}

/** A position to go on from later: tile values row by row, 0 for empty cells. */
export interface SavedGame {
  cells: number[];
  score: number;
  reachedGoal: boolean;
  /** The AI has played in this round. */
  assisted?: boolean;
}

/** 2048 rules without any rendering. */
export class Engine2048 {
  state: GameState = "ready";
  score = 0;
  /** Tiles on the board, and how each of them came about in the last move. */
  tiles: Array<Tile & { origin: "kept" | "merged" | "new" }> = [];
  /** Every tile from before the last move on its way, to be drawn while it slides. */
  moved: MovedTile[] = [];
  /** Goes up with every change of the board, so that the drawing knows when to animate. */
  turn = 0;
  /** The AI has played in this round, so it is no score of the player. */
  assisted = false;
  private reachedGoal = false;

  get highest() {
    return Math.max(0, ...this.tiles.map((tile) => tile.value));
  }

  start() {
    this.tiles = [];
    this.moved = [];
    this.score = 0;
    this.reachedGoal = false;
    this.assisted = false;
    this.addTile();
    this.addTile();
    this.turn++;
    this.state = "playing";
  }

  /** There is no clock to pause: this only goes on after a restored or a won game. */
  togglePause() {
    if (this.state !== "paused" && this.state !== "won") return;
    // The winning tile can also be the one after which nothing moves any more.
    this.state = this.canMove() ? "playing" : "over";
  }

  save(): SavedGame {
    const cells = Array<number>(SIZE * SIZE).fill(0);
    for (const { x, y, value } of this.tiles) cells[y * SIZE + x] = value;
    return {
      cells,
      score: this.score,
      reachedGoal: this.reachedGoal,
      assisted: this.assisted,
    };
  }

  restore({ cells, score, reachedGoal, assisted = false }: SavedGame) {
    this.tiles = cells.flatMap((value, index) =>
      value ? [{ value, x: index % SIZE, y: Math.floor(index / SIZE), origin: "kept" as const }] : [],
    );
    this.moved = [];
    this.score = score;
    this.reachedGoal = reachedGoal;
    this.assisted = assisted;
    this.state = "paused";
  }

  private addTile() {
    const free: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (!this.tiles.some((tile) => tile.x === x && tile.y === y)) free.push({ x, y });
      }
    }
    if (!free.length) return;
    const cell = free[Math.floor(Math.random() * free.length)];
    this.tiles.push({ ...cell, value: Math.random() < FOUR_CHANCE ? 4 : 2, origin: "new" });
  }

  /** Slides all tiles in a direction; false if nothing can move there. */
  move(dx: number, dy: number) {
    if (this.state !== "playing") return false;

    const tiles: typeof this.tiles = [];
    const moved: MovedTile[] = [];
    let gained = 0;

    for (let line = 0; line < SIZE; line++) {
      // The line's tiles, starting at the side they slide to.
      const inLine = this.tiles
        .filter((tile) => (dx ? tile.y : tile.x) === line)
        .sort((a, b) => (dx ? (b.x - a.x) * dx : (b.y - a.y) * dy));

      const placed: typeof this.tiles = [];
      for (const tile of inLine) {
        const last = placed[placed.length - 1];
        const merges = last !== undefined && last.origin === "kept" && last.value === tile.value;
        const offset = merges ? placed.length - 1 : placed.length;
        const position = dx + dy > 0 ? SIZE - 1 - offset : offset;
        const target = dx ? { x: position, y: line } : { x: line, y: position };

        moved.push({ value: tile.value, fromX: tile.x, fromY: tile.y, ...target });
        if (merges) {
          last.value *= 2;
          last.origin = "merged";
          gained += last.value;
        } else {
          placed.push({ ...target, value: tile.value, origin: "kept" });
        }
      }
      tiles.push(...placed);
    }

    if (moved.every((tile) => tile.x === tile.fromX && tile.y === tile.fromY)) return false;

    this.tiles = tiles;
    this.moved = moved;
    this.score += gained;
    this.addTile();
    this.turn++;

    if (!this.reachedGoal && this.highest >= GOAL) {
      this.reachedGoal = true;
      this.state = "won";
    } else if (!this.canMove()) {
      this.state = "over";
    }
    return true;
  }

  private canMove() {
    if (this.tiles.length < SIZE * SIZE) return true;
    return this.tiles.some((tile) =>
      this.tiles.some(
        (other) =>
          other.value === tile.value &&
          Math.abs(other.x - tile.x) + Math.abs(other.y - tile.y) === 1,
      ),
    );
  }
}
