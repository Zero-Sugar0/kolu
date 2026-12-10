import { PlusIcon } from "lucide-react";
import Link from "next/link";

const faqs = [
  {
    answer:
      "Yed is a business teammate. It plans the work, keeps useful context, researches the web, and carries tasks through to a finished result alongside you.",
    question: "What is Yed?",
  },
  {
    answer:
      "Yed can browse websites and complete multi-step web tasks, work in the business tools you connect, join live meetings, handle voice calls, and run missions that keep moving toward a goal.",
    question: "What can Yed do?",
  },
  {
    answer:
      "No. Accounts you connect are stored in a credential vault tied to your account, so you never paste passwords into the chat. When a step needs you, you can take over securely and hand control back.",
    question: "Do I have to share my passwords?",
  },
  {
    answer:
      "Sensitive actions can require your approval, and outbound calls only go out after you confirm. You can pause, adjust, or stop a mission at any time.",
    question: "Will Yed act without my approval?",
  },
  {
    answer:
      "A mission turns a goal into steps and keeps working through them in cycles, over hours or days. Each plan includes a set number of mission cycles every month, and you can see the log at any point.",
    question: "How do missions work?",
  },
  {
    answer:
      "Yed works with the messaging apps you already use, including iMessage, Slack, Telegram, and WhatsApp, and can join meetings on Google Meet, Zoom, and Webex.",
    question: "Which apps does Yed work with?",
  },
  {
    answer:
      "Plans start at $59 a month for Starter, $199 for Growth, and $449 for Business. Each plan includes browser credit, call minutes, meeting hours, and mission cycles. Calls beyond the included minutes are billed at $0.10 a minute.",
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
    <section aria-labelledby="faq-title" className="mt-28" id="faq">
      <div className="rounded-[1.75rem] bg-card p-6 shadow-card md:p-12">
        <div className="grid gap-6 md:grid-cols-[1fr_1.4fr] md:gap-16">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-secondary-foreground uppercase">
              FAQ
            </p>
            <h2
              className="font-display mt-4 text-balance text-4xl leading-[1.02] tracking-tight sm:text-5xl"
              id="faq-title"
            >
              Questions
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

          <div>
            {faqs.map((faq) => (
              <details
                className="group border-t border-border py-5 first:border-t-0"
                key={faq.question}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left font-medium [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <PlusIcon
                    aria-hidden="true"
                    className="shrink-0 transition-transform duration-300 group-open:rotate-45"
                    size={18}
                  />
                </summary>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-secondary-foreground">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
