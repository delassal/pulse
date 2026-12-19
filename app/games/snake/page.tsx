import type { Metadata } from "next";
import { SnakeBackdrop } from "@/components/games/snake/SnakeBackdrop";
import { SnakeGame } from "@/components/games/snake/SnakeGame";

export const metadata: Metadata = {
  title: "Snake · Pulse",
  description: "A quick round of Snake in the browser",
};

export default function SnakePage() {
  return (
    <>
      <SnakeBackdrop />
      <main className="relative z-[1] mx-auto w-full max-w-5xl px-4 py-3 sm:px-6 sm:py-6">
        <SnakeGame />
      </main>
    </>
  );
}
