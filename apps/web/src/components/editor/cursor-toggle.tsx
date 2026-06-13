"use client";

import { useState } from "react";
import { MousePointer2Icon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";

// Toggles live co-editing cursors. This only controls cursor/presence display —
// document sync stays on regardless — matching the "live updates by default,
// full co-editing optional" design.
export function CursorToggle({
  defaultEnabled,
  onChange,
}: {
  defaultEnabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const [enabled, setEnabled] = useState(defaultEnabled);

  const handleChange = (next: boolean) => {
    setEnabled(next);
    onChange(next);
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <label className="text-muted-foreground hover:bg-accent flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs">
          <MousePointer2Icon className="size-3.5" />
          <Switch
            checked={enabled}
            onCheckedChange={handleChange}
            aria-label="Show live cursors"
          />
        </label>
      </TooltipTrigger>
      <TooltipContent>
        {enabled ? "Live cursors on" : "Live cursors off"}
      </TooltipContent>
    </Tooltip>
  );
}
