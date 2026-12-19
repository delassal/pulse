import type { Metadata } from "next";
import { BreakoutBackdrop } from "@/components/games/breakout/BreakoutBackdrop";
import { BreakoutGame } from "@/components/games/breakout/BreakoutGame";

export const metadata: Metadata = {
  title: "Breakout · Pulse",
  description: "A quick round of Breakout in the browser",
};

export default function BreakoutPage() {
  return (
    <>
      <BreakoutBackdrop />
      <main className="relative z-[1] mx-auto w-full max-w-5xl px-4 py-3 sm:px-6 sm:py-6">
        <BreakoutGame />
      </main>
    </>
  );
}
