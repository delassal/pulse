/** From cool to hot to gold, so that the value shows at a glance. */
const TILE_COLORS: Record<number, string> = {
  2: "#d5deea",
  4: "#aec4de",
  8: "#7fbcd8",
  16: "#62a5e6",
  32: "#7b90ee",
  64: "#9d82e8",
  128: "#c17ddd",
  256: "#e079ba",
  512: "#ee7588",
  1024: "#f2955a",
  2048: "#f2c44d",
};
const BEYOND_COLOR = "#fbe58c";
/** The palest tiles need more contrast to the board in the light theme. */
const LIGHT_TILE_COLORS: Record<number, string> = { 2: "#f8fafd", 4: "#dcebfa" };

export const CELL_COLORS = { light: "#c8d3e1", dark: "rgba(148, 163, 184, 0.1)" };

export const TILE_TEXT_COLOR = "#0d1626";

export function tileColor(value: number, theme: "light" | "dark" = "dark") {
  const light = theme === "light" ? LIGHT_TILE_COLORS[value] : undefined;
  return light ?? TILE_COLORS[value] ?? BEYOND_COLOR;
}
