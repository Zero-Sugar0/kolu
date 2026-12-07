import Link from "next/link";

const questions = [
  {
    answer:
      "Kolu is an AI business teammate that helps you plan, remember useful context, research, and move work forward.",
    question: "What is Kolu?",
  },
  {
    answer:
      "Kolu is built for business owners and teams who want a capable teammate alongside the work they already do.",
    question: "Who is Kolu for?",
  },
  {
    answer:
      "Start with a question, a plan, or a piece of work that needs a next step. Kolu can help you think it through and keep relevant context close as you go.",
    question: "What can I work on with Kolu?",
  },
  {
    answer:
      "Create an account, then start a conversation with Kolu. You can sign in any time to pick up where you left off.",
    question: "How do I get started?",
  },
  {
    answer:
      "No waitlist is needed. Create an account to get started with Kolu.",
    question: "Do I need to join a waitlist?",
  },
];

export function FaqSection() {
  return (
    <section aria-labelledby="faq-title" className="landing-faq" id="faq">
      <div className="landing-faq-intro">
        <p className="landing-eyebrow font-mono">FAQ</p>
        <h2 className="landing-faq-title text-balance" id="faq-title">
          A few things
          <span> worth knowing.</span>
        </h2>
        <p className="landing-faq-contact">
          Ready to begin? <Link href="/register">Create your account</Link>
        </p>
      </div>
      <div className="landing-faq-list">
        {questions.map(({ question, answer }, index) => (
          <details
            className="landing-faq-item"
            key={question}
            open={index === 0}
          >
            <summary>
              <span>{question}</span>
              <span aria-hidden="true" className="landing-faq-icon" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
