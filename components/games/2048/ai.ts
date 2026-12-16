/**
 * Plays 2048 with an expectimax search: max nodes for the own moves, chance nodes for the
 * tile that follows, averaged over every free cell and both values.
 *
 * A board is four 16-bit rows with 4 bits per cell (64 bits in total). A cell holds the
 * exponent of its tile: 0 empty, 1 for 2, 2 for 4, up to 15 for 32768. Everything that
 * depends on a single row comes from tables with one entry per possible row. Vertical moves
 * are searched as horizontal ones on the transposed board; instead of turning it back, the
 * search remembers that the board is `turned`.
 *
 * The rating wants the tiles in order towards the bottom left: the largest one in that
 * corner, the next ones to its right along the bottom row, smaller ones above.
 */

import { FOUR_CHANCE, SIZE, type Tile } from "@/components/games/2048/engine";

const ROWS = 1 << 16;
const MAX_EXPONENT = 15;

/**
 * Weights of the rating, tuned by an evolution strategy over about 100,000 games, for a high
 * score and for the two largest tiles side by side in the bottom left.
 */
const WEIGHTS = {
  free: 1070,
  merges: 1590,
  monotonicity: 24,
  smoothness: 131,
  corner: 4060,
  sum: 33,
  base: 23,
};
const MONOTONICITY_POWER = 3.4;
const SUM_POWER = 3.5;
/** Rating of a board without any move left, far below every other one. */
const LOST = -10_000_000;

/** With this many free cells there is no danger, so one move less ahead is enough. */
const ROOMY = 6;

interface Tables {
  left: Uint16Array;
  right: Uint16Array;
  /** Free cells, merges, smoothness and sum of a row in one number. */
  rating: Float64Array;
  /** Penalty for every step up from left to right, and for every step down. */
  rising: Float64Array;
  falling: Float64Array;
  /** Reward for large tiles in the bottom row. */
  base: Float64Array;
  highest: Uint8Array;
  free: Uint8Array;
}

function slideLeft(cells: number[]) {
  const result: number[] = [];
  let canMerge = false;
  for (const cell of cells) {
    if (!cell) continue;
    if (canMerge && result[result.length - 1] === cell) {
      result[result.length - 1] = Math.min(cell + 1, MAX_EXPONENT);
      canMerge = false;
    } else {
      result.push(cell);
      canMerge = true;
    }
  }
  while (result.length < SIZE) result.push(0);
  return result;
}

const toRow = (cells: number[]) => cells.reduce((row, cell) => (row << 4) | cell, 0);

function buildTables(): Tables {
  const tables: Tables = {
    left: new Uint16Array(ROWS),
    right: new Uint16Array(ROWS),
    rating: new Float64Array(ROWS),
    rising: new Float64Array(ROWS),
    falling: new Float64Array(ROWS),
    base: new Float64Array(ROWS),
    highest: new Uint8Array(ROWS),
    free: new Uint8Array(ROWS),
  };

  for (let row = 0; row < ROWS; row++) {
    const cells = [row >> 12, (row >> 8) & 15, (row >> 4) & 15, row & 15];
    tables.left[row] = toRow(slideLeft(cells));
    tables.right[row] = toRow(slideLeft([...cells].reverse()).reverse());

    const tiles = cells.filter((cell) => cell > 0);
    let merges = 0;
    let roughness = 0;
    for (let i = 1; i < tiles.length; i++) {
      if (tiles[i] === tiles[i - 1]) merges++;
      roughness += Math.abs(tiles[i] - tiles[i - 1]);
    }
    let sum = 0;
    for (const cell of cells) sum += cell ** SUM_POWER;
    for (let i = 1; i < SIZE; i++) {
      const step = cells[i - 1] ** MONOTONICITY_POWER - cells[i] ** MONOTONICITY_POWER;
      if (step > 0) tables.falling[row] += step * WEIGHTS.monotonicity;
      else tables.rising[row] -= step * WEIGHTS.monotonicity;
    }

    tables.free[row] = SIZE - tiles.length;
    tables.highest[row] = Math.max(...cells);
    tables.base[row] = WEIGHTS.base * sum;
    tables.rating[row] =
      WEIGHTS.free * tables.free[row] +
      WEIGHTS.merges * merges -
      WEIGHTS.smoothness * roughness -
      WEIGHTS.sum * sum;
  }
  return tables;
}

// Results of chance nodes. They depend on nothing but board and depth, so they stay valid
// from move to move; a new entry simply replaces the old one in its slot.
const CACHE_BITS = 18;
const CACHE_SIZE = 1 << CACHE_BITS;

/** Picks moves for a board; building one takes a moment because of its tables. */
export class Ai2048 {
  private tables = buildTables();
  private cacheTop = new Int32Array(CACHE_SIZE);
  private cacheBottom = new Int32Array(CACHE_SIZE);
  private cacheKind = new Uint8Array(CACHE_SIZE); // depth and orientation, 0 = empty slot
  private cacheValue = new Float64Array(CACHE_SIZE);

  /** The best direction when looking `depth` own moves ahead, or null without any move. */
  chooseMove(tiles: Tile[], depth: number): [x: number, y: number] | null {
    const cells = Array<number>(SIZE * SIZE).fill(0);
    for (const { x, y, value } of tiles) {
      cells[y * SIZE + x] = Math.min(Math.log2(value), MAX_EXPONENT);
    }
    const line = (first: number, step: number) =>
      toRow([0, 1, 2, 3].map((i) => cells[first + i * step]));
    const rows = [0, 4, 8, 12].map((first) => line(first, 1));
    const columns = [0, 1, 2, 3].map((first) => line(first, 4));

    const free = cells.filter((cell) => cell === 0).length;
    const ahead = Math.max(free >= ROOMY ? depth - 1 : depth, 1);

    const { left, right } = this.tables;
    const options = [
      { direction: [0, 1], lines: columns, table: right, turned: true },
      { direction: [-1, 0], lines: rows, table: left, turned: false },
      { direction: [1, 0], lines: rows, table: right, turned: false },
      { direction: [0, -1], lines: columns, table: left, turned: true },
    ] as const;

    let best: [number, number] | null = null;
    let bestValue = -Infinity;
    for (const { direction, lines, table, turned } of options) {
      const [a, b, c, d] = lines.map((row) => table[row]);
      if (a === lines[0] && b === lines[1] && c === lines[2] && d === lines[3]) continue;
      const value = this.expect(a, b, c, d, turned, ahead - 1);
      if (value > bestValue) {
        bestValue = value;
        best = [direction[0], direction[1]];
      }
    }
    return best;
  }

  /** Chance node: the average over all tiles that can appear, with `depth` own moves to follow. */
  private expect(
    a: number,
    b: number,
    c: number,
    d: number,
    turned: boolean,
    depth: number,
  ): number {
    if (depth === 0) return this.rate(a, b, c, d, turned);

    const top = (a << 16) | b;
    const bottom = (c << 16) | d;
    const kind = depth * 2 + Number(turned);
    const slot =
      (Math.imul(top ^ Math.imul(bottom, 0x9e3779b1), 0x85ebca6b) + Math.imul(kind, 0x2545f491)) >>> (32 - CACHE_BITS);
    if (
      this.cacheKind[slot] === kind &&
      this.cacheTop[slot] === top &&
      this.cacheBottom[slot] === bottom
    ) {
      return this.cacheValue[slot];
    }

    let total = 0;
    let count = 0;
    for (let shift = 0; shift < 16; shift += 4) {
      const mask = 15 << shift;
      const two = 1 << shift;
      const four = 2 << shift;
      if (!(a & mask)) {
        total += (1 - FOUR_CHANCE) * this.search(a | two, b, c, d, turned, depth);
        total += FOUR_CHANCE * this.search(a | four, b, c, d, turned, depth);
        count++;
      }
      if (!(b & mask)) {
        total += (1 - FOUR_CHANCE) * this.search(a, b | two, c, d, turned, depth);
        total += FOUR_CHANCE * this.search(a, b | four, c, d, turned, depth);
        count++;
      }
      if (!(c & mask)) {
        total += (1 - FOUR_CHANCE) * this.search(a, b, c | two, d, turned, depth);
        total += FOUR_CHANCE * this.search(a, b, c | four, d, turned, depth);
        count++;
      }
      if (!(d & mask)) {
        total += (1 - FOUR_CHANCE) * this.search(a, b, c, d | two, turned, depth);
        total += FOUR_CHANCE * this.search(a, b, c, d | four, turned, depth);
        count++;
      }
    }

    const value = total / count;
    this.cacheTop[slot] = top;
    this.cacheBottom[slot] = bottom;
    this.cacheKind[slot] = kind;
    this.cacheValue[slot] = value;
    return value;
  }

  /** Max node: the value of the best own move. */
  private search(
    a: number,
    b: number,
    c: number,
    d: number,
    turned: boolean,
    depth: number,
  ): number {
    const { left, right } = this.tables;
    let best = LOST;

    let a2 = left[a], b2 = left[b], c2 = left[c], d2 = left[d];
    if (a2 !== a || b2 !== b || c2 !== c || d2 !== d) {
      best = Math.max(best, this.expect(a2, b2, c2, d2, turned, depth - 1));
    }
    a2 = right[a]; b2 = right[b]; c2 = right[c]; d2 = right[d];
    if (a2 !== a || b2 !== b || c2 !== c || d2 !== d) {
      best = Math.max(best, this.expect(a2, b2, c2, d2, turned, depth - 1));
    }

    const e = column(a, b, c, d, 12);
    const f = column(a, b, c, d, 8);
    const g = column(a, b, c, d, 4);
    const h = column(a, b, c, d, 0);
    a2 = left[e]; b2 = left[f]; c2 = left[g]; d2 = left[h];
    if (a2 !== e || b2 !== f || c2 !== g || d2 !== h) {
      best = Math.max(best, this.expect(a2, b2, c2, d2, !turned, depth - 1));
    }
    a2 = right[e]; b2 = right[f]; c2 = right[g]; d2 = right[h];
    if (a2 !== e || b2 !== f || c2 !== g || d2 !== h) {
      best = Math.max(best, this.expect(a2, b2, c2, d2, !turned, depth - 1));
    }
    return best;
  }

  private rate(a: number, b: number, c: number, d: number, turned: boolean): number {
    const e = column(a, b, c, d, 12);
    const f = column(a, b, c, d, 8);
    const g = column(a, b, c, d, 4);
    const h = column(a, b, c, d, 0);
    return turned
      ? this.rateUpright(e, f, g, h, a, b, c, d)
      : this.rateUpright(a, b, c, d, e, f, g, h);
  }

  /** Rates a board given as its rows a to d, top first, and its columns e to h, left first. */
  private rateUpright(
    a: number, b: number, c: number, d: number,
    e: number, f: number, g: number, h: number,
  ): number {
    const { rating, rising, falling, highest, base } = this.tables;
    const top = Math.max(highest[a], highest[b], highest[c], highest[d]);

    return (
      rating[a] + rating[b] + rating[c] + rating[d] +
      rating[e] + rating[f] + rating[g] + rating[h] -
      // Rows get smaller to the right, columns larger towards the bottom.
      (rising[a] + rising[b] + rising[c] + rising[d]) -
      (falling[e] + falling[f] + falling[g] + falling[h]) +
      base[d] +
      (d >> 12 === top ? WEIGHTS.corner * top : 0)
    );
  }
}

/** One column of a board as a row; `shift` picks it, 12 is the leftmost. */
function column(a: number, b: number, c: number, d: number, shift: number) {
  return (
    (((a >> shift) & 15) << 12) |
    (((b >> shift) & 15) << 8) |
    (((c >> shift) & 15) << 4) |
    ((d >> shift) & 15)
  );
}
