"use client";

import { ArrowLeftIcon, ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { type ContactState, submitContactRequest } from "@/app/contact/actions";
import { SiteFooter } from "@/components/landing/site-footer";

const initialState: ContactState = { status: "idle" };

const conversationTopics = [
  {
    description: "Plans, team needs, and which tier fits your business.",
    title: "Sales",
  },
  {
    description: "Help with your account, connections, or something broken.",
    title: "Support",
  },
  {
    description: "Integrations, referrals, and joint projects.",
    title: "Partnerships",
  },
];

export function ContactPage() {
  const [state, formAction, isPending] = useActionState(
    submitContactRequest,
    initialState
  );
  const fieldErrors = state.status === "error" ? state.fieldErrors : {};

  return (
    <main className="yed-pricing bg-background text-foreground" id="top">
      <div className="landing-container">
        <header className="landing-header">
          <Link aria-label="Yed home" className="landing-brand" href="/">
            <Image alt="" height={34} src="/yed-logo.png" width={34} />
            <span>
              Yed
              <span aria-hidden="true" className="landing-brand-dot" />
            </span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link className="landing-nav-link" href="/product">
              Product
            </Link>
            <Link className="landing-nav-link" href="/pricing">
              Pricing
            </Link>
            <Link className="landing-nav-link" href="/login">
              Sign in
            </Link>
            <Link className="landing-nav-cta" href="/register">
              Get started <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </nav>
        </header>

        <section aria-labelledby="contact-title" className="pricing-intro">
          <Link className="pricing-back-link" href="/">
            <ArrowLeftIcon aria-hidden="true" size={15} /> Back to Yed
          </Link>
          <p className="landing-eyebrow font-mono">Talk to the team</p>
          <h1 className="text-balance" id="contact-title">
            Let&apos;s find the right next step.
          </h1>
          <p className="pricing-intro-copy">
            Tell us what you are working on and which part of Yed you need help
            with.
          </p>
        </section>

        <div className="contact-grid">
          <section
            aria-labelledby="contact-topics-title"
            className="contact-details"
          >
            <h2 id="contact-topics-title">Pick the conversation.</h2>
            <p>
              Share the context up front so the right person can help faster.
            </p>
            <ul className="contact-topics">
              {conversationTopics.map((topic) => (
                <li key={topic.title}>
                  <strong>{topic.title}</strong>
                  <span>{topic.description}</span>
                </li>
              ))}
            </ul>
          </section>

          <form action={formAction} className="contact-form" noValidate>
            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="contact-name">Name</label>
                <input
                  aria-describedby={
                    fieldErrors.name ? "contact-name-error" : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.name)}
                  autoComplete="name"
                  id="contact-name"
                  name="name"
                  required
                  type="text"
                />
                {Boolean(fieldErrors.name) && (
                  <p className="contact-field-error" id="contact-name-error">
                    {fieldErrors.name}
                  </p>
                )}
              </div>
              <div className="contact-field">
                <label htmlFor="contact-email">Work email</label>
                <input
                  aria-describedby={
                    fieldErrors.email ? "contact-email-error" : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.email)}
                  autoComplete="email"
                  id="contact-email"
                  name="email"
                  required
                  type="email"
                />
                {Boolean(fieldErrors.email) && (
                  <p className="contact-field-error" id="contact-email-error">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="contact-company">Company (optional)</label>
                <input
                  autoComplete="organization"
                  id="contact-company"
                  name="company"
                  type="text"
                />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-topic">Topic</label>
                <select defaultValue="sales" id="contact-topic" name="topic">
                  <option value="sales">Sales</option>
                  <option value="support">Support</option>
                  <option value="partnership">Partnerships</option>
                  <option value="other">Something else</option>
                </select>
              </div>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-message">How can we help?</label>
              <textarea
                aria-describedby={
                  fieldErrors.message ? "contact-message-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.message)}
                id="contact-message"
                name="message"
                required
                rows={6}
              />
              {Boolean(fieldErrors.message) && (
                <p className="contact-field-error" id="contact-message-error">
                  {fieldErrors.message}
                </p>
              )}
            </div>

            <p aria-live="polite" className="contact-status" role="status">
              {state.status === "error" || state.status === "unavailable"
                ? state.message
                : null}
            </p>

            <button
              className="landing-primary-action"
              disabled={isPending}
              type="submit"
            >
              {isPending ? "Sending..." : "Send message"}
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </button>
          </form>
        </div>
      </div>

      <div className="landing-container">
        <SiteFooter />
      </div>
    </main>
  );
}
