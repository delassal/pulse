"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBestScore } from "@/components/games/best-score";
import { formatScore } from "@/components/games/GameUi";
import type { GameId } from "@/components/games/types";

/**
 * Entry point to a game: only its cover picture, which already shows the name. The game
 * itself only runs on its page; the best score is shown there and read out here.
 */
export function GameWidget({
  game,
  title,
  children,
}: {
  game: GameId;
  title: string;
  children: ReactNode;
}) {
  const best = useBestScore(game); // also syncs the best scores with the server

  return (
    <Link
      href={`/games/${game}`}
      draggable={false}
      aria-label={best > 0 ? `${title}, best score ${formatScore(best)}` : `Play ${title}`}
      className="block min-w-0 rounded-2xl shadow-[var(--shadow)] transition-transform duration-300 ease-out hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--accent)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      {children}
    </Link>
  );
}
