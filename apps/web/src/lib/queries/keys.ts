// Central React Query keys so invalidation stays consistent.
export const queryKeys = {
  workspaces: ["workspaces"] as const,
  members: (workspaceId: string) => ["members", workspaceId] as const,
  invites: (workspaceId: string) => ["invites", workspaceId] as const,
  pages: (workspaceId: string) => ["pages", workspaceId] as const,
  archivedPages: (workspaceId: string) => ["pages-archived", workspaceId] as const,
  page: (pageId: string) => ["page", pageId] as const,
};
