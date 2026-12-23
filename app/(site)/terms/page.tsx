import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  description: "The terms that apply when you use Yed.",
  title: "Terms of Service | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        By creating an account or using Yed, you agree to these Terms and to our
        Privacy Policy. If you use Yed for a business, you confirm you can bind
        that business to these Terms.
      </p>,
    ],
    id: "agreement",
    title: "Agreement",
  },
  {
    body: [
      <p key="a">
        Yed is a business teammate. It can research, follow up, join
        conversations, place calls, join meetings, use a browser, and act inside
        the apps you connect to it. Features depend on your plan and on the
        connections you choose.
      </p>,
    ],
    id: "service",
    title: "The service",
  },
  {
    body: [
      <p key="a">
        You must give accurate information when you sign up, keep your sign-in
        details private, and tell us if you think your account is being used
        without permission. You are responsible for activity under your account.
        You must be old enough to enter a contract where you live.
      </p>,
    ],
    id: "accounts",
    title: "Accounts",
  },
  {
    body: [
      <p key="a">
        When you connect an app or channel, you authorize Yed to read and act in
        it on your behalf, within the permissions you grant. You are responsible
        for the instructions you give and for what Yed does with them.
      </p>,
      <p key="b">
        Yed uses AI and can make mistakes. Review anything important before you
        act on it, especially messages to customers, payments, legal or
        financial matters, and anything that cannot be undone.
      </p>,
    ],
    id: "connected-apps",
    title: "Connected apps and AI output",
  },
  {
    body: [
      <p key="a">You must not use Yed to:</p>,
      <ul className="list-disc space-y-1 pl-5" key="b">
        <li>break the law or infringe anyone's rights;</li>
        <li>
          send spam, or messages that harass, defraud or impersonate someone;
        </li>
        <li>
          record or monitor people where the law requires their consent and you
          have not obtained it;
        </li>
        <li>
          gain unauthorized access to systems or data, or distribute malware;
        </li>
        <li>avoid usage limits or billing, or interfere with the service.</li>
      </ul>,
    ],
    id: "acceptable-use",
    title: "Acceptable use",
  },
  {
    body: [
      <p key="a">
        There is no free trial. You need an active paid plan to use Yed. Plans
        are billed monthly in advance through Polar, our merchant of record,
        which handles payment and taxes. Billing starts the day you subscribe,
        and renews on the same day each month. Each plan includes an allowance
        of calls, browser time and meeting hours, and missions that run on chat
        credits, as listed on the pricing page.
      </p>,
      <p key="b">
        Usage above your allowance is billed at the rates on the pricing page:
        currently $0.14 a minute for calls, $0.10 an hour for browser time and
        $1.80 an hour for meetings.
      </p>,
      <p key="c">
        You can cancel at any time in your billing settings. Cancellation takes
        effect at the end of the current billing period. Refund requests are
        reviewed individually.
      </p>,
    ],
    id: "plans-and-billing",
    title: "Plans, trials and billing",
  },
  {
    body: [
      <p key="a">
        Yed, including its software, design and brand, belongs to Yed and its
        licensors. You keep the rights to the content you give Yed. You allow us
        to process that content only to provide, secure and support the service.
      </p>,
    ],
    id: "ownership",
    title: "Ownership",
  },
  {
    body: [
      <p key="a">
        Yed relies on third-party services, such as app connectors, messaging
        providers, telephony, meeting providers, AI model providers and payment
        processing. We are not responsible for their availability or for changes
        they make.
      </p>,
    ],
    id: "third-parties",
    title: "Third-party services",
  },
  {
    body: [
      <p key="a">
        We work to keep Yed available, but we do not promise it will be
        uninterrupted or error-free. We may change or add features. If we make a
        material change that affects you, we will tell you before it applies.
      </p>,
    ],
    id: "changes",
    title: "Availability and changes",
  },
  {
    body: [
      <p key="a">
        You can close your account at any time from the profile settings. We may
        suspend or end access if you break these Terms. When an account is
        closed, its data is handled as described in the Privacy Policy.
      </p>,
    ],
    id: "termination",
    title: "Ending your account",
  },
  {
    body: [
      <p key="a">
        Yed is provided as is, to the extent the law allows. To the extent the
        law allows, Yed is not liable for indirect or consequential losses, and
        its total liability is limited to the fees you paid in the 12 months
        before the claim.
      </p>,
      <p key="b">
        You agree to cover losses caused by your misuse of Yed or your breach of
        these Terms.
      </p>,
    ],
    id: "liability",
    title: "Warranties and liability",
  },
  {
    body: [
      <p key="a">
        These Terms are governed by the laws of the place where Yed is operated,
        without regard to conflict-of-law rules. Disputes are resolved in the
        competent courts of that place, unless the law where you live requires
        otherwise.
      </p>,
    ],
    id: "law",
    title: "Governing law",
  },
  {
    body: [
      <p key="a">
        Questions about these Terms are welcome. Reach us through the support
        option in the Yed app, and we will respond as soon as we can.
      </p>,
    ],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      intro={
        <p>
          These terms explain how Yed works and what we expect from you when you
          use it.
        </p>
      }
      sections={sections}
      title="Terms of Service"
      updated="December 8, 2026"
    />
  );
}
