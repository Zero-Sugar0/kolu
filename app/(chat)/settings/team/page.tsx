import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppPageShell } from "@/components/app/app-page-shell";
import { SettingsNav } from "@/components/chat/settings-nav";
import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getUserById } from "@/lib/db/queries";
import { listMembers, listOpenInvites } from "@/lib/workspace/queries";
import {
  canChangeRole,
  canManageTeam,
  canRemove,
  type WorkspaceRole,
} from "@/lib/workspace/rules";
import {
  cancelInvite,
  changeRole,
  inviteMember,
  leaveTeam,
  removeTeamMember,
} from "./actions";

const NOTICES: Record<string, string> = {
  invited: "Invitation sent.",
  removed: "Member removed.",
  revoked: "Invitation cancelled.",
  updated: "Role updated.",
};

const ERRORS: Record<string, string> = {
  already_in_team: "That person already belongs to another team.",
  already_member: "That person is already on this team.",
  forbidden: "You don't have permission to do that.",
  invalid: "Check the details and try again.",
  send_failed: "We couldn't send the invitation email. Try again in a moment.",
};

const ROLE_LABEL: Record<WorkspaceRole, string> = {
  admin: "Admin",
  member: "Member",
  owner: "Owner",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { notice, error } = await searchParams;
  const session = await auth();
  if (!session?.user?.actorId || session.user.type === "guest") {
    redirect("/login");
  }
  const { role, id: workspaceId } = session.user;
  const manage = canManageTeam(role);

  const [owner, members, invites] = await Promise.all([
    getUserById(workspaceId),
    listMembers(workspaceId),
    manage ? listOpenInvites(workspaceId) : Promise.resolve([]),
  ]);
  const workspaceName = owner?.name ?? owner?.email ?? "Your";

  return (
    <AppPageShell width="form">
      <header className="flex items-start gap-3">
        <SidebarToggle className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h1 className="font-semibold text-2xl tracking-[-0.025em]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {role === "owner"
              ? "Invite people to work in your workspace. They use your chats, agents and plan."
              : `You're in ${workspaceName}'s workspace as ${ROLE_LABEL[role].toLowerCase()}. Your chats and plan are shared with the team.`}
          </p>
        </div>
      </header>

      <SettingsNav activeTab="team" />

      {notice && NOTICES[notice] ? (
        <p className="text-sm text-muted-foreground" role="status">
          {NOTICES[notice]}
        </p>
      ) : null}
      {error && ERRORS[error] ? (
        <p className="text-sm text-destructive" role="alert">
          {ERRORS[error]}
        </p>
      ) : null}

      {manage ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Invite someone</h2>
          <form
            action={inviteMember}
            className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end"
          >
            <div className="flex flex-col gap-2">
              <Label
                className="font-normal text-muted-foreground"
                htmlFor="invite-email"
              >
                Email
              </Label>
              <Input id="invite-email" name="email" required type="email" />
            </div>
            <div className="flex flex-col gap-2">
              <Label
                className="font-normal text-muted-foreground"
                htmlFor="invite-role"
              >
                Role
              </Label>
              <select
                className="h-9 rounded-md border border-border/50 bg-background px-2 text-sm"
                id="invite-role"
                name="role"
              >
                <option value="member">Member</option>
                {role === "owner" ? <option value="admin">Admin</option> : null}
              </select>
            </div>
            <Button type="submit">Send invite</Button>
          </form>
          <p className="text-xs text-muted-foreground">
            Members use the workspace&apos;s chats and agents. Admins also
            invite and remove members. Only the owner manages billing.
          </p>
        </section>
      ) : null}

      {manage && invites.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Pending invitations</h2>
          <ul className="divide-y divide-border/50 rounded-xl border border-border/50">
            {invites.map((invite) => (
              <li
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                key={invite.id}
              >
                <span className="min-w-0 truncate">
                  {invite.email}
                  <span className="ml-2 text-muted-foreground">
                    {ROLE_LABEL[invite.role as WorkspaceRole] ?? "Member"}
                  </span>
                </span>
                <form action={cancelInvite}>
                  <input name="inviteId" type="hidden" value={invite.id} />
                  <Button size="sm" type="submit" variant="ghost">
                    Cancel
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Members</h2>
        <ul className="divide-y divide-border/50 rounded-xl border border-border/50">
          <li className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="min-w-0 truncate">
              {owner?.name ?? owner?.email}
            </span>
            <span className="text-muted-foreground">Owner</span>
          </li>
          {members.map((member) => {
            const memberRole = member.role as WorkspaceRole;
            const canEdit = role === "owner";
            const canDrop = canRemove(role, memberRole);
            return (
              <li
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                key={member.userId}
              >
                <span className="min-w-0 truncate">
                  {member.name ?? member.email}
                  <span className="ml-2 text-muted-foreground">
                    {member.email}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  {canEdit && canChangeRole(role, memberRole) ? (
                    <form
                      action={changeRole}
                      className="flex items-center gap-2"
                    >
                      <input
                        name="userId"
                        type="hidden"
                        value={member.userId}
                      />
                      <select
                        className="h-8 rounded-md border border-border/50 bg-background px-2 text-sm"
                        defaultValue={memberRole}
                        name="role"
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                      <Button size="sm" type="submit" variant="outline">
                        Save
                      </Button>
                    </form>
                  ) : (
                    <span className="text-muted-foreground">
                      {ROLE_LABEL[memberRole]}
                    </span>
                  )}
                  {canDrop ? (
                    <form action={removeTeamMember}>
                      <input
                        name="userId"
                        type="hidden"
                        value={member.userId}
                      />
                      <Button size="sm" type="submit" variant="ghost">
                        Remove
                      </Button>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {role === "member" ? (
        <form action={leaveTeam}>
          <Button type="submit" variant="outline">
            Leave team
          </Button>
        </form>
      ) : null}
    </AppPageShell>
  );
}
