import type { Metadata } from "next";
import { TetrisBackdrop } from "@/components/games/tetris/TetrisBackdrop";
import { TetrisGame } from "@/components/games/tetris/TetrisGame";

export const metadata: Metadata = {
  title: "Tetris · Pulse",
  description: "A quick round of Tetris in the browser",
};

export default function TetrisPage() {
  return (
    <>
      <TetrisBackdrop />
      <main className="relative z-[1] mx-auto w-full max-w-5xl px-4 py-3 sm:px-6 sm:py-6">
        <TetrisGame />
      </main>
    </>
  );
}
