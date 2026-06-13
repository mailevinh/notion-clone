import * as Y from "yjs";
import { fromBase64, toBase64 } from "lib0/buffer";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { DOCUMENT_FRAGMENT, extractText } from "./extract-text";

type DB = SupabaseClient<Database>;

// Origin tag used when applying the persisted snapshot to the doc, so the
// provider can tell "loaded from DB" apart from local edits and remote updates
// and avoid re-broadcasting / re-persisting it.
export const PERSISTENCE_ORIGIN = "supabase-persistence";

export type LoadResult = { version: number; existed: boolean };

// Fetch the stored Y.Doc snapshot and apply it to `doc`. Returns the row's
// optimistic-concurrency version (0 if the page has no saved state yet).
export async function loadPageState(supabase: DB, pageId: string, doc: Y.Doc): Promise<LoadResult> {
  const { data, error } = await supabase
    .from("pages")
    .select("ydoc_state, ydoc_version")
    .eq("id", pageId)
    .maybeSingle();
  if (error) throw error;
  if (data?.ydoc_state) {
    Y.applyUpdate(doc, fromBase64(data.ydoc_state), PERSISTENCE_ORIGIN);
  }
  return { version: data?.ydoc_version ?? 0, existed: data?.ydoc_state != null };
}

export type SaveResult = { ok: true; version: number } | { ok: false; conflict: true };

// Persist the full doc snapshot + extracted search text via the save_ydoc RPC,
// which performs a compare-and-swap on ydoc_version. A null return means another
// client wrote first (CAS conflict) and the caller should refetch + retry.
export async function savePageState(
  supabase: DB,
  pageId: string,
  doc: Y.Doc,
  expectedVersion: number
): Promise<SaveResult> {
  const state = toBase64(Y.encodeStateAsUpdate(doc));
  const text = extractText(doc.getXmlFragment(DOCUMENT_FRAGMENT));
  const { data, error } = await supabase.rpc("save_ydoc", {
    p_page_id: pageId,
    p_state: state,
    p_text_content: text,
    p_expected_version: expectedVersion,
  });
  if (error) throw error;
  if (data == null) return { ok: false, conflict: true };
  return { ok: true, version: data };
}
