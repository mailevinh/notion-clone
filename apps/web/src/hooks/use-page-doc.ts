"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { Awareness } from "y-protocols/awareness";
import { createClient } from "@/lib/supabase/client";
import {
  type Identity,
  type PresenceUser,
  SupabaseYjsProvider,
} from "@/lib/yjs/supabase-yjs-provider";

const CURSOR_PREF_KEY = "notion-clone:cursors-enabled";

export function readCursorPref(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(CURSOR_PREF_KEY) !== "false";
}

export function writeCursorPref(enabled: boolean) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CURSOR_PREF_KEY, String(enabled));
  }
}

// Owns the per-page Y.Doc + Awareness + Supabase provider lifecycle. The doc and
// awareness are stable per pageId; the provider is held in a ref and recreated
// on (re)mount, which keeps it correct under React Strict Mode's
// mount→unmount→remount in dev. State is only ever set from provider event
// callbacks (never synchronously in the effect body).
export function usePageDoc(pageId: string, identity: Identity) {
  const supabase = useMemo(() => createClient(), []);
  const doc = useMemo(() => {
    // New CRDT document identity per page so navigation starts clean.
    void pageId;
    return new Y.Doc();
  }, [pageId]);
  const awareness = useMemo(() => new Awareness(doc), [doc]);

  const providerRef = useRef<SupabaseYjsProvider | null>(null);
  // Tracks which page the "loaded" signal belongs to, so navigating to a new
  // page shows its loading state until that page's snapshot is applied.
  const [syncedPageId, setSyncedPageId] = useState<string | null>(null);
  const [presence, setPresence] = useState<PresenceUser[]>([]);

  const { userId, name, color, avatarUrl } = identity;

  useEffect(() => {
    const provider = new SupabaseYjsProvider({
      supabase,
      pageId,
      doc,
      awareness,
      identity: { userId, name, color, avatarUrl },
      cursorsEnabled: readCursorPref(),
    });
    providerRef.current = provider;

    const onSynced = () => setSyncedPageId(pageId);
    const onPresence = (users: PresenceUser[]) => setPresence(users);
    provider.on("synced", onSynced);
    provider.on("presence", onPresence);
    void provider.connect();

    return () => {
      provider.off("synced", onSynced);
      provider.off("presence", onPresence);
      provider.destroy();
      providerRef.current = null;
    };
  }, [supabase, pageId, doc, awareness, userId, name, color, avatarUrl]);

  const setCursorsEnabled = useCallback((enabled: boolean) => {
    writeCursorPref(enabled);
    providerRef.current?.setCursorsEnabled(enabled);
  }, []);

  const ready = syncedPageId === pageId;

  return {
    doc,
    awareness,
    ready,
    presence: ready ? presence : [],
    setCursorsEnabled,
  };
}
