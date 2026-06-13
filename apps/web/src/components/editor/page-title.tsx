"use client";

import { useEffect, useRef, useState } from "react";
import { useRenamePage } from "@/lib/queries/pages";

// The page title lives in the `pages.title` column (not the Yjs doc) so the
// sidebar, search and breadcrumbs can read it cheaply. Edits are debounced and
// optimistically reflected in the sidebar by useRenamePage. The caller mounts
// this with key={pageId}, so navigating pages remounts it with a fresh title.
export function PageTitle({
  pageId,
  workspaceId,
  initialTitle,
}: {
  pageId: string;
  workspaceId: string;
  initialTitle: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const rename = useRenamePage(workspaceId);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const onChange = (value: string) => {
    setTitle(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      rename.mutate({ pageId, title: value.trim() });
    }, 500);
  };

  return (
    <input
      value={title}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Untitled"
      aria-label="Page title"
      className="placeholder:text-muted-foreground/50 w-full bg-transparent text-4xl font-bold outline-none"
    />
  );
}
