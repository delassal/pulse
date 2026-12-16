"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBestScore } from "@/components/games/best-score";
import { formatScore } from "@/components/games/GameUi";
import type { GameId } from "@/components/games/types";
import { Card } from "@/components/ui/Card";

/** Entry point to a game with its cover picture; the game itself only runs on its page. */
export function GameWidget({
  game,
  title,
  icon,
  children,
}: {
  game: GameId;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const best = useBestScore(game);

  return (
    <Link
      href={`/games/${game}`}
      draggable={false}
      className="group block min-w-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]"
    >
      <Card
        title={title}
        subtitle={best > 0 ? `Best score ${formatScore(best)}` : "No score yet"}
        icon={icon}
      >
        {children}
        <p className="mt-3 text-right text-xs font-medium text-[color:var(--accent)] group-hover:underline">
          Play →
        </p>
      </Card>
    </Link>
  );
}
