"use client";

import { ArrowLeftIcon, ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  type ContactState,
  submitContactRequest,
} from "@/app/(site)/contact/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
  const [topic, setTopic] = useState("sales");
  const fieldErrors = state.status === "error" ? state.fieldErrors : {};

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-16 md:px-8" id="top">
      <section
        aria-labelledby="contact-title"
        className="flex flex-col items-center pt-12 pb-10 text-center md:pt-20"
      >
        <Link
          className="mb-8 inline-flex items-center gap-1.5 text-secondary-foreground text-sm transition-colors hover:text-foreground"
          href="/"
        >
          <ArrowLeftIcon aria-hidden="true" size={15} /> Back to Yed
        </Link>
        <p className="mb-5 font-mono text-secondary-foreground text-xs uppercase tracking-wide">
          Talk to the team
        </p>
        <h1
          className="font-display text-balance text-5xl leading-[0.98] tracking-tight sm:text-7xl md:text-8xl"
          id="contact-title"
        >
          Let&apos;s find the right
          <span className="block text-muted-foreground">next step.</span>
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-base text-secondary-foreground leading-relaxed sm:text-lg">
          Tell us what you are working on and which part of Yed you need help
          with.
        </p>
      </section>

      <div className="contact-grid">
        <section
          aria-labelledby="contact-topics-title"
          className="contact-details"
        >
          <h2 className="yed-display" id="contact-topics-title">
            Pick the conversation.
          </h2>
          <p>Share the context up front so the right person can help faster.</p>
          <ul className="contact-topics">
            {conversationTopics.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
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
              <input name="topic" type="hidden" value={topic} />
              <Select onValueChange={setTopic} value={topic}>
                <SelectTrigger className="w-full" id="contact-topic">
                  <SelectValue placeholder="Pick a topic" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sales">Sales</SelectItem>
                  <SelectItem value="support">Support</SelectItem>
                  <SelectItem value="partnership">Partnerships</SelectItem>
                  <SelectItem value="other">Something else</SelectItem>
                </SelectContent>
              </Select>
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

          <div className="contact-honeypot">
            <label htmlFor="contact-website">Website</label>
            <input
              autoComplete="off"
              id="contact-website"
              name="website"
              tabIndex={-1}
              type="text"
            />
          </div>

          <p aria-live="polite" className="contact-status" role="status">
            {state.status === "error" ||
            state.status === "unavailable" ||
            state.status === "sent"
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
    </main>
  );
}
