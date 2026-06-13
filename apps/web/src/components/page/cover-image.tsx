"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSetPageCover } from "@/lib/queries/pages";
import { publicUrl, removeFile, uploadWorkspaceFile } from "@/lib/storage";

// Full-width page cover. The cover_path column stores the storage object path;
// we resolve it to a public URL at render time.
export function CoverImage({
  pageId,
  workspaceId,
  coverPath,
  onChange,
}: {
  pageId: string;
  workspaceId: string;
  coverPath: string | null;
  onChange: (path: string | null) => void;
}) {
  const setCover = useSetPageCover(workspaceId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const previous = coverPath;
      const { path } = await uploadWorkspaceFile("covers", workspaceId, pageId, file);
      await setCover.mutateAsync({ pageId, coverPath: path });
      onChange(path);
      if (previous) await removeFile("covers", previous).catch(() => {});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const previous = coverPath;
    onChange(null);
    try {
      await setCover.mutateAsync({ pageId, coverPath: null });
      if (previous) await removeFile("covers", previous).catch(() => {});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove cover");
    }
  };

  if (!coverPath) return null;

  return (
    <div className="group relative -mx-6 mb-2 h-44 w-[calc(100%+3rem)] overflow-hidden md:-mx-10 md:w-[calc(100%+5rem)]">
      <Image
        src={publicUrl("covers", coverPath)}
        alt="Page cover"
        fill
        sizes="(max-width: 768px) 100vw, 768px"
        className="object-cover"
        unoptimized
      />
      <div className="absolute right-4 bottom-3 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
          <ImageIcon /> Change
        </Button>
        <Button variant="secondary" size="sm" onClick={remove}>
          <Trash2Icon /> Remove
        </Button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}

// Empty-state control shown above the title when a page has no cover yet.
export function AddCoverButton({
  pageId,
  workspaceId,
  onChange,
}: {
  pageId: string;
  workspaceId: string;
  onChange: (path: string) => void;
}) {
  const setCover = useSetPageCover(workspaceId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const { path } = await uploadWorkspaceFile("covers", workspaceId, pageId, file);
      await setCover.mutateAsync({ pageId, coverPath: path });
      onChange(path);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        className="text-muted-foreground h-7 gap-1.5 text-xs font-normal"
        onClick={() => fileInput.current?.click()}
      >
        <ImageIcon className="size-3.5" /> Add cover
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
    </>
  );
}
