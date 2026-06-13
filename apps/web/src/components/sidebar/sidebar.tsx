"use client";

import { useRouter } from "next/navigation";
import { PanelLeftIcon, PlusIcon, SettingsIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { WorkspaceSwitcher } from "@/components/sidebar/workspace-switcher";
import { PageTree } from "@/components/sidebar/page-tree";
import { TrashPopover } from "@/components/sidebar/trash-popover";
import { SearchDialog } from "@/components/search/search-dialog";
import { useCreatePage } from "@/lib/queries/pages";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";

export type ShellWorkspace = {
  id: string;
  name: string;
  icon: string | null;
  owner_id: string;
};

export type ShellUser = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
};

export function Sidebar({
  workspace,
  user,
  onClose,
}: {
  workspace: ShellWorkspace;
  user: ShellUser;
  onClose: () => void;
}) {
  const router = useRouter();
  const createPage = useCreatePage(workspace.id);

  // Keep every member's sidebar in sync as the page tree changes.
  useWorkspaceRealtime(workspace.id);

  const newRootPage = () => {
    createPage.mutate(
      { parentId: null },
      {
        onSuccess: (page) => router.push(`/w/${workspace.id}/p/${page.id}`),
        onError: (err) => toast.error(err.message),
      }
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 p-2">
        <div className="min-w-0 flex-1">
          <WorkspaceSwitcher workspace={workspace} user={user} />
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Close sidebar"
          className="text-muted-foreground"
        >
          <PanelLeftIcon />
        </Button>
      </div>

      <div className="flex flex-col gap-0.5 px-2">
        <SearchDialog workspaceId={workspace.id} />
        <Button
          variant="ghost"
          size="sm"
          className="justify-start gap-2 font-normal"
          onClick={() => router.push(`/w/${workspace.id}/settings/members`)}
        >
          <SettingsIcon className="text-muted-foreground" />
          Settings &amp; members
        </Button>
        <TrashPopover workspaceId={workspace.id} />
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        <div className="text-muted-foreground flex items-center justify-between px-3 pb-1 text-xs font-medium">
          Pages
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-5"
            onClick={newRootPage}
            aria-label="New page"
          >
            <PlusIcon />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4">
          <PageTree workspaceId={workspace.id} />
        </div>
      </div>

      <div className="border-sidebar-border border-t p-2">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 font-normal"
          onClick={newRootPage}
          disabled={createPage.isPending}
        >
          <PlusIcon className="text-muted-foreground" />
          New page
        </Button>
      </div>
    </div>
  );
}
