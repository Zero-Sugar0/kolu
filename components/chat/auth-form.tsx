import Form from "next/form";

import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { PasswordInput } from "./password-input";

const fieldClass =
  "h-10 rounded-lg border-border/50 bg-muted/50 text-sm transition-colors focus:border-foreground/20 focus:bg-muted";

export function AuthForm({
  action,
  children,
  defaultEmail = "",
  showNameFields = false,
}: {
  action: NonNullable<
    string | ((formData: FormData) => void | Promise<void>) | undefined
  >;
  children: React.ReactNode;
  defaultEmail?: string;
  showNameFields?: boolean;
}) {
  return (
    <Form action={action} className="flex flex-col gap-4">
      {showNameFields ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label
              className="font-normal text-muted-foreground"
              htmlFor="firstName"
            >
              First name
            </Label>
            <Input
              autoComplete="given-name"
              autoFocus
              className={fieldClass}
              id="firstName"
              maxLength={50}
              name="firstName"
              placeholder="Ada"
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label
              className="font-normal text-muted-foreground"
              htmlFor="lastName"
            >
              Last name
            </Label>
            <Input
              autoComplete="family-name"
              className={fieldClass}
              id="lastName"
              maxLength={50}
              name="lastName"
              placeholder="Lovelace"
              required
            />
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label className="font-normal text-muted-foreground" htmlFor="email">
          Email
        </Label>
        <Input
          autoComplete="email"
          autoFocus={!showNameFields}
          className={fieldClass}
          defaultValue={defaultEmail}
          id="email"
          name="email"
          placeholder="you@company.com"
          required
          type="email"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label className="font-normal text-muted-foreground" htmlFor="password">
          Password
        </Label>
        <PasswordInput
          autoComplete={showNameFields ? "new-password" : "current-password"}
          className={fieldClass}
          id="password"
          name="password"
          placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
          required
        />
      </div>

      {children}
    </Form>
  );
}
