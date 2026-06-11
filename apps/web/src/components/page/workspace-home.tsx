"use client";

import { useRouter } from "next/navigation";
import { FileTextIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCreatePage, usePages } from "@/lib/queries/pages";

export function WorkspaceHome({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string;
}) {
  const router = useRouter();
  const { data: pages } = usePages(workspaceId);
  const createPage = useCreatePage(workspaceId);

  const recent = (pages ?? [])
    .slice()
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 8);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{workspaceName}</h1>
        <p className="text-muted-foreground">Pick up where you left off, or start something new.</p>
      </div>

      <Button
        className="w-fit"
        onClick={() =>
          createPage.mutate(
            { parentId: null },
            {
              onSuccess: (page) => router.push(`/w/${workspaceId}/p/${page.id}`),
              onError: (err) => toast.error(err.message),
            }
          )
        }
        disabled={createPage.isPending}
      >
        <PlusIcon />
        New page
      </Button>

      {recent.length > 0 && (
        <div className="flex flex-col gap-1">
          <h2 className="text-muted-foreground pb-1 text-sm font-medium">Recently updated</h2>
          {recent.map((page) => (
            <button
              key={page.id}
              type="button"
              className="hover:bg-accent flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm"
              onClick={() => router.push(`/w/${workspaceId}/p/${page.id}`)}
            >
              <span className="flex size-4 items-center justify-center">
                {page.icon ?? <FileTextIcon className="text-muted-foreground size-4" />}
              </span>
              {page.title || "Untitled"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
