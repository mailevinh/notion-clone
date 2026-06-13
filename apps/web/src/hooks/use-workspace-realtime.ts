"use client";

import { useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { queryKeys } from "@/lib/queries/keys";

// Subscribes to the workspace's private Realtime channel and refetches the page
// tree whenever any member adds/renames/moves/archives a page. The broadcast is
// emitted server-side by the pages_tree_broadcast trigger (event "tree-changed"),
// so we never have to fan out tree changes from the client.
export function useWorkspaceRealtime(workspaceId: string) {
  const supabase = useMemo(() => createClient(), []);
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;

    const channel = supabase.channel(`workspace:${workspaceId}`, {
      config: { private: true },
    });

    channel.on("broadcast", { event: "tree-changed" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.archivedPages(workspaceId) });
    });

    void supabase.realtime.setAuth().then(() => {
      if (active) channel.subscribe();
    });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase, workspaceId, queryClient]);
}
