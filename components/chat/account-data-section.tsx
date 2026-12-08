"use client";

import { useActionState } from "react";
import { requestAccountDeletion } from "@/app/(chat)/settings/account-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// The owner's own data and account closure. Both are required for a business
// account: a copy of the data, and a way to close the account.
export function AccountDataSection({ email }: { email: string }) {
  const [state, action, pending] = useActionState(requestAccountDeletion, {});
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-5">
          <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
            Your data
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Download a copy of your profile, chats, knowledge, and usage as a
            JSON file.
          </p>
        </div>
        <a
          className={buttonVariants({ size: "sm", variant: "outline" })}
          download
          href="/api/account/export"
        >
          Download my data
        </a>
      </section>

      <section className="rounded-2xl border border-destructive/40 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-5">
          <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-destructive">
            Delete account
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This signs you out and blocks sign-in to {email}. Your data is then
            removed. This cannot be undone.
          </p>
        </div>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="delete-confirm">Type your email to confirm</Label>
            <Input
              autoComplete="off"
              id="delete-confirm"
              name="confirm"
              placeholder={email}
              required
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {state.error ? (
              <p className="text-destructive text-sm" role="alert">
                {state.error}
              </p>
            ) : (
              <span />
            )}
            <Button disabled={pending} type="submit" variant="destructive">
              {pending ? "Deleting…" : "Delete my account"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
