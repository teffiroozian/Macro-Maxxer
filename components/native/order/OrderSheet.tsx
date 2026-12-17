"use client";
import type { ReactNode } from "react";
import { ContentSheet } from "@/components/native/kit/Sheet";

// Content sheet from the kit (A2.2): title left, Done right.
export default function OrderSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <ContentSheet title={title} onClose={onClose}>{children}</ContentSheet>;
}
