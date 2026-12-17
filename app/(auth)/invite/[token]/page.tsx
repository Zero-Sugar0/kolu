import Link from "next/link";
import { Suspense } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { normalizeEmail } from "@/lib/auth/token-core";
import { lookupInvite } from "@/lib/workspace/queries";
import { auth } from "../../auth";
import { acceptInviteAction } from "../actions";

const REASONS: Record<string, string> = {
  email_mismatch:
    "This invitation was sent to a different email address. Sign in with that address to join.",
  has_own_chats:
    "This account already has chats of its own, so it can't join a team. Use a new account.",
  has_own_plan:
    "This account has its own plan, so it can't join a team. Sign in with a different account.",
  in_other_team:
    "This account already belongs to another team. Leave that team first.",
  invalid: "This invitation can't be used anymore.",
  owns_team: "This account already runs a team, so it can't join another one.",
};

type PageProps = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
};

// The invitation is read per request. Cache Components requires that work to
// sit inside Suspense, so the page shell renders at build time and the
// invitation renders behind the boundary.
export default function Page(props: PageProps) {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">Loading invitation…</p>
      }
    >
      <InvitePage {...props} />
    </Suspense>
  );
}

async function InvitePage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const { error } = await searchParams;
  const invite = await lookupInvite(token);
  const path = `/invite/${encodeURIComponent(token)}`;

  if (invite.status !== "open") {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">
          Invitation closed
        </h1>
        <p className="text-sm text-muted-foreground">
          This invitation has expired, was already used, or was cancelled. Ask
          the person who invited you to send a new one.
        </p>
      </>
    );
  }

  const session = await auth();
  const signedIn = Boolean(
    session?.user?.actorId && session.user.type === "regular"
  );
  const emailParam = encodeURIComponent(invite.email);
  const roleText = invite.role === "admin" ? "an admin" : "a member";

  if (!signedIn) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">
          You&apos;re invited to Yed
        </h1>
        <p className="text-sm text-muted-foreground">
          You&apos;re invited to join a team as {roleText}. Sign in or create an
          account with {invite.email} to accept.
        </p>
        <div className="flex flex-col gap-3">
          <Link
            className={buttonVariants()}
            href={`/login?email=${emailParam}&next=${encodeURIComponent(path)}`}
          >
            Sign in
          </Link>
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={`/register?email=${emailParam}&next=${encodeURIComponent(path)}`}
          >
            Create account
          </Link>
        </div>
      </>
    );
  }

  if (normalizeEmail(session?.user?.email ?? "") !== invite.email) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Wrong account</h1>
        <p className="text-sm text-muted-foreground">
          This invitation is for {invite.email}. You&apos;re signed in as{" "}
          {session?.user?.email}.
        </p>
        <Link
          className="text-[13px] text-foreground underline-offset-4 hover:underline"
          href={`/login?email=${emailParam}&next=${encodeURIComponent(path)}`}
        >
          Sign in with {invite.email}
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Join the team</h1>
      <p className="text-sm text-muted-foreground">
        You&apos;ve been invited to join as {roleText}. You&apos;ll use the
        team&apos;s chats, agents and data from then on.
      </p>
      {error && REASONS[error] ? (
        <p className="text-sm text-destructive" role="alert">
          {REASONS[error]}
        </p>
      ) : null}
      <form action={acceptInviteAction} className="flex flex-col gap-4">
        <input name="token" type="hidden" value={token} />
        <Button type="submit">Accept invitation</Button>
      </form>
    </>
  );
}
