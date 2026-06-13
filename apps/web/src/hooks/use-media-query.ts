"use client";

import { useSyncExternalStore } from "react";

// SSR-safe media query read. Returns false on the server (and first client
// render) to avoid hydration mismatches, then the real value once mounted.
// Uses useSyncExternalStore so we never call setState inside an effect.
export function useMediaQuery(query: string): boolean {
  const subscribe = (onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  };
  const getSnapshot = () => window.matchMedia(query).matches;
  const getServerSnapshot = () => false;
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
