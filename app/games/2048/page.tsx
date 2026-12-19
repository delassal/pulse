import type { Metadata } from "next";
import { Backdrop2048 } from "@/components/games/2048/Backdrop2048";
import { Game2048 } from "@/components/games/2048/Game2048";

export const metadata: Metadata = {
  title: "2048 · Pulse",
  description: "A quick round of 2048 in the browser",
};

export default function Page2048() {
  return (
    <>
      <Backdrop2048 />
      <main className="relative z-[1] mx-auto w-full max-w-5xl px-4 py-3 sm:px-6 sm:py-6">
        <Game2048 />
      </main>
    </>
  );
}
