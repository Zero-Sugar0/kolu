import { LockKeyholeIcon, PhoneOffIcon, ShieldCheckIcon } from "lucide-react";

const controls = [
  {
    text: "Payments, binding commitments, and deletions always wait for your approval.",
    title: "Approvals first",
  },
  {
    text: "Outbound calls only go out when you say yes, inside your calling hours, and never to anyone on your do-not-call list.",
    title: "Calls on your terms",
  },
  {
    text: "You decide which apps each agent can use, and it only acts on details you've agreed to.",
    title: "Access you choose",
  },
];

const details = [
  {
    icon: LockKeyholeIcon,
    text: "Account credentials are stored encrypted, and requests between our services are signed.",
    title: "Encrypted and signed",
  },
  {
    icon: ShieldCheckIcon,
    text: "You connect your numbers and accounts, and each agent works only in the apps you assign it.",
    title: "Assigned apps only",
  },
  {
    icon: PhoneOffIcon,
    text: "Numbers on your do-not-call list are never called.",
    title: "Do-not-call respected",
  },
];

export function HomeTrust() {
  return (
    <>
      <section
        aria-labelledby="trust-title"
        className="yed-invert yed-reveal mt-24 rounded-[2rem] p-7 md:mt-32 md:p-14"
        data-enter=""
      >
        <div className="grid gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
          <div>
            <p className="yed-eyebrow" style={{ color: "var(--yed-aluminum)" }}>
              You stay in control
            </p>
            <h2
              className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-5xl"
              id="trust-title"
            >
              Yed does the work.{" "}
              <em style={{ color: "var(--yed-aluminum)" }}>
                You make the decisions that matter.
              </em>
            </h2>
          </div>
          <ul className="grid">
            {controls.map((item, index) => (
              <li
                className="grid gap-2 border-t py-6 first:border-t-0 first:pt-0 md:grid-cols-[3rem_1fr] md:gap-6"
                key={item.title}
                style={{ borderColor: "var(--yed-graphite)" }}
              >
                <span
                  className="yed-display text-lg"
                  style={{ color: "var(--yed-aluminum)" }}
                >
                  0{index + 1}
                </span>
                <div>
                  <h3 className="text-base font-medium">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#d4d4d8]">
                    {item.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="details-title" className="mt-24 md:mt-32">
        <div className="yed-reveal max-w-2xl">
          <p className="yed-eyebrow">Your business, your details</p>
          <h2
            className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="details-title"
          >
            Connected on your terms.
          </h2>
          <p className="mt-5 max-w-xl text-pretty leading-relaxed text-secondary-foreground">
            You connect your numbers and accounts, and each agent works only in
            the apps you assign it.
          </p>
        </div>
        <ul className="mt-12 grid gap-4 md:grid-cols-3">
          {details.map(({ icon: Icon, text, title }) => (
            <li
              className="yed-card yed-reveal rounded-2xl border p-6"
              key={title}
              style={{
                background: "var(--yed-surface)",
                borderColor: "var(--yed-line)",
              }}
            >
              <span
                aria-hidden="true"
                className="flex size-10 items-center justify-center rounded-full border"
                style={{ borderColor: "var(--yed-rule)" }}
              >
                <Icon size={17} strokeWidth={1.6} />
              </span>
              <h3 className="mt-6 text-base font-medium">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                {text}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
