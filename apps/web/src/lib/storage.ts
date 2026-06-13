import { createClient } from "@/lib/supabase/client";

export type AppBucket = "covers" | "uploads" | "avatars";

function extensionOf(file: File): string {
  const fromName = file.name.includes(".") ? file.name.split(".").pop() : null;
  if (fromName) return fromName.toLowerCase();
  const fromType = file.type.split("/").pop();
  return fromType || "bin";
}

// Uploads a workspace-scoped file following the path convention the storage RLS
// policies enforce: {workspace_id}/{page_id}/{uuid}.{ext}. We persist the
// returned `path` (never the URL) so buckets can later be made private or moved
// to a self-hosted stack without rewriting rows.
export async function uploadWorkspaceFile(
  bucket: Exclude<AppBucket, "avatars">,
  workspaceId: string,
  pageId: string,
  file: File
): Promise<{ path: string; url: string }> {
  const supabase = createClient();
  const path = `${workspaceId}/${pageId}/${crypto.randomUUID()}.${extensionOf(file)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  return { path, url: publicUrl(bucket, path) };
}

export function publicUrl(bucket: AppBucket, path: string): string {
  const supabase = createClient();
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function removeFile(bucket: AppBucket, path: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw error;
}
