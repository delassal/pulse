export type { GameId } from "@/types";

/** "won" is a stop the player can go on from; "over" ends the round. */
export type GameState = "ready" | "playing" | "paused" | "won" | "over";
