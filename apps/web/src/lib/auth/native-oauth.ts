import { createClient } from "@/lib/supabase/client";
import { getPlatform, type AppPlatform } from "@/lib/auth/platform";

export type OAuthProvider = "google" | "azure";

// Google (and increasingly Microsoft) refuse OAuth inside embedded webviews
// ("disallowed_useragent"), so inside the Tauri/Capacitor shells the flow is:
//   1. signInWithOAuth(skipBrowserRedirect) -> authorize URL (PKCE verifier
//      stays in THIS webview's storage)
//   2. open the URL in the real system browser
//   3. provider -> Supabase callback -> hosted /auth/native-callback page
//   4. that page deep-links notionclone://auth-callback?code=... back here
//   5. NativeAuthListener exchanges the code in-app (where the verifier lives)
export async function signInWithProvider(provider: OAuthProvider, next?: string) {
  const supabase = createClient();
  const platform = getPlatform();
  const origin = window.location.origin;
  const safeNext = next && next.startsWith("/") ? next : "/onboarding";
  // Azure: 'common' tenant is configured server-side; these scopes make the
  // email claim available so Supabase can link identities.
  const scopes = provider === "azure" ? "openid profile email" : undefined;

  if (platform === "web") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        scopes,
      },
    });
    if (error) throw error;
    return;
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${origin}/auth/native-callback`,
      skipBrowserRedirect: true,
      scopes,
    },
  });
  if (error) throw error;
  if (!data?.url) throw new Error("No authorization URL returned");
  await openInSystemBrowser(data.url, platform);
}

async function openInSystemBrowser(url: string, platform: AppPlatform) {
  if (platform === "tauri") {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
    return;
  }
  if (platform === "capacitor") {
    const browser = window.Capacitor?.Plugins?.Browser;
    if (!browser) throw new Error("Capacitor Browser plugin unavailable");
    await browser.open({ url });
    return;
  }
  window.location.assign(url);
}

// Handles notionclone://auth-callback?code=... — returns true if a session
// was established.
export async function handleAuthDeepLink(url: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "notionclone:" || !url.includes("auth-callback")) {
    return false;
  }
  const code = parsed.searchParams.get("code");
  if (!code) return false;

  const supabase = createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("OAuth code exchange failed:", error.message);
    return false;
  }

  // Close the Custom Tab / SFSafariViewController if one is still open
  // (Android Custom Tabs usually dismiss themselves; ignore failures).
  try {
    await window.Capacitor?.Plugins?.Browser?.close();
  } catch {
    /* not supported on this platform */
  }
  return true;
}
