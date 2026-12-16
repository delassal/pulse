import type { Metadata } from "next";
import { BreakoutGame } from "@/components/games/breakout/BreakoutGame";

export const metadata: Metadata = {
  title: "Breakout · Pulse",
  description: "A quick round of Breakout in the browser",
};

export default function BreakoutPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6 sm:py-6">
      <BreakoutGame />
    </main>
  );
}
