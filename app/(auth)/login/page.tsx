"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Suspense,
  useActionState,
  useCallback,
  useEffect,
  useState,
} from "react";

import { AuthForm } from "@/components/chat/auth-form";
import { SubmitButton } from "@/components/chat/submit-button";
import { toast } from "@/components/chat/toast";
import { Button } from "@/components/ui/button";
import { safeNextPath } from "@/lib/auth/redirects";
import { type LoginActionState, login } from "../actions";
import { resendConfirmation } from "../email-actions";

function LoginForm() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [isSuccessful, setIsSuccessful] = useState(false);

  const [state, formAction] = useActionState<LoginActionState, FormData>(
    login,
    { status: "idle" }
  );

  const { update: updateSession } = useSession();

  // biome-ignore lint/correctness/useExhaustiveDependencies: updateSession is a stable ref
  useEffect(() => {
    if (state.status === "failed") {
      toast({ description: "Invalid credentials!", type: "error" });
    } else if (state.status === "rate_limited") {
      toast({
        description:
          "Too many sign-in attempts. Wait a few minutes and try again.",
        type: "error",
      });
    } else if (state.status === "invalid_data") {
      toast({
        description: "Failed validating your submission!",
        type: "error",
      });
    } else if (state.status === "success") {
      setIsSuccessful(true);
      updateSession();
      window.location.assign(next ?? "/chat");
    }
  }, [state.status]);

  const handleSubmit = useCallback(
    (formData: FormData) => {
      setEmail(formData.get("email") as string);
      formAction(formData);
    },
    [formAction]
  );

  const notice =
    params.get("verified") === "1"
      ? "Your email is confirmed. Sign in to continue."
      : params.get("reset") === "1"
        ? "Your password is updated. Sign in with the new one."
        : params.get("resent") === "1"
          ? "If that account still needs confirming, we've sent a new link."
          : null;

  if (state.status === "unverified") {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">
          Confirm your email
        </h1>
        <p className="text-sm text-muted-foreground">
          Your account is waiting for confirmation. Open the link we sent to{" "}
          {state.email} when you signed up. Need a new one?
        </p>
        <form action={resendConfirmation} className="flex flex-col gap-4">
          <input name="email" type="hidden" value={state.email ?? email} />
          {next ? <input name="next" type="hidden" value={next} /> : null}
          <Button type="submit" variant="outline">
            Send a new link
          </Button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="text-sm text-muted-foreground">
        Sign in to your account to continue
      </p>
      {notice ? (
        <p className="text-sm text-muted-foreground" role="status">
          {notice}
        </p>
      ) : null}
      <AuthForm action={handleSubmit} defaultEmail={email}>
        {next ? <input name="next" type="hidden" value={next} /> : null}
        <SubmitButton isSuccessful={isSuccessful}>Sign in</SubmitButton>
        <p className="text-center text-[13px] text-muted-foreground">
          <Link
            className="text-foreground underline-offset-4 hover:underline"
            href="/forgot-password"
          >
            Forgot your password?
          </Link>
        </p>
        <p className="text-center text-[13px] text-muted-foreground">
          {"No account? "}
          <Link
            className="text-foreground underline-offset-4 hover:underline"
            href={
              next ? `/register?next=${encodeURIComponent(next)}` : "/register"
            }
          >
            Sign up
          </Link>
        </p>
      </AuthForm>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
