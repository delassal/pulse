import type { GameState } from "@/components/games/types";

/** The seven classic pieces plus "+", a cross of five blocks that the original game doesn't have. */
export type PieceType = "I" | "J" | "L" | "O" | "S" | "T" | "Z" | "+";
export type Cell = [x: number, y: number];

interface Piece {
  type: PieceType;
  rotation: number;
  x: number;
  y: number;
}

const COLS = 10;
const VISIBLE_ROWS = 20;
export const HIDDEN_ROWS = 2; // pieces spawn in two rows above the visible board

const LOCK_DELAY = 500; // ms until a resting piece is fixed
const MAX_LOCK_RESETS = 15;
const CLEAR_TIME = 200; // ms that full rows flash
const SOFT_DROP_INTERVAL = 40; // ms per row
const LINE_SCORES = [0, 100, 300, 500, 800];
const MIN_QUEUE = 7; // pieces known in advance; more than the preview shows

const SHAPES: Record<PieceType, string[]> = {
  I: ["....", "XXXX", "....", "...."],
  J: ["X..", "XXX", "..."],
  L: ["..X", "XXX", "..."],
  O: ["XX", "XX"],
  S: [".XX", "XX.", "..."],
  T: [".X.", "XXX", "..."],
  Z: ["XX.", ".XX", "..."],
  "+": [".X.", "XXX", ".X."],
};

// Pieces that look the same in every rotation.
const SYMMETRIC: PieceType[] = ["O", "+"];

// Positions to try when rotating (Super Rotation System), y points down.
const KICKS: Record<string, Cell[]> = {
  "01": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "10": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "12": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "21": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "23": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "32": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "30": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "03": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};
const KICKS_I: Record<string, Cell[]> = {
  "01": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "10": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "12": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  "21": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "23": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "32": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "30": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "03": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

// The four occupied cells for each of the four rotations.
function buildRotations(rows: string[]) {
  const size = rows.length;
  let cells: Cell[] = [];
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === "X") cells.push([x, y]);
    });
  });
  const rotations: Cell[][] = [];
  for (let r = 0; r < 4; r++) {
    rotations.push(cells);
    cells = cells.map(([x, y]): Cell => [size - 1 - y, x]);
  }
  return rotations;
}

export const ROTATIONS = Object.fromEntries(
  Object.entries(SHAPES).map(([type, rows]) => [type, buildRotations(rows)]),
) as Record<PieceType, Cell[][]>;

/** Tetris rules without any rendering: board, pieces, rotation, scoring. */
export class Game {
  readonly cols = COLS;
  readonly rows = VISIBLE_ROWS + HIDDEN_ROWS;
  state: GameState = "ready";
  board: Array<Array<PieceType | null>> = [];
  queue: PieceType[] = [];
  piece: Piece | null = null;
  held: PieceType | null = null;
  canHold = true;
  score = 0;
  lines = 0;
  level = 1;
  softDrop = false;
  /** Whether bags contain the cross piece "+". */
  withCross = true;
  clearingRows: number[] = [];
  private clearTimer = 0;
  private fallTimer = 0;
  private lockTimer = 0;
  private lockResets = 0;

  constructor() {
    this.reset();
  }

  private emptyRows(count: number) {
    return Array.from({ length: count }, () => Array<PieceType | null>(this.cols).fill(null));
  }

  reset() {
    this.board = this.emptyRows(this.rows);
    this.queue = [];
    this.piece = null;
    this.held = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.softDrop = false;
    this.clearingRows = [];
    this.clearTimer = 0;
  }

  start() {
    this.reset();
    this.state = "playing";
    this.spawn(this.nextType());
  }

  togglePause() {
    if (this.state === "playing") this.state = "paused";
    else if (this.state === "paused") this.state = "playing";
  }

  // Bag principle: every piece comes once before the next shuffle.
  private fillQueue() {
    while (this.queue.length < MIN_QUEUE) {
      const bag = (Object.keys(SHAPES) as PieceType[]).filter(
        (type) => this.withCross || type !== "+",
      );
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      this.queue.push(...bag);
    }
  }

  /** Switches the cross piece on or off; switched off, it also leaves the queue at once. */
  setCross(on: boolean) {
    if (on === this.withCross) return;
    this.withCross = on;
    if (!on) {
      this.queue = this.queue.filter((type) => type !== "+");
      this.fillQueue();
    }
  }

  private nextType() {
    this.fillQueue();
    const type = this.queue.shift() as PieceType;
    this.fillQueue();
    return type;
  }

  private spawn(type: PieceType) {
    const x = Math.floor((this.cols - SHAPES[type].length) / 2);
    this.piece = { type, rotation: 0, x, y: 0 };
    this.fallTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    if (!this.fits(this.piece)) {
      this.state = "over";
      return;
    }
    this.moveDown();
  }

  cells(piece: Piece) {
    return ROTATIONS[piece.type][piece.rotation].map(([x, y]): Cell => [x + piece.x, y + piece.y]);
  }

  fits(piece: Piece) {
    return this.cells(piece).every(
      ([x, y]) => x >= 0 && x < this.cols && y >= 0 && y < this.rows && !this.board[y][x],
    );
  }

  /** The piece moved straight down as far as it goes. */
  dropped(piece: Piece) {
    const target = { ...piece };
    while (this.fits({ ...target, y: target.y + 1 })) target.y++;
    return target;
  }

  private get activePiece() {
    return this.state === "playing" ? this.piece : null;
  }

  private get fallInterval() {
    const base = Math.max(0.8 - (this.level - 1) * 0.007, 0.1);
    const gravity = Math.pow(base, this.level - 1) * 1000;
    return this.softDrop ? Math.min(gravity, SOFT_DROP_INTERVAL) : gravity;
  }

  private place(candidate: Piece) {
    if (!this.fits(candidate)) return false;
    this.piece = candidate;
    if (this.lockTimer > 0 && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets++;
    }
    return true;
  }

  move(dx: number) {
    const piece = this.activePiece;
    return piece !== null && this.place({ ...piece, x: piece.x + dx });
  }

  rotate(dir: 1 | -1) {
    const piece = this.activePiece;
    if (!piece) return false;
    const { type, rotation, x, y } = piece;
    if (SYMMETRIC.includes(type)) return true;
    const target = (rotation + dir + 4) % 4;
    const kicks = (type === "I" ? KICKS_I : KICKS)[`${rotation}${target}`];
    return kicks.some(([dx, dy]) =>
      this.place({ type, rotation: target, x: x + dx, y: y + dy }),
    );
  }

  private moveDown() {
    if (!this.piece) return false;
    const next = { ...this.piece, y: this.piece.y + 1 };
    if (!this.fits(next)) return false;
    this.piece = next;
    return true;
  }

  hardDrop() {
    const piece = this.activePiece;
    if (!piece) return;
    const target = this.dropped(piece);
    this.score += 2 * (target.y - piece.y);
    this.piece = target;
    this.lock();
  }

  hold() {
    const piece = this.activePiece;
    if (!piece || !this.canHold) return;
    const swap = this.held;
    this.held = piece.type;
    this.spawn(swap || this.nextType());
    this.canHold = false;
  }

  private lock() {
    if (!this.piece) return;
    const cells = this.cells(this.piece);
    for (const [x, y] of cells) this.board[y][x] = this.piece.type;
    this.piece = null;
    this.canHold = true;

    if (cells.every(([, y]) => y < HIDDEN_ROWS)) {
      this.state = "over";
      return;
    }

    this.clearingRows = this.board.flatMap((row, y) => (row.every(Boolean) ? [y] : []));
    if (this.clearingRows.length) this.clearTimer = CLEAR_TIME;
    else this.spawn(this.nextType());
  }

  private finishClear() {
    const count = this.clearingRows.length;
    const kept = this.board.filter((_, y) => !this.clearingRows.includes(y));
    this.board = [...this.emptyRows(count), ...kept];
    this.clearingRows = [];
    this.score += LINE_SCORES[count] * this.level;
    this.lines += count;
    this.level = Math.floor(this.lines / 10) + 1;
    this.spawn(this.nextType());
  }

  update(dt: number) {
    if (this.state !== "playing") return;

    if (this.clearingRows.length) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) this.finishClear();
      return;
    }

    if (this.piece && !this.fits({ ...this.piece, y: this.piece.y + 1 })) {
      this.fallTimer = 0;
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY) this.lock();
      return;
    }

    this.fallTimer += dt;
    const interval = this.fallInterval;
    while (this.fallTimer >= interval && this.moveDown()) {
      this.fallTimer -= interval;
      if (this.softDrop) this.score++;
    }
  }
}
