"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { queryKeys } from "@/lib/queries/keys";

// The sidebar works on the whole (non-archived) tree at once — at a friend
// group's scale that's a few hundred small rows and makes expand/collapse,
// drag math and "auto-expand to active page" trivial.
export type PageListItem = {
  id: string;
  parent_id: string | null;
  title: string;
  icon: string | null;
  position: number;
  updated_at: string;
};

export type PageTreeNode = PageListItem & { children: PageTreeNode[] };

const PAGE_LIST_COLUMNS = "id, parent_id, title, icon, position, updated_at";

export function usePages(workspaceId: string) {
  const supabase = createClient();
  return useQuery({
    queryKey: queryKeys.pages(workspaceId),
    queryFn: async (): Promise<PageListItem[]> => {
      const { data, error } = await supabase
        .from("pages")
        .select(PAGE_LIST_COLUMNS)
        .eq("workspace_id", workspaceId)
        .eq("is_archived", false)
        .order("position");
      if (error) throw error;
      return data;
    },
  });
}

export function usePageTree(workspaceId: string) {
  const { data: pages, ...rest } = usePages(workspaceId);
  const tree = useMemo(() => (pages ? buildTree(pages) : []), [pages]);
  return { tree, pages, ...rest };
}

export function buildTree(pages: PageListItem[]): PageTreeNode[] {
  const byId = new Map<string, PageTreeNode>();
  for (const p of pages) byId.set(p.id, { ...p, children: [] });
  const roots: PageTreeNode[] = [];
  for (const node of byId.values()) {
    const parent = node.parent_id ? byId.get(node.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const sortRec = (nodes: PageTreeNode[]) => {
    nodes.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

export function useArchivedPages(workspaceId: string, enabled = true) {
  const supabase = createClient();
  return useQuery({
    queryKey: queryKeys.archivedPages(workspaceId),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pages")
        .select("id, parent_id, title, icon, archived_at")
        .eq("workspace_id", workspaceId)
        .eq("is_archived", true)
        .order("archived_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

function nextPosition(pages: PageListItem[] | undefined, parentId: string | null) {
  const siblings = (pages ?? []).filter((p) => p.parent_id === parentId);
  const max = siblings.reduce((acc, p) => Math.max(acc, p.position), 0);
  return max + 1024;
}

export function useCreatePage(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      parentId,
      title = "",
    }: {
      parentId: string | null;
      title?: string;
    }) => {
      const cached = queryClient.getQueryData<PageListItem[]>(queryKeys.pages(workspaceId));
      const { data, error } = await supabase
        .from("pages")
        .insert({
          workspace_id: workspaceId,
          parent_id: parentId,
          title,
          position: nextPosition(cached, parentId),
        })
        .select(PAGE_LIST_COLUMNS)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
    },
  });
}

export function useRenamePage(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pageId, title }: { pageId: string; title: string }) => {
      const { error } = await supabase.from("pages").update({ title }).eq("id", pageId);
      if (error) throw error;
    },
    onMutate: async ({ pageId, title }) => {
      // optimistic: sidebar + header update instantly while typing titles
      await queryClient.cancelQueries({ queryKey: queryKeys.pages(workspaceId) });
      const prev = queryClient.getQueryData<PageListItem[]>(queryKeys.pages(workspaceId));
      if (prev) {
        queryClient.setQueryData(
          queryKeys.pages(workspaceId),
          prev.map((p) => (p.id === pageId ? { ...p, title } : p))
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKeys.pages(workspaceId), ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
    },
  });
}

export function useSetPageIcon(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pageId, icon }: { pageId: string; icon: string | null }) => {
      const { error } = await supabase.from("pages").update({ icon }).eq("id", pageId);
      if (error) throw error;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
    },
  });
}

export function useSetPageCover(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pageId, coverPath }: { pageId: string; coverPath: string | null }) => {
      const { error } = await supabase
        .from("pages")
        .update({ cover_path: coverPath })
        .eq("id", pageId);
      if (error) throw error;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
    },
  });
}

export function useArchivePage(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pageId: string) => {
      const { error } = await supabase.rpc("archive_page", { p_page_id: pageId });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.archivedPages(workspaceId) });
    },
  });
}

export function useRestorePage(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pageId: string) => {
      const { error } = await supabase.rpc("restore_page", { p_page_id: pageId });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.archivedPages(workspaceId) });
    },
  });
}

export function useDeletePagePermanently(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pageId: string) => {
      // children cascade via the parent_id FK
      const { error } = await supabase.from("pages").delete().eq("id", pageId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.archivedPages(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.pages(workspaceId) });
    },
  });
}
