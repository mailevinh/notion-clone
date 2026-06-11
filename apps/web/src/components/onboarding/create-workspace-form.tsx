"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateWorkspaceForm({
  userId,
  suggestedName,
}: {
  userId: string;
  suggestedName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(suggestedName);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("workspaces")
      .insert({ name: name.trim() || suggestedName, owner_id: userId })
      .select("id")
      .single();
    if (error || !data) {
      toast.error(error?.message ?? "Could not create workspace");
      setBusy(false);
      return;
    }
    router.push(`/w/${data.id}`);
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl font-semibold">Create your workspace</h1>
        <p className="text-muted-foreground text-sm">
          A home for your pages. You can invite friends to it later.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ws-name">Workspace name</Label>
        <Input
          id="ws-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="My workspace"
          required
          autoFocus
        />
      </div>
      <Button type="submit" disabled={busy}>
        {busy ? "Creating…" : "Create workspace"}
      </Button>
    </form>
  );
}
