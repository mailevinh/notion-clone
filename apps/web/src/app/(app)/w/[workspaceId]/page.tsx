import { createClient } from "@/lib/supabase/server";
import { WorkspaceHome } from "@/components/page/workspace-home";

export default async function WorkspaceHomePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const supabase = await createClient();
  const { data: workspace } = await supabase
    .from("workspaces")
    .select("name")
    .eq("id", workspaceId)
    .maybeSingle();

  return <WorkspaceHome workspaceId={workspaceId} workspaceName={workspace?.name ?? ""} />;
}
