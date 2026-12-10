import {
  AudioLinesIcon,
  CalendarClockIcon,
  Globe2Icon,
  KeyRoundIcon,
  ListChecksIcon,
  MessageSquareTextIcon,
} from "lucide-react";
import type { ReactNode } from "react";

type BentoCardProps = {
  children: ReactNode;
  className?: string;
  description: string;
  icon: typeof Globe2Icon;
  title: string;
};

function BentoCard({
  children,
  className = "",
  description,
  icon: Icon,
  title,
}: BentoCardProps) {
  return (
    <article
      className={`flex flex-col gap-5 rounded-3xl bg-card p-6 shadow-card md:p-7 ${className}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-yed-accent/10 text-foreground"
        >
          <Icon size={17} strokeWidth={1.75} />
        </span>
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-secondary-foreground">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-auto">{children}</div>
    </article>
  );
}

const pillClass =
  "rounded-full border border-border px-3 py-1 text-xs font-medium";

export function HomeBento() {
  return (
    <section aria-labelledby="bento-title" className="mt-28">
      <div className="max-w-2xl">
        <p className="text-xs font-medium tracking-[0.18em] text-secondary-foreground uppercase">
          What Yed does
        </p>
        <h2
          className="font-display mt-4 text-balance text-4xl leading-[1.02] tracking-tight sm:text-6xl"
          id="bento-title"
        >
          Everything in one place.{" "}
          <span className="text-muted-foreground">Nothing left in a tab.</span>
        </h2>
      </div>

      <div className="mt-12 grid gap-4 md:grid-cols-3">
        <BentoCard
          className="md:col-span-2"
          description="Search the live web, compare competitors and move through real sites, including signing in with saved access."
          icon={Globe2Icon}
          title="Research without the tab juggling."
        >
          <div className="rounded-2xl bg-foreground p-4 text-background sm:p-5">
            <div aria-hidden="true" className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-background/40" />
              <span className="size-2.5 rounded-full bg-background/40" />
              <span className="size-2.5 rounded-full bg-background/40" />
            </div>
            <ul className="mt-5 grid gap-2.5 text-sm">
              <li className="flex items-center justify-between gap-3 rounded-xl bg-background/10 px-3 py-2.5">
                <span>Competitor pricing pages</span>
                <span className="text-xs text-background/70">3 sites</span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-xl bg-background/10 px-3 py-2.5">
                <span>Search demand for the category</span>
                <span className="text-xs text-background/70">Reading</span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-xl bg-background/10 px-3 py-2.5">
                <span>Recent product announcements</span>
                <span className="text-xs text-background/70">Queued</span>
              </li>
            </ul>
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-background/15">
              <div className="h-full w-3/5 rounded-full bg-yed-accent" />
            </div>
            <p className="mt-2 text-xs text-background/70">Comparing sources</p>
          </div>
        </BentoCard>

        <div className="flex flex-col gap-4">
          <BentoCard
            className="flex-1"
            description="Answer inbound calls and place approved outbound calls, then capture the outcome."
            icon={AudioLinesIcon}
            title="Make the conversation happen."
          >
            <div className="flex flex-col gap-3 text-sm">
              <p className="self-start rounded-2xl rounded-bl-md bg-secondary px-4 py-2.5">
                Confirmed for Thursday at 2pm.
              </p>
              <p className="self-end rounded-md bg-yed-accent/15 px-2.5 py-1 text-xs font-medium">
                Call summary saved
              </p>
            </div>
          </BentoCard>

          <BentoCard
            className="flex-1"
            description="Saved logins stay in a user-scoped vault. Sensitive actions can wait for your approval."
            icon={KeyRoundIcon}
            title="Access without exposing credentials."
          >
            <ul className="grid gap-2 text-sm">
              <li className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
                <span>Business email</span>
                <span className="text-xs text-secondary-foreground">
                  Connected
                </span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
                <span>Supplier portal</span>
                <span className="text-xs text-secondary-foreground">
                  Approval needed
                </span>
              </li>
            </ul>
          </BentoCard>
        </div>

        <BentoCard
          description="Join Google Meet, Zoom or Webex to follow the discussion and turn decisions into follow-through."
          icon={CalendarClockIcon}
          title="A teammate in the room."
        >
          <div className="flex flex-wrap gap-2">
            <span className={pillClass}>Google Meet</span>
            <span className={pillClass}>Zoom</span>
            <span className={pillClass}>Webex</span>
          </div>
        </BentoCard>

        <BentoCard
          description="Missions plan, act and check progress for hours or days. Pause, adjust or stop them at any time."
          icon={ListChecksIcon}
          title="Work that carries on."
        >
          <div>
            <p className="text-xs text-secondary-foreground">Step 3 of 4</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full w-3/4 rounded-full bg-yed-accent" />
            </div>
          </div>
        </BentoCard>

        <BentoCard
          description="Message Yed from iMessage, Slack, Telegram or WhatsApp, and keep work moving where your team already talks."
          icon={MessageSquareTextIcon}
          title="Talk to Yed where you already are."
        >
          <div className="flex flex-wrap gap-2">
            <span className={pillClass}>iMessage</span>
            <span className={pillClass}>Slack</span>
            <span className={pillClass}>Telegram</span>
            <span className={pillClass}>WhatsApp</span>
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
