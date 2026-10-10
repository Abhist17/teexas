"use client";

import { useEffect, useState } from "react";

/** Table felt colours, chosen per player and kept in this browser. */
export type FeltColor = "green" | "navy" | "red";
export const FELTS: FeltColor[] = ["green", "navy", "red"];
export const FELT_SWATCH: Record<FeltColor, string> = { green: "#17543f", navy: "#1e3b66", red: "#7a2520" };

const KEY = "teexas:felt";
const listeners = new Set<(f: FeltColor) => void>();

const read = (): FeltColor => {
  try {
    const v = window.localStorage.getItem(KEY) as FeltColor | null;
    return v && FELTS.includes(v) ? v : "green";
  } catch {
    return "green";
  }
};

/** The chosen felt and a function that switches to the next one (every table on the page follows). */
export function useFelt(): [FeltColor, () => void] {
  const [felt, setFelt] = useState<FeltColor>("green");
  useEffect(() => {
    setFelt(read());
    listeners.add(setFelt);
    return () => {
      listeners.delete(setFelt);
    };
  }, []);
  const next = () => {
    const f = FELTS[(FELTS.indexOf(read()) + 1) % FELTS.length];
    try {
      window.localStorage.setItem(KEY, f);
    } catch {}
    listeners.forEach((l) => l(f));
  };
  return [felt, next];
}
