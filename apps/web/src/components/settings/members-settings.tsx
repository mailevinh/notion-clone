"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon, CopyIcon, LinkIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  useCreateInvite,
  useInvites,
  useRemoveMember,
  useRevokeInvite,
  useWorkspaceMembers,
} from "@/lib/queries/workspaces";

function inviteUrl(token: string) {
  return `${window.location.origin}/invite/${token}`;
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Invite link copied");
  } catch {
    // Webviews without clipboard permission: show the link for manual copy.
    window.prompt("Copy this invite link:", text);
  }
}

export function MembersSettings({
  workspaceId,
  currentUserId,
  isOwner,
}: {
  workspaceId: string;
  currentUserId: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const { data: members } = useWorkspaceMembers(workspaceId);
  const { data: invites } = useInvites(workspaceId);
  const removeMember = useRemoveMember(workspaceId);
  const createInvite = useCreateInvite(workspaceId);
  const revokeInvite = useRevokeInvite(workspaceId);

  const newInvite = () => {
    createInvite.mutate(
      { createdBy: currentUserId, expiresInDays: 7 },
      {
        onSuccess: (invite) => void copyToClipboard(inviteUrl(invite.token)),
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const kick = (userId: string, isSelf: boolean) => {
    removeMember.mutate(userId, {
      onSuccess: () => {
        if (isSelf) {
          toast.success("You left the workspace");
          router.push("/onboarding");
          router.refresh();
        } else {
          toast.success("Member removed");
        }
      },
      onError: (err) => toast.error(err.message),
    });
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-10">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground -ml-2 gap-2"
          onClick={() => router.push(`/w/${workspaceId}`)}
        >
          <ArrowLeftIcon />
          Back to workspace
        </Button>
        <h1 className="mt-2 text-2xl font-semibold">Settings &amp; members</h1>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-medium">Invite links</h2>
            <p className="text-muted-foreground text-sm">
              Anyone with a link can join this workspace. Links expire after 7 days.
            </p>
          </div>
          <Button onClick={newInvite} disabled={createInvite.isPending}>
            <LinkIcon />
            New invite link
          </Button>
        </div>
        {!!invites?.length && (
          <div className="flex flex-col gap-1 rounded-md border p-2">
            {invites.map((invite) => {
              const expired = invite.expires_at && new Date(invite.expires_at) < new Date();
              return (
                <div key={invite.id} className="flex items-center gap-2 px-1 py-1 text-sm">
                  <code className="text-muted-foreground truncate text-xs">
                    …/invite/{invite.token.slice(0, 12)}…
                  </code>
                  <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                    {expired
                      ? "expired"
                      : invite.expires_at
                        ? `expires ${new Date(invite.expires_at).toLocaleDateString()}`
                        : "never expires"}
                    {" · "}
                    {invite.use_count} used
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Copy invite link"
                    onClick={() => void copyToClipboard(inviteUrl(invite.token))}
                  >
                    <CopyIcon className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Revoke invite"
                    onClick={() =>
                      revokeInvite.mutate(invite.id, {
                        onSuccess: () => toast.success("Invite revoked"),
                        onError: (err) => toast.error(err.message),
                      })
                    }
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Members</h2>
        <div className="flex flex-col gap-1">
          {(members ?? []).map((member) => {
            const profile = member.profiles;
            const isSelf = member.user_id === currentUserId;
            const name = profile?.display_name || "Unknown";
            return (
              <div key={member.user_id} className="flex items-center gap-3 rounded-md px-1 py-2">
                <Avatar className="size-7">
                  {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={name} />}
                  <AvatarFallback className="text-xs">
                    {name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {name}
                    {isSelf && <span className="text-muted-foreground"> (you)</span>}
                  </p>
                </div>
                <span className="text-muted-foreground ml-auto text-xs capitalize">
                  {member.role}
                </span>
                {isSelf && member.role !== "owner" && (
                  <Button variant="outline" size="sm" onClick={() => kick(member.user_id, true)}>
                    Leave
                  </Button>
                )}
                {isOwner && !isSelf && (
                  <Button variant="outline" size="sm" onClick={() => kick(member.user_id, false)}>
                    Remove
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
