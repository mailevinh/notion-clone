import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateWorkspaceForm } from "@/components/onboarding/create-workspace-form";

// Post-login landing: sends users with a workspace straight in; first-timers
// create one here.
export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase
    .from("workspace_members")
    .select("workspace_id, created_at")
    .order("created_at", { ascending: true })
    .limit(1);

  if (memberships && memberships.length > 0) {
    redirect(`/w/${memberships[0].workspace_id}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .single();

  const first = (profile?.display_name ?? "My").split(" ")[0];
  const suggestedName = first === "My" ? "My workspace" : `${first}'s workspace`;

  return (
    <main className="flex min-h-svh items-center justify-center px-6">
      <CreateWorkspaceForm userId={user.id} suggestedName={suggestedName} />
    </main>
  );
}
