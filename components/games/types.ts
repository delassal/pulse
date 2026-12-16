export type GameId = "tetris" | "snake" | "2048" | "breakout";

/** "won" is a stop the player can go on from; "over" ends the round. */
export type GameState = "ready" | "playing" | "paused" | "won" | "over";
