"use client";

import Link from "next/link";
import { useBestScore } from "@/components/games/tetris/best-score";
import { TetrisCover } from "@/components/games/tetris/TetrisCover";
import { Card } from "@/components/ui/Card";
import { TetrisIcon } from "@/components/ui/Icons";

/** Entry point to /games/tetris with a still cover picture; the game itself only runs on its page. */
export function TetrisWidget() {
  const best = useBestScore();

  return (
    <Link
      href="/games/tetris"
      draggable={false}
      className="group block min-w-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]"
    >
      <Card
        title="Tetris"
        subtitle={best > 0 ? `Best score ${best.toLocaleString("de-DE")}` : "No score yet"}
        icon={<TetrisIcon className="h-5 w-5" />}
      >
        <TetrisCover className="h-44 rounded-xl sm:h-56" />
        <p className="mt-3 text-right text-xs font-medium text-[color:var(--accent)] group-hover:underline">
          Play →
        </p>
      </Card>
    </Link>
  );
}
