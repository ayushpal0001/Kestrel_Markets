import type { Metadata } from "next";
import { Terminal } from "@/components/terminal/terminal";

export const metadata: Metadata = {
  title: "Demo trading terminal",
  description: "Place simulated Up/Down trades on 46 markets with a live chart, server-locked entry prices and settlement.",
};

export default function TerminalPage() {
  return <Terminal />;
}