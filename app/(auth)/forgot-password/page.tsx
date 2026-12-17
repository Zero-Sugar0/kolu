import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "../email-actions";

type PageProps = {
  searchParams: Promise<{ sent?: string; error?: string }>;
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
  const { sent, error } = await searchParams;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Forgot your password?
      </h1>
      {sent ? (
        <p className="text-sm text-muted-foreground" role="status">
          If an account exists for that email, we&apos;ve sent a link to choose
          a new password. The link works for one hour.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a link to reset your
            password.
          </p>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              Enter a valid email address.
            </p>
          ) : null}
          <form action={requestPasswordReset} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label
                className="font-normal text-muted-foreground"
                htmlFor="email"
              >
                Email
              </Label>
              <Input
                autoComplete="email"
                autoFocus
                id="email"
                name="email"
                required
                type="email"
              />
            </div>
            <Button type="submit">Send reset link</Button>
          </form>
        </>
      )}
      <Link
        className="text-[13px] text-foreground underline-offset-4 hover:underline"
        href="/login"
      >
        Back to sign in
      </Link>
    </>
  );
}
