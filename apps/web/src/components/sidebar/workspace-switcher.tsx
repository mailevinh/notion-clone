"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronsUpDownIcon, LogOutIcon, MoonIcon, PlusIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useCreateWorkspace, useWorkspaces } from "@/lib/queries/workspaces";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ShellUser, ShellWorkspace } from "@/components/sidebar/sidebar";

export function WorkspaceSwitcher({
  workspace,
  user,
}: {
  workspace: ShellWorkspace;
  user: ShellUser;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: workspaces } = useWorkspaces();
  const createWorkspace = useCreateWorkspace();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const logout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const submitNewWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    createWorkspace.mutate(
      { name: newName.trim() || "New workspace", ownerId: user.id },
      {
        onSuccess: (ws) => {
          setCreating(false);
          setNewName("");
          router.push(`/w/${ws.id}`);
        },
        onError: (err) => toast.error(err.message),
      }
    );
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 px-2 font-medium">
            <span className="flex size-5 items-center justify-center text-base leading-none">
              {workspace.icon ?? "📓"}
            </span>
            <span className="truncate">{workspace.name}</span>
            <ChevronsUpDownIcon className="text-muted-foreground ml-auto size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
            {user.email}
          </DropdownMenuLabel>
          {(workspaces ?? []).map((ws) => (
            <DropdownMenuItem key={ws.id} onClick={() => router.push(`/w/${ws.id}`)}>
              <span className="flex size-4 items-center justify-center">{ws.icon ?? "📓"}</span>
              <span className="truncate">{ws.name}</span>
              {ws.id === workspace.id && <CheckIcon className="ml-auto" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onClick={() => setCreating(true)}>
            <PlusIcon />
            New workspace
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
            {resolvedTheme === "dark" ? <SunIcon /> : <MoonIcon />}
            {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={logout}>
            <LogOutIcon />
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New workspace</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitNewWorkspace} className="flex flex-col gap-4">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Workspace name"
              autoFocus
            />
            <DialogFooter>
              <Button type="submit" disabled={createWorkspace.isPending}>
                {createWorkspace.isPending ? "Creating…" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
