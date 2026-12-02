"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { Input } from "../ui/input";

type PasswordInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "type" | "className"
> & {
  className?: string;
};

// A password field with a button that shows or hides the typed password.
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const toggle = useCallback(() => setVisible((current) => !current), []);

  return (
    <div className="relative">
      <Input
        {...props}
        className={`pr-10 ${className ?? ""}`}
        type={visible ? "text" : "password"}
      />
      <button
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
        onClick={toggle}
        title={visible ? "Hide password" : "Show password"}
        type="button"
      >
        {visible ? (
          <EyeOffIcon aria-hidden="true" className="size-4" />
        ) : (
          <EyeIcon aria-hidden="true" className="size-4" />
        )}
      </button>
    </div>
  );
}
