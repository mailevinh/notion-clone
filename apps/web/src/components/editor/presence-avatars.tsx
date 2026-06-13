"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { PresenceUser } from "@/lib/yjs/supabase-yjs-provider";

function initials(name: string) {
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

// Stacked avatars of everyone currently viewing the page. Driven by Realtime
// presence, which is independent of the live-cursor toggle.
export function PresenceAvatars({ users }: { users: PresenceUser[] }) {
  if (users.length === 0) return null;
  const shown = users.slice(0, 5);
  const overflow = users.length - shown.length;

  return (
    <div className="flex items-center -space-x-2">
      {shown.map((user) => (
        <Tooltip key={user.userId}>
          <TooltipTrigger asChild>
            <Avatar
              className="size-7 ring-2"
              style={{ ["--tw-ring-color" as string]: user.color }}
            >
              {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name} />}
              <AvatarFallback
                className="text-xs font-medium text-white"
                style={{ backgroundColor: user.color }}
              >
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
          </TooltipTrigger>
          <TooltipContent>{user.name}</TooltipContent>
        </Tooltip>
      ))}
      {overflow > 0 && (
        <div className="bg-muted text-muted-foreground ring-background flex size-7 items-center justify-center rounded-full text-xs font-medium ring-2">
          +{overflow}
        </div>
      )}
    </div>
  );
}
