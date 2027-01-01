"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
import { safeNextPath } from "@/lib/auth/redirects";
import { type RegisterActionState, register } from "../actions";

function RegisterForm() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [state, formAction] = useActionState<RegisterActionState, FormData>(
    register,
    { status: "idle" }
  );

  useEffect(() => {
    if (state.status === "user_exists") {
      toast({ description: "Account already exists!", type: "error" });
    } else if (state.status === "failed") {
      toast({ description: "Failed to create account!", type: "error" });
    } else if (state.status === "rate_limited") {
      toast({
        description:
          "Too many sign-up attempts. Wait a few minutes and try again.",
        type: "error",
      });
    } else if (state.status === "invalid_data") {
      toast({
        description: "Failed validating your submission!",
        type: "error",
      });
    }
  }, [state.status]);

  const handleSubmit = useCallback(
    (formData: FormData) => {
      setEmail(formData.get("email") as string);
      formAction(formData);
    },
    [formAction]
  );

  if (state.status === "verify_email") {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">
          Check your email
        </h1>
        <p className="text-sm text-muted-foreground">
          {state.emailSent === false
            ? `Your account is ready, but we couldn't send the confirmation email to ${state.email}. Go to sign in and choose “Send a new link”.`
            : `We sent a link to ${state.email}. Open it to confirm your address, then sign in. The link works for 24 hours.`}
        </p>
        <Link
          className="text-[13px] text-foreground underline-offset-4 hover:underline"
          href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
        >
          Go to sign in
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create account</h1>
      <p className="text-sm text-muted-foreground">Get started for free</p>
      <AuthForm action={handleSubmit} defaultEmail={email} showNameFields>
        {next ? <input name="next" type="hidden" value={next} /> : null}
        <SubmitButton isSuccessful={false}>Sign up</SubmitButton>
        <p className="text-center text-[12px] text-muted-foreground leading-relaxed">
          By continuing, you agree to our{" "}
          <Link
            className="text-foreground underline-offset-4 hover:underline"
            href="/terms"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            className="text-foreground underline-offset-4 hover:underline"
            href="/privacy"
          >
            Privacy Policy
          </Link>
          .
        </p>
        <p className="text-center text-[13px] text-muted-foreground">
          {"Have an account? "}
          <Link
            className="text-foreground underline-offset-4 hover:underline"
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          >
            Sign in
          </Link>
        </p>
      </AuthForm>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
