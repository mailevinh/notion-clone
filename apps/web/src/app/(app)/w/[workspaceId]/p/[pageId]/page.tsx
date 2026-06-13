import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageEditor } from "@/components/editor/page-editor";
import { colorForUser } from "@/lib/yjs/user-color";

export default async function PageView({
  params,
}: {
  params: Promise<{ workspaceId: string; pageId: string }>;
}) {
  const { workspaceId, pageId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS scopes this to pages in workspaces the user belongs to, so a missing
  // row means "not found or no access".
  const { data: page } = await supabase
    .from("pages")
    .select("id, title, icon, cover_path")
    .eq("id", pageId)
    .maybeSingle();
  if (!page) notFound();

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", user.id)
    .single();

  return (
    <PageEditor
      key={page.id}
      pageId={page.id}
      workspaceId={workspaceId}
      initialTitle={page.title}
      initialIcon={page.icon}
      initialCoverPath={page.cover_path}
      identity={{
        userId: user.id,
        name: profile?.display_name ?? user.email ?? "You",
        color: colorForUser(user.id),
        avatarUrl: profile?.avatar_url ?? null,
      }}
    />
  );
}
