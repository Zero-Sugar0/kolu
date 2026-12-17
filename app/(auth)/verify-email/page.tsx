import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { safeNextPath } from "@/lib/auth/redirects";
import { confirmEmail } from "../email-actions";

type PageProps = {
  searchParams: Promise<{ token?: string; next?: string; error?: string }>;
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
  const { token, next, error } = await searchParams;
  const nextPath = safeNextPath(next);

  if (!token) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">
          Confirm your email
        </h1>
        <p className="text-sm text-muted-foreground">
          This link is missing its code. Open the newest email we sent you, or
          ask for a new link from the sign-in page.
        </p>
        <Link
          className="text-[13px] text-foreground underline-offset-4 hover:underline"
          href="/login"
        >
          Back to sign in
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Confirm your email
      </h1>
      <p className="text-sm text-muted-foreground">
        Confirm this address to activate your account.
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          This link has expired or was already used. Sign in to get a new one.
        </p>
      ) : null}
      <form action={confirmEmail} className="flex flex-col gap-4">
        <input name="token" type="hidden" value={token} />
        {nextPath ? <input name="next" type="hidden" value={nextPath} /> : null}
        <Button type="submit">Confirm email</Button>
      </form>
    </>
  );
}
