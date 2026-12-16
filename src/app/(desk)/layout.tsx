"use client";
import { DeskProvider } from "@/lib/store";
import { SheetProvider } from "@/components/sheet";
import { Shell } from "@/components/shell";

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return <DeskProvider><SheetProvider><Shell>{children}</Shell></SheetProvider></DeskProvider>;
}
