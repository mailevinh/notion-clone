"use client";

import "@blocknote/core/fonts/inter.css";
import "@blocknote/shadcn/style.css";

import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import { useTheme } from "next-themes";
import type * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import { DOCUMENT_FRAGMENT } from "@/lib/yjs/extract-text";

// The actual rich-text surface. Bound to the shared Y.Doc, so every keystroke is
// a CRDT change the provider syncs and persists. Mounted only once the initial
// snapshot has loaded, so the editor never starts from an empty doc.
export function CollaborativeEditor({
  doc,
  awareness,
  user,
  editable = true,
}: {
  doc: Y.Doc;
  awareness: Awareness;
  user: { name: string; color: string };
  editable?: boolean;
}) {
  const { resolvedTheme } = useTheme();

  const editor = useCreateBlockNote({
    collaboration: {
      fragment: doc.getXmlFragment(DOCUMENT_FRAGMENT),
      user,
      provider: { awareness },
      showCursorLabels: "activity",
    },
  });

  return (
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
    />
  );
}
