"use client";

import { useState } from "react";
import { PanelLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sidebar, type ShellUser, type ShellWorkspace } from "@/components/sidebar/sidebar";
import { useMediaQuery } from "@/hooks/use-media-query";

export function WorkspaceShell({
  workspace,
  user,
  children,
}: {
  workspace: ShellWorkspace;
  user: ShellUser;
  children: React.ReactNode;
}) {
  // Open by default on desktop, closed on mobile; once the user toggles it,
  // their choice wins. Derived during render so there's no effect-driven flash.
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [override, setOverride] = useState<boolean | null>(null);
  const open = override ?? isDesktop;
  const setOpen = (value: boolean) => setOverride(value);

  return (
    <div className="flex h-svh overflow-hidden">
      {open && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/40 md:hidden"
            onClick={() => setOpen(false)}
          />
          <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r md:static md:z-auto">
            <Sidebar workspace={workspace} user={user} onClose={() => setOpen(false)} />
          </aside>
        </>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-10 shrink-0 items-center gap-1 px-2">
          {!open && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setOpen(true)}
              aria-label="Open sidebar"
            >
              <PanelLeftIcon />
            </Button>
          )}
        </div>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
