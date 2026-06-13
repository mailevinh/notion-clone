"use client";

import dynamic from "next/dynamic";
import { readCursorPref, usePageDoc } from "@/hooks/use-page-doc";
import { Skeleton } from "@/components/ui/skeleton";
import type { Identity } from "@/lib/yjs/supabase-yjs-provider";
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
  identity,
}: {
  pageId: string;
  workspaceId: string;
  initialTitle: string;
  initialIcon: string | null;
  identity: Identity;
}) {
  const { doc, awareness, ready, presence, setCursorsEnabled } = usePageDoc(pageId, identity);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10 md:px-10">
      <div className="mb-4 flex h-8 items-center justify-end gap-2">
        <PresenceAvatars users={presence} />
        <CursorToggle defaultEnabled={readCursorPref()} onChange={setCursorsEnabled} />
      </div>

      <div className="mb-3">
        {initialIcon && <div className="mb-2 text-6xl leading-none">{initialIcon}</div>}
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
          />
        ) : (
          <EditorSkeleton />
        )}
      </div>
    </div>
  );
}
