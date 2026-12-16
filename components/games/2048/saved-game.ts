import { SIZE, type SavedGame } from "@/components/games/2048/engine";

// A round can take a while, so it survives leaving the page.
const STORAGE_KEY = "pulse-2048-game";

export function readSavedGame(): SavedGame | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as SavedGame | null;
    const valid =
      Array.isArray(saved?.cells) &&
      saved.cells.length === SIZE * SIZE &&
      saved.cells.every((value) => value === 0 || (value >= 2 && Number.isInteger(Math.log2(value)))) &&
      Number.isFinite(saved.score);
    return valid ? saved : null;
  } catch {
    return null;
  }
}

/** Stores the position, or removes it when the round is over. */
export function storeGame(saved: SavedGame | null) {
  try {
    if (saved) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Without storage access the round ends when the page is left.
  }
}
