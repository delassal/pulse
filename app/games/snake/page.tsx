import type { Metadata } from "next";
import { SnakeGame } from "@/components/games/snake/SnakeGame";

export const metadata: Metadata = {
  title: "Snake · Pulse",
  description: "A quick round of Snake in the browser",
};

export default function SnakePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6 sm:py-6">
      <SnakeGame />
    </main>
  );
}
