"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Theme, type EmojiClickData } from "emoji-picker-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useSetPageIcon } from "@/lib/queries/pages";

const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });

export function IconPicker({
  pageId,
  workspaceId,
  hasIcon,
  onChange,
  children,
}: {
  pageId: string;
  workspaceId: string;
  hasIcon: boolean;
  onChange: (icon: string | null) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const setIcon = useSetPageIcon(workspaceId);
  const { resolvedTheme } = useTheme();

  const pick = (data: EmojiClickData) => {
    setIcon.mutate({ pageId, icon: data.emoji });
    onChange(data.emoji);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-auto border-none p-0 shadow-xl" align="start">
        {hasIcon && (
          <div className="flex justify-end p-1">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground h-7 text-xs"
              onClick={() => {
                setIcon.mutate({ pageId, icon: null });
                onChange(null);
                setOpen(false);
              }}
            >
              Remove
            </Button>
          </div>
        )}
        <EmojiPicker
          onEmojiClick={pick}
          theme={resolvedTheme === "dark" ? Theme.DARK : Theme.LIGHT}
          lazyLoadEmojis
          width={320}
          height={400}
          previewConfig={{ showPreview: false }}
        />
      </PopoverContent>
    </Popover>
  );
}
