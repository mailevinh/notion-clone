import * as Y from "yjs";

// The Yjs root fragment BlockNote binds its document to. Must match the
// `fragment` passed to `useCreateBlockNote({ collaboration: { fragment } })`.
export const DOCUMENT_FRAGMENT = "document-store";

// Extract plain text from a BlockNote/Yjs XML fragment for Postgres full-text
// search. Runs without the editor (used by the persistence layer), so it walks
// the raw Yjs tree rather than BlockNote's block model. Each block-level element
// contributes a line break so words from adjacent blocks don't fuse together.
export function extractText(fragment: Y.XmlFragment): string {
  const out: string[] = [];

  const visit = (node: Y.XmlElement | Y.XmlFragment | Y.XmlText | Y.XmlHook) => {
    if (node instanceof Y.XmlText) {
      // toDelta() yields the text without formatting markup (unlike toString()).
      for (const op of node.toDelta() as Array<{ insert?: unknown }>) {
        if (typeof op.insert === "string") out.push(op.insert);
      }
      return;
    }
    if (node instanceof Y.XmlElement || node instanceof Y.XmlFragment) {
      node.forEach((child) => visit(child));
      out.push("\n");
    }
  };

  fragment.forEach((child) => visit(child));
  return out.join("").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
}
