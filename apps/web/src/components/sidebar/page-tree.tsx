"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronRightIcon,
  FileTextIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  usePageTree,
  useCreatePage,
  useRenamePage,
  useArchivePage,
  type PageTreeNode,
  type PageListItem,
} from "@/lib/queries/pages";

export function PageTree({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const params = useParams<{ pageId?: string }>();
  const activePageId = params.pageId;

  const { tree, pages, isLoading } = usePageTree(workspaceId);
  const createPage = useCreatePage(workspaceId);
  const renamePage = useRenamePage(workspaceId);
  const archivePage = useArchivePage(workspaceId);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);

  const parentsById = useMemo(() => {
    const m = new Map<string, string | null>();
    (pages ?? []).forEach((p: PageListItem) => m.set(p.id, p.parent_id));
    return m;
  }, [pages]);

  // The ancestors of the page being viewed are always shown expanded, computed
  // during render (rather than synced via an effect) and unioned with whatever
  // the user has manually toggled open.
  const effectiveExpanded = useMemo(() => {
    const next = new Set(expanded);
    let cur = activePageId ? (parentsById.get(activePageId) ?? null) : null;
    while (cur) {
      next.add(cur);
      cur = parentsById.get(cur) ?? null;
    }
    return next;
  }, [expanded, activePageId, parentsById]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-1 px-1 py-2">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-6 w-4/6" />
      </div>
    );
  }

  if (!tree.length) {
    return (
      <p className="text-muted-foreground px-3 py-2 text-xs">
        No pages yet. Create your first one!
      </p>
    );
  }

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const addChild = (parentId: string) => {
    createPage.mutate(
      { parentId },
      {
        onSuccess: (page) => {
          setExpanded((prev) => new Set(prev).add(parentId));
          router.push(`/w/${workspaceId}/p/${page.id}`);
        },
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const archive = (node: PageTreeNode) => {
    archivePage.mutate(node.id, {
      onSuccess: () => {
        toast.success("Moved to trash");
        if (
          activePageId &&
          (activePageId === node.id || isDescendant(node, activePageId))
        ) {
          router.push(`/w/${workspaceId}`);
        }
      },
      onError: (err) => toast.error(err.message),
    });
  };

  const renderNode = (node: PageTreeNode, depth: number) => {
    const isExpanded = effectiveExpanded.has(node.id);
    const isActive = node.id === activePageId;
    const isEditing = node.id === editingId;

    return (
      <div key={node.id}>
        <div
          className={cn(
            "group hover:bg-sidebar-accent flex h-7 items-center gap-1 rounded-md pr-1 text-sm",
            isActive && "bg-sidebar-accent font-medium"
          )}
          style={{ paddingLeft: depth * 12 + 4 }}
        >
          <button
            type="button"
            aria-label={isExpanded ? "Collapse" : "Expand"}
            className="text-muted-foreground hover:bg-sidebar-border flex size-5 shrink-0 items-center justify-center rounded"
            onClick={() => toggle(node.id)}
          >
            <ChevronRightIcon
              className={cn("size-3.5 transition-transform", isExpanded && "rotate-90")}
            />
          </button>
          <span className="flex size-4 shrink-0 items-center justify-center text-sm leading-none">
            {node.icon ?? <FileTextIcon className="text-muted-foreground size-4" />}
          </span>
          {isEditing ? (
            <Input
              autoFocus
              defaultValue={node.title}
              className="h-6 px-1 text-sm"
              onFocus={(e) => e.target.select()}
              onBlur={(e) => {
                renamePage.mutate({ pageId: node.id, title: e.target.value });
                setEditingId(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") setEditingId(null);
              }}
            />
          ) : (
            <button
              type="button"
              className="min-w-0 flex-1 truncate text-left"
              onClick={() => router.push(`/w/${workspaceId}/p/${node.id}`)}
            >
              {node.title || "Untitled"}
            </button>
          )}
          {!isEditing && (
            <div className="hidden shrink-0 items-center group-hover:flex">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="size-5"
                    aria-label="Page options"
                  >
                    <MoreHorizontalIcon className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onClick={() => setEditingId(node.id)}>
                    <PencilIcon />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => archive(node)}>
                    <Trash2Icon />
                    Move to trash
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-5"
                aria-label="Add subpage"
                onClick={() => addChild(node.id)}
              >
                <PlusIcon className="size-3.5" />
              </Button>
            </div>
          )}
        </div>
        {isExpanded && (
          <div>
            {node.children.length ? (
              node.children.map((child) => renderNode(child, depth + 1))
            ) : (
              <p
                className="text-muted-foreground py-1 text-xs"
                style={{ paddingLeft: (depth + 1) * 12 + 26 }}
              >
                No pages inside
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return <div className="flex flex-col gap-px">{tree.map((n) => renderNode(n, 0))}</div>;
}

function isDescendant(node: PageTreeNode, id: string): boolean {
  return node.children.some((c) => c.id === id || isDescendant(c, id));
}
