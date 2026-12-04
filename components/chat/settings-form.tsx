"use client";

import { CheckIcon, ChevronLeftIcon, CircleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import {
  changeUserPassword,
  type SettingsActionState,
  updateProfileName,
} from "@/app/(chat)/settings/actions";
import { ChannelsSettings } from "@/components/chat/channels-settings";
import { PasswordInput } from "@/components/chat/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const idle: SettingsActionState = { status: "idle" };

function StatusMessage({ state }: { state: SettingsActionState }) {
  if (!state.message || state.status === "idle") {
    return null;
  }

  const success = state.status === "success";
  const Icon = success ? CheckIcon : CircleAlertIcon;

  return (
    <p
      aria-live="polite"
      className={`flex items-center gap-2 text-sm ${
        success ? "text-foreground" : "text-destructive"
      }`}
      role="status"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {state.message}
    </p>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="mb-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function SettingsForm({
  activeTab,
  channelConnections,
  name,
  email,
  canChangePassword,
  slackReady,
  telegramReady,
}: {
  activeTab: "account" | "channels";
  channelConnections: {
    createdAt: string;
    id: string;
    preferredForUpdates: boolean;
    provider: "slack" | "telegram";
  }[];
  name: string;
  email: string;
  canChangePassword: boolean;
  slackReady: boolean;
  telegramReady: boolean;
}) {
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileName,
    idle
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    changeUserPassword,
    idle
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-3">
        <Link
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          href="/"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-4" />
          Back to chat
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeTab === "channels"
              ? "Continue your Kolu conversations across messaging channels."
              : "Manage your profile and sign-in details."}
          </p>
        </div>
      </header>

      <nav
        aria-label="Settings sections"
        className="flex w-fit max-w-full items-center gap-1 rounded-xl border border-border/70 bg-muted/40 p-1"
      >
        <Link
          aria-current={activeTab === "account" ? "page" : undefined}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "account"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
          href="/settings"
        >
          Account
        </Link>
        <Link
          aria-current={activeTab === "channels" ? "page" : undefined}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "channels"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
          href="/settings?tab=channels"
        >
          Channels
        </Link>
      </nav>

      {activeTab === "channels" ? (
        <ChannelsSettings
          connections={channelConnections}
          slackReady={slackReady}
          telegramReady={telegramReady}
        />
      ) : (
        <>
          <Section
            description="Your name and the email you sign in with."
            title="Profile"
          >
            <form action={profileAction} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="settings-name">Name</Label>
                <Input
                  autoComplete="name"
                  defaultValue={name}
                  id="settings-name"
                  maxLength={80}
                  name="name"
                  placeholder="Your name"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="settings-email">Email</Label>
                <Input
                  aria-describedby="settings-email-hint"
                  className="text-muted-foreground"
                  disabled
                  id="settings-email"
                  readOnly
                  type="email"
                  value={email}
                />
                <p
                  className="text-xs text-muted-foreground"
                  id="settings-email-hint"
                >
                  Email cannot be changed here.
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <StatusMessage state={profileState} />
                <Button
                  className="ml-auto"
                  disabled={profilePending}
                  type="submit"
                >
                  {profilePending ? "Saving…" : "Save name"}
                </Button>
              </div>
            </form>
          </Section>

          <Section
            description={
              canChangePassword
                ? "Enter your current password to set a new one."
                : "Guest accounts do not have a password. Create an account to set one."
            }
            title="Password"
          >
            {canChangePassword ? (
              <form action={passwordAction} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="settings-current-password">
                    Current password
                  </Label>
                  <PasswordInput
                    autoComplete="current-password"
                    id="settings-current-password"
                    name="currentPassword"
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="settings-new-password">New password</Label>
                    <PasswordInput
                      autoComplete="new-password"
                      id="settings-new-password"
                      maxLength={64}
                      minLength={6}
                      name="newPassword"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="settings-confirm-password">
                      Confirm new password
                    </Label>
                    <PasswordInput
                      autoComplete="new-password"
                      id="settings-confirm-password"
                      maxLength={64}
                      minLength={6}
                      name="confirmPassword"
                      required
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <StatusMessage state={passwordState} />
                  <Button
                    className="ml-auto"
                    disabled={passwordPending}
                    type="submit"
                  >
                    {passwordPending ? "Updating…" : "Update password"}
                  </Button>
                </div>
              </form>
            ) : null}
          </Section>
        </>
      )}
    </div>
  );
}
