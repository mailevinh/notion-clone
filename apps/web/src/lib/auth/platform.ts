// Detects which shell the (single, hosted) web app is currently running in.
// The Tauri and Capacitor wrappers both load the same hosted URL; native
// behavior (system-browser OAuth, deep links) branches on this.

export type AppPlatform = "web" | "tauri" | "capacitor";

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Browser?: {
      open: (opts: { url: string }) => Promise<void>;
      close: () => Promise<void>;
    };
    App?: {
      addListener: (
        event: "appUrlOpen",
        cb: (data: { url: string }) => void
      ) => Promise<{ remove: () => void }>;
    };
  };
};

declare global {
  interface Window {
    Capacitor?: CapacitorGlobal;
    __TAURI_INTERNALS__?: unknown;
  }
}

export function getPlatform(): AppPlatform {
  if (typeof window === "undefined") return "web";
  if (window.__TAURI_INTERNALS__ !== undefined || navigator.userAgent.includes("NotionCloneTauri")) {
    return "tauri";
  }
  if (window.Capacitor?.isNativePlatform?.()) {
    return "capacitor";
  }
  return "web";
}

export function isNativeShell(): boolean {
  return getPlatform() !== "web";
}
