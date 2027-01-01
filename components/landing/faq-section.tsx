import { PlusIcon } from "lucide-react";
import Link from "next/link";

const faqs = [
  {
    answer:
      "Yed is the teammate your business has been missing. It answers your phone, joins your meetings, and keeps the work moving after the call ends, so nothing slips while you're with a client.",
    question: "What is Yed?",
  },
  {
    answer:
      "Each business number is handled by an agent you configure with your greeting, your rules, and your hours. A caller can book a visit, leave a message for your team, or be handed to you. Every call is recorded in your history, and you get a notice straight away.",
    question: "How does Yed handle calls?",
  },
  {
    answer:
      "Yed joins Zoom, Google Meet, Microsoft Teams, Webex, or GoTo Meeting when you ask it to. It posts links and agreed next steps in the chat, and it creates the tasks.",
    question: "Which meetings can Yed join?",
  },
  {
    answer:
      "Give Yed a goal and a rhythm, such as a weekly lead check. It runs each cycle, works through the plan, and marks each step as it completes it. You can pause, resume, or stop at any time.",
    question: "How do goals and rhythms work?",
  },
  {
    answer:
      "Payments, binding commitments, and deletions always wait for your approval. Outbound calls only go out when you say yes, inside your calling hours, and never to anyone on your do-not-call list. You decide which apps each agent can use.",
    question: "Will Yed act without my approval?",
  },
  {
    answer:
      "You connect your numbers and accounts, and each agent works only in the apps you assign it. Account credentials are stored encrypted, and requests between our services are signed.",
    question: "How are my accounts protected?",
  },
  {
    answer:
      "Plans start at $299 a month for Starter, $699 for Growth, and $1,999 for Business. Calls beyond the included minutes are billed at $0.14 a minute.",
    question: "How is pricing structured?",
  },
  {
    answer:
      "Create an account and start a conversation with Yed. You can sign in any time to pick up where you left off.",
    question: "How do I get started?",
  },
];

export function FaqSection() {
  return (
    <section
      aria-labelledby="faq-title"
      className="mt-24 md:mt-32"
      data-enter=""
      id="faq"
    >
      <div className="yed-reveal grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
        <div>
          <p className="yed-eyebrow">FAQ</p>
          <h2
            className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="faq-title"
          >
            Questions, answered.
          </h2>
          <p className="mt-4 text-sm text-secondary-foreground">
            Something not covered here?{" "}
            <Link
              className="font-medium text-foreground underline underline-offset-4"
              href="/contact"
            >
              Contact the team
            </Link>
            .
          </p>
        </div>

        <div className="border-b" style={{ borderColor: "var(--yed-line)" }}>
          {faqs.map((faq) => (
            <details
              className="group border-t py-5"
              key={faq.question}
              style={{ borderColor: "var(--yed-line)" }}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left text-base font-medium [&::-webkit-details-marker]:hidden">
                {faq.question}
                <PlusIcon
                  aria-hidden="true"
                  className="shrink-0 transition-transform duration-300 group-open:rotate-45"
                  size={18}
                  strokeWidth={1.6}
                />
              </summary>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-secondary-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
