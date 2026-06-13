"use client";

import { useEffect } from "react";

// Registers the service worker so the app is installable (Add to Home Screen)
// and shows an offline fallback. Registration is a fire-and-forget side effect,
// so it lives in an effect with no state updates.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const register = () =>
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch((err) => console.error("[pwa] service worker registration failed", err));
    window.addEventListener("load", register);
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
