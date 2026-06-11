import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { WorkspaceShell } from "@/components/sidebar/workspace-shell";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS hides workspaces the user is not a member of, so a null row covers
  // both "doesn't exist" and "no access".
  const { data: workspace } = await supabase
    .from("workspaces")
    .select("id, name, icon, owner_id")
    .eq("id", workspaceId)
    .maybeSingle();
  if (!workspace) redirect("/onboarding");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", user.id)
    .single();

  return (
    <QueryProvider>
      <WorkspaceShell
        workspace={workspace}
        user={{
          id: user.id,
          email: user.email ?? "",
          displayName: profile?.display_name ?? user.email ?? "You",
          avatarUrl: profile?.avatar_url ?? null,
        }}
      >
        {children}
      </WorkspaceShell>
    </QueryProvider>
  );
}
