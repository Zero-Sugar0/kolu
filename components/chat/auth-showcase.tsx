import {
  CalendarCheckIcon,
  CheckIcon,
  PhoneIncomingIcon,
  ShieldCheckIcon,
} from "lucide-react";

const bars = [
  6, 12, 18, 9, 15, 20, 11, 7, 14, 19, 10, 16, 8, 13, 17, 9, 5, 11,
].map((height, index) => ({ delay: index * 90, height, id: `bar-${index}` }));

// Decorative brand panel for the auth pages. Purely visual: a slowly turning
// set of concentric rings and arcs, with three small product-state cards for
// calls, meetings and approval. Motion stops under prefers-reduced-motion.
export function AuthShowcase() {
  return (
    <aside
      aria-hidden="true"
      className="yed-auth-showcase yed-invert relative flex h-full min-h-[calc(100dvh-1.5rem)] flex-col justify-between overflow-hidden rounded-[1.75rem] p-10 2xl:p-14"
    >
      <div className="yed-auth-grid absolute inset-0" />

      <svg
        className="yed-auth-rings -translate-x-1/2 -translate-y-1/2 absolute top-1/2 left-1/2 h-[140%] w-[140%]"
        fill="none"
        viewBox="0 0 800 800"
      >
        <circle
          cx="400"
          cy="400"
          r="360"
          stroke="currentColor"
          strokeOpacity="0.1"
        />
        <circle
          cx="400"
          cy="400"
          r="290"
          stroke="currentColor"
          strokeOpacity="0.14"
        />
        <circle
          className="yed-auth-spin"
          cx="400"
          cy="400"
          r="290"
          stroke="currentColor"
          strokeDasharray="2 14"
          strokeOpacity="0.45"
        />
        <circle
          cx="400"
          cy="400"
          r="215"
          stroke="currentColor"
          strokeOpacity="0.12"
        />
        <circle
          className="yed-auth-spin-rev"
          cx="400"
          cy="400"
          r="215"
          stroke="currentColor"
          strokeDasharray="180 1170"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <circle
          cx="400"
          cy="400"
          r="140"
          stroke="currentColor"
          strokeOpacity="0.16"
        />
        <circle
          className="yed-auth-spin"
          cx="400"
          cy="400"
          r="70"
          stroke="currentColor"
          strokeDasharray="1 9"
          strokeOpacity="0.5"
        />
        <path
          d="M400 20v760M20 400h760"
          stroke="currentColor"
          strokeOpacity="0.06"
        />
        <g className="yed-auth-spin">
          <circle cx="400" cy="110" fill="currentColor" r="5" />
          <circle
            cx="615"
            cy="400"
            fill="currentColor"
            fillOpacity="0.6"
            r="3.5"
          />
        </g>
        <g className="yed-auth-spin-rev">
          <circle
            cx="248"
            cy="248"
            fill="currentColor"
            fillOpacity="0.7"
            r="4"
          />
        </g>
      </svg>

      <div className="relative flex items-center gap-3 text-[12px] uppercase tracking-[0.18em] opacity-70">
        <span className="h-px w-8 bg-current opacity-60" />
        The teammate your business has been missing
      </div>

      <div className="relative mx-auto flex w-full max-w-[440px] flex-col gap-4">
        <div className="yed-auth-float yed-auth-glass mr-auto w-[78%] rounded-2xl border p-4">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] opacity-70">
            <span className="flex items-center gap-2">
              <PhoneIncomingIcon size={13} />
              Incoming call
            </span>
            <span>Answered</span>
          </div>
          <p className="yed-display mt-2 text-xl">Caller booked a visit.</p>
          <div className="mt-3 flex h-5 items-end gap-[3px]">
            {bars.map((bar) => (
              <span
                className="yed-auth-bar w-[3px] rounded-full bg-current opacity-60"
                key={bar.id}
                style={{
                  animationDelay: `${bar.delay}ms`,
                  height: `${bar.height}px`,
                }}
              />
            ))}
          </div>
        </div>

        <div
          className="yed-auth-float yed-auth-glass ml-auto w-[74%] rounded-2xl border p-4"
          style={{ animationDelay: "-2.5s" }}
        >
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] opacity-70">
            <CalendarCheckIcon size={13} />
            After the meeting
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-[13px]">
            {["Next steps posted in the chat", "Tasks created"].map((t) => (
              <li className="flex items-center gap-2" key={t}>
                <span className="flex size-4 items-center justify-center rounded-full border border-current/40">
                  <CheckIcon size={10} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div
          className="yed-auth-float mr-auto ml-6 flex w-[70%] items-center gap-3 rounded-2xl border border-[#3f3f46] bg-[#18181b] p-4"
          style={{ animationDelay: "-5s" }}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#52525b]">
            <ShieldCheckIcon size={15} />
          </span>
          <span className="text-[13px] leading-snug">
            Follow-up drafted
            <span className="block text-[12px] opacity-60">
              Needs your approval
            </span>
          </span>
        </div>
      </div>

      <div className="relative flex items-center justify-between text-[12px] uppercase tracking-[0.18em] opacity-60">
        <span>Calls</span>
        <span className="size-1 rounded-full bg-current" />
        <span>Meetings</span>
        <span className="size-1 rounded-full bg-current" />
        <span>Missions</span>
      </div>
    </aside>
  );
}
