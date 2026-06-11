import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Placeholder until the editor stage: proves routing + RLS access.
export default async function PageView({
  params,
}: {
  params: Promise<{ workspaceId: string; pageId: string }>;
}) {
  const { pageId } = await params;
  const supabase = await createClient();
  const { data: page } = await supabase
    .from("pages")
    .select("id, title, icon")
    .eq("id", pageId)
    .maybeSingle();
  if (!page) notFound();

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-4xl font-bold">
        {page.icon && <span className="mr-2">{page.icon}</span>}
        {page.title || "Untitled"}
      </h1>
      <p className="text-muted-foreground mt-4 text-sm">Editor coming in the next stage…</p>
    </div>
  );
}
