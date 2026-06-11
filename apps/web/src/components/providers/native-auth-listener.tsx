"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getPlatform } from "@/lib/auth/platform";
import { handleAuthDeepLink } from "@/lib/auth/native-oauth";

// Mounted once in the root layout. Inside the Tauri/Capacitor shells it
// listens for notionclone:// deep links carrying the OAuth code and finishes
// the sign-in (see lib/auth/native-oauth.ts). No-op on the plain web.
export function NativeAuthListener() {
  const router = useRouter();

  useEffect(() => {
    const platform = getPlatform();
    if (platform === "web") return;

    const onUrl = async (url: string) => {
      if (await handleAuthDeepLink(url)) {
        router.push("/onboarding");
        router.refresh();
      }
    };

    if (platform === "capacitor") {
      const subPromise = window.Capacitor?.Plugins?.App?.addListener(
        "appUrlOpen",
        ({ url }) => void onUrl(url)
      );
      return () => {
        void subPromise?.then((sub) => sub.remove());
      };
    }

    // Tauri: official deep-link plugin. getCurrent() covers the cold-start
    // case where the app was launched BY the deep link.
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void import("@tauri-apps/plugin-deep-link").then(async ({ onOpenUrl, getCurrent }) => {
      try {
        const current = await getCurrent();
        current?.forEach((url) => void onUrl(url));
        const stop = await onOpenUrl((urls) => urls.forEach((url) => void onUrl(url)));
        if (cancelled) stop();
        else unlisten = stop;
      } catch (err) {
        console.error("deep-link listener failed:", err);
      }
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [router]);

  return null;
}
