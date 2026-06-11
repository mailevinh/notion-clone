"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { queryKeys } from "@/lib/queries/keys";

export function useWorkspaces() {
  const supabase = createClient();
  return useQuery({
    queryKey: queryKeys.workspaces,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workspaces")
        .select("id, name, icon, owner_id, created_at")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateWorkspace() {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, ownerId }: { name: string; ownerId: string }) => {
      const { data, error } = await supabase
        .from("workspaces")
        .insert({ name, owner_id: ownerId })
        .select("id")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.workspaces });
    },
  });
}

export function useWorkspaceMembers(workspaceId: string) {
  const supabase = createClient();
  return useQuery({
    queryKey: queryKeys.members(workspaceId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workspace_members")
        .select("user_id, role, created_at, profiles(id, display_name, avatar_url)")
        .eq("workspace_id", workspaceId)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export function useRemoveMember(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from("workspace_members")
        .delete()
        .eq("workspace_id", workspaceId)
        .eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.members(workspaceId) });
    },
  });
}

export function useInvites(workspaceId: string) {
  const supabase = createClient();
  return useQuery({
    queryKey: queryKeys.invites(workspaceId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invites")
        .select("id, token, expires_at, max_uses, use_count, created_at")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateInvite(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ createdBy, expiresInDays }: { createdBy: string; expiresInDays: number | null }) => {
      const { data, error } = await supabase
        .from("invites")
        .insert({
          workspace_id: workspaceId,
          created_by: createdBy,
          expires_at: expiresInDays
            ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString()
            : null,
        })
        .select("token")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invites(workspaceId) });
    },
  });
}

export function useRevokeInvite(workspaceId: string) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase.from("invites").delete().eq("id", inviteId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invites(workspaceId) });
    },
  });
}
