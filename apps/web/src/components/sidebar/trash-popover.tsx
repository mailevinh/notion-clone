"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FileTextIcon, Trash2Icon, Undo2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  useArchivedPages,
  useDeletePagePermanently,
  useRestorePage,
} from "@/lib/queries/pages";

export function TrashPopover({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const params = useParams<{ pageId?: string }>();
  const [open, setOpen] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const { data: archived } = useArchivedPages(workspaceId, open);
  const restorePage = useRestorePage(workspaceId);
  const deletePage = useDeletePagePermanently(workspaceId);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="justify-start gap-2 font-normal">
          <Trash2Icon className="text-muted-foreground" />
          Trash
        </Button>
      </PopoverTrigger>
      <PopoverContent side="right" align="start" className="w-80 p-2">
        <p className="text-muted-foreground px-2 pb-2 text-xs font-medium">Trash</p>
        {!archived?.length ? (
          <p className="text-muted-foreground px-2 pb-2 text-sm">Trash is empty.</p>
        ) : (
          <div className="flex max-h-80 flex-col gap-px overflow-y-auto">
            {archived.map((page) => (
              <div
                key={page.id}
                className="hover:bg-accent flex h-8 items-center gap-2 rounded-md px-2 text-sm"
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {page.icon ?? <FileTextIcon className="text-muted-foreground size-4" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{page.title || "Untitled"}</span>
                {confirmingId === page.id ? (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => {
                        deletePage.mutate(page.id, {
                          onSuccess: () => {
                            setConfirmingId(null);
                            if (params.pageId === page.id) router.push(`/w/${workspaceId}`);
                          },
                          onError: (err) => toast.error(err.message),
                        });
                      }}
                    >
                      Delete forever
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="size-6"
                      onClick={() => setConfirmingId(null)}
                      aria-label="Cancel"
                    >
                      <XIcon className="size-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="size-6"
                          aria-label="Restore"
                          onClick={() =>
                            restorePage.mutate(page.id, {
                              onSuccess: () => toast.success("Page restored"),
                              onError: (err) => toast.error(err.message),
                            })
                          }
                        >
                          <Undo2Icon className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Restore</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="size-6"
                          aria-label="Delete forever"
                          onClick={() => setConfirmingId(page.id)}
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete forever</TooltipContent>
                    </Tooltip>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="text-muted-foreground border-t px-2 pt-2 text-xs">
          Deleting a page forever also deletes all pages inside it.
        </p>
      </PopoverContent>
    </Popover>
  );
}
