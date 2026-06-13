"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { readCursorPref, usePageDoc } from "@/hooks/use-page-doc";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { SmileIcon } from "lucide-react";
import type { Identity } from "@/lib/yjs/supabase-yjs-provider";
import { IconPicker } from "@/components/page/icon-picker";
import { AddCoverButton, CoverImage } from "@/components/page/cover-image";
import { PageTitle } from "./page-title";
import { PresenceAvatars } from "./presence-avatars";
import { CursorToggle } from "./cursor-toggle";

// BlockNote touches browser-only APIs, so the editor surface is loaded
// client-only. (next/dynamic with ssr:false is allowed here because this file is
// a Client Component — it is not in Server Components on Next 16.)
const CollaborativeEditor = dynamic(
  () => import("./collaborative-editor").then((m) => m.CollaborativeEditor),
  { ssr: false, loading: () => <EditorSkeleton /> }
);

function EditorSkeleton() {
  return (
    <div className="space-y-3 pt-2">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-5 w-3/4" />
    </div>
  );
}

export function PageEditor({
  pageId,
  workspaceId,
  initialTitle,
  initialIcon,
  initialCoverPath,
  identity,
}: {
  pageId: string;
  workspaceId: string;
  initialTitle: string;
  initialIcon: string | null;
  initialCoverPath: string | null;
  identity: Identity;
}) {
  const { doc, awareness, ready, presence, setCursorsEnabled } = usePageDoc(pageId, identity);
  // Seeded from the server load; valid because the route remounts this per page.
  const [icon, setIcon] = useState(initialIcon);
  const [coverPath, setCoverPath] = useState(initialCoverPath);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-6 md:px-10">
      <div className="mb-2 flex h-8 items-center justify-end gap-2">
        <PresenceAvatars users={presence} />
        <CursorToggle defaultEnabled={readCursorPref()} onChange={setCursorsEnabled} />
      </div>

      <CoverImage
        pageId={pageId}
        workspaceId={workspaceId}
        coverPath={coverPath}
        onChange={setCoverPath}
      />

      <div className="group/header mb-2">
        {icon && (
          <IconPicker
            pageId={pageId}
            workspaceId={workspaceId}
            hasIcon
            onChange={setIcon}
          >
            <button type="button" className="mb-1 block text-6xl leading-none">
              {icon}
            </button>
          </IconPicker>
        )}

        <div className="mb-1 flex h-7 items-center gap-1 opacity-0 transition-opacity group-hover/header:opacity-100">
          {!icon && (
            <IconPicker pageId={pageId} workspaceId={workspaceId} hasIcon={false} onChange={setIcon}>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-7 gap-1.5 text-xs font-normal"
              >
                <SmileIcon className="size-3.5" /> Add icon
              </Button>
            </IconPicker>
          )}
          {!coverPath && (
            <AddCoverButton pageId={pageId} workspaceId={workspaceId} onChange={setCoverPath} />
          )}
        </div>

        <PageTitle
          key={pageId}
          pageId={pageId}
          workspaceId={workspaceId}
          initialTitle={initialTitle}
        />
      </div>

      <div className="blocknote-host">
        {ready ? (
          <CollaborativeEditor
            doc={doc}
            awareness={awareness}
            user={{ name: identity.name, color: identity.color }}
            workspaceId={workspaceId}
            pageId={pageId}
          />
        ) : (
          <EditorSkeleton />
        )}
      </div>
    </div>
  );
}
