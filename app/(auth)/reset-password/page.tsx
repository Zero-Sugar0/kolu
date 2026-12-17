import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPassword } from "../email-actions";

type PageProps = {
  searchParams: Promise<{ token?: string; error?: string }>;
};

// Search params are read per request. Cache Components requires that work to
// sit inside Suspense, so the page shell renders at build time.
export default function Page(props: PageProps) {
  return (
    <Suspense fallback={null}>
      <PageContent {...props} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: PageProps) {
  const { token, error } = await searchParams;

  if (!token) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">
          Reset your password
        </h1>
        <p className="text-sm text-muted-foreground">
          This link is missing its code. Request a new reset link to continue.
        </p>
        <Link
          className="text-[13px] text-foreground underline-offset-4 hover:underline"
          href="/forgot-password"
        >
          Request a new link
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Choose a new password
      </h1>
      {error === "expired" ? (
        <p className="text-sm text-destructive" role="alert">
          This link has expired or was already used.{" "}
          <Link
            className="underline underline-offset-4"
            href="/forgot-password"
          >
            Request a new one
          </Link>
          .
        </p>
      ) : null}
      {error === "password" ? (
        <p className="text-sm text-destructive" role="alert">
          Use at least 6 characters.
        </p>
      ) : null}
      <form action={resetPassword} className="flex flex-col gap-4">
        <input name="token" type="hidden" value={token} />
        <div className="flex flex-col gap-2">
          <Label
            className="font-normal text-muted-foreground"
            htmlFor="password"
          >
            New password
          </Label>
          <Input
            autoComplete="new-password"
            autoFocus
            id="password"
            minLength={6}
            name="password"
            required
            type="password"
          />
        </div>
        <Button type="submit">Save password</Button>
      </form>
    </>
  );
}
