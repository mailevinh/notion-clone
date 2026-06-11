import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MembersSettings } from "@/components/settings/members-settings";

export const metadata = { title: "Settings & members" };

export default async function MembersPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: workspace } = await supabase
    .from("workspaces")
    .select("id, owner_id")
    .eq("id", workspaceId)
    .maybeSingle();
  if (!workspace) redirect("/onboarding");

  return (
    <MembersSettings
      workspaceId={workspaceId}
      currentUserId={user.id}
      isOwner={workspace.owner_id === user.id}
    />
  );
}
