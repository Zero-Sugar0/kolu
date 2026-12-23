import { CheckIcon, PhoneIncomingIcon } from "lucide-react";
import Image from "next/image";

// An editorial "day with Yed" composition: the desk photograph with three quiet
// status cards for calls, meetings and scheduled work.
export function HomeProductPanel() {
  return (
    <figure
      aria-label="A day with Yed: a call answered, meeting notes posted, and a weekly check in progress"
      className="relative mx-auto w-full max-w-xl"
    >
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] border sm:aspect-[5/5]"
        style={{ borderColor: "var(--yed-line)" }}
      >
        <Image
          alt="A desk with a notebook and a checked task list"
          className="yed-settle object-cover grayscale-[35%]"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 560px"
          src="/landing/hero-desk.png"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#18181b]/35 via-transparent to-transparent"
        />
      </div>

      <div
        className="relative -mt-16 ml-4 mr-4 rounded-2xl border p-4 shadow-float backdrop-blur-md sm:absolute sm:top-6 sm:-left-8 sm:mt-0 sm:mr-0 sm:w-72"
        style={{
          background: "color-mix(in srgb, var(--yed-surface) 92%, transparent)",
          borderColor: "var(--yed-line)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs font-medium tracking-[0.14em] text-secondary-foreground uppercase">
            <PhoneIncomingIcon aria-hidden="true" size={14} />
            Incoming call
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
            <span
              aria-hidden="true"
              className="yed-live-dot size-1.5 rounded-full bg-foreground"
            />
            Answered
          </span>
        </div>
        <p className="yed-display mt-3 text-xl leading-snug">
          Caller booked a visit.
        </p>
        <p className="mt-1 text-xs text-secondary-foreground">
          Recorded in your call history · Notice sent
        </p>
      </div>

      <div
        className="relative mx-4 mt-3 rounded-2xl border p-4 shadow-float sm:absolute sm:right-[-1.5rem] sm:bottom-24 sm:mx-0 sm:mt-0 sm:w-72"
        style={{
          background: "var(--yed-surface)",
          borderColor: "var(--yed-line)",
        }}
      >
        <p className="text-xs font-medium tracking-[0.14em] text-secondary-foreground uppercase">
          After the meeting
        </p>
        <ul className="mt-3 grid gap-2 text-sm">
          <li className="flex items-center gap-2">
            <CheckIcon aria-hidden="true" size={14} />
            Next steps posted in the chat
          </li>
          <li className="flex items-center gap-2">
            <CheckIcon aria-hidden="true" size={14} />
            Tasks created
          </li>
        </ul>
      </div>

      <div className="yed-invert relative mx-4 mt-3 rounded-2xl p-4 shadow-float sm:absolute sm:bottom-[-1.75rem] sm:left-8 sm:mx-0 sm:mt-0 sm:w-64">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium tracking-[0.14em] uppercase opacity-70">
            Weekly lead check
          </span>
          <span className="opacity-70">Running</span>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/15">
          <div className="yed-fill h-full w-2/3 rounded-full bg-[#f4f3ef]" />
        </div>
        <p className="mt-2 text-xs opacity-70">
          Each step marked as it completes
        </p>
      </div>
    </figure>
  );
}
