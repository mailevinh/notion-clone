import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Join workspace" };

const FRIENDLY_ERRORS: Record<string, string> = {
  "invalid invite": "This invite link doesn't exist — it may have been revoked.",
  "invite expired": "This invite link has expired. Ask your friend for a fresh one.",
  "invite exhausted": "This invite link has reached its usage limit.",
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  }

  const { data: workspaceId, error } = await supabase.rpc("accept_invite", {
    p_token: token,
  });

  if (!error && workspaceId) {
    redirect(`/w/${workspaceId}`);
  }

  const message =
    (error && FRIENDLY_ERRORS[error.message]) ??
    "This invite link could not be used. Ask your friend to send a new one.";

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold">Can&apos;t join workspace</h1>
      <p className="text-muted-foreground max-w-sm">{message}</p>
      <Button asChild>
        <Link href="/onboarding">Go to my workspace</Link>
      </Button>
    </main>
  );
}
