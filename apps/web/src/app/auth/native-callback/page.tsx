"use client";

import { Suspense, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

// OAuth bounce page for the desktop/mobile shells. The system browser lands
// here after Google/Microsoft; we immediately hand the PKCE code back to the
// app via its notionclone:// deep link (the app holds the code verifier, so
// only the app can complete the exchange).
function NativeCallbackInner() {
  const params = useSearchParams();
  const code = params.get("code");
  const errorDescription = params.get("error_description");

  const deepLink = useMemo(() => {
    if (!code) return null;
    return `notionclone://auth-callback?code=${encodeURIComponent(code)}`;
  }, [code]);

  useEffect(() => {
    if (deepLink) {
      window.location.href = deepLink;
    }
  }, [deepLink]);

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      {deepLink ? (
        <>
          <h1 className="text-xl font-semibold">Returning you to the app…</h1>
          <p className="text-muted-foreground max-w-sm text-sm">
            You can close this tab once the app opens. If nothing happens, click the button
            below.
          </p>
          <Button asChild>
            <a href={deepLink}>Open Notion Clone</a>
          </Button>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold">Sign-in didn&apos;t complete</h1>
          <p className="text-muted-foreground max-w-sm text-sm">
            {errorDescription ?? "No sign-in code was received. Please go back to the app and try again."}
          </p>
        </>
      )}
    </main>
  );
}

export default function NativeCallbackPage() {
  return (
    <Suspense fallback={null}>
      <NativeCallbackInner />
    </Suspense>
  );
}
