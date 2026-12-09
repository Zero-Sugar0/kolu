import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  description: "How Yed collects, uses, shares and protects your information.",
  title: "Privacy Policy | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        Yed runs this service. This policy explains what personal information we
        handle, why, and what choices you have. It applies to the Yed website
        and app.
      </p>,
    ],
    id: "who-we-are",
    title: "Who we are",
  },
  {
    body: [
      <ul className="list-disc space-y-1 pl-5" key="a">
        <li>
          <strong>Account details:</strong> your name, email address, password
          (stored only as a hash), time zone, and the business details you
          enter.
        </li>
        <li>
          <strong>Your content:</strong> chats, messages, files, knowledge you
          add, and the working hours and proactive settings you choose.
        </li>
        <li>
          <strong>Connected apps:</strong> data Yed reads or sends in the apps
          you connect. Connection tokens are held by the connector provider.
        </li>
        <li>
          <strong>Channels:</strong> messages you send to Yed over iMessage,
          Telegram, Slack or WhatsApp.
        </li>
        <li>
          <strong>Calls and meetings:</strong> call audio, transcripts and
          recordings, where you use those features.
        </li>
        <li>
          <strong>Usage and billing:</strong> how much of each allowance you
          use, subscription status and invoices. Card details are handled by
          Polar, not stored by us.
        </li>
        <li>
          <strong>Technical data:</strong> sign-in sessions, device and browser
          details, and error logs.
        </li>
      </ul>,
    ],
    id: "what-we-collect",
    title: "What we collect",
  },
  {
    body: [
      <ul className="list-disc space-y-1 pl-5" key="a">
        <li>
          to provide Yed, including running the agent, connected apps, channels,
          calls and meetings;
        </li>
        <li>
          to run proactive check-ins and daily digests, if you turn them on;
        </li>
        <li>to meter usage, bill plans and send invoices;</li>
        <li>to secure accounts, prevent abuse and fix problems;</li>
        <li>to answer support questions and send service messages.</li>
      </ul>,
      <p key="b">
        We do not use your information, including your conversations, your files
        or data from your connected apps, to train AI models.
      </p>,
    ],
    id: "how-we-use",
    title: "How we use information",
  },
  {
    body: [
      <p key="a">
        We share information only with service providers that help us run Yed,
        and only as far as they need it:
      </p>,
      <ul className="list-disc space-y-1 pl-5" key="b">
        <li>Neon (database) and Vercel (hosting);</li>
        <li>Polar (payments, invoices and tax);</li>
        <li>Composio (connections to the apps you choose);</li>
        <li>Recall.ai (meetings), Twilio and Deepgram (calls and speech);</li>
        <li>Photon, Telegram, Slack and WhatsApp (channel messages);</li>
        <li>AI model providers and a browser automation provider;</li>
        <li>Upstash QStash (scheduled work).</li>
      </ul>,
      <p key="c">
        We may also disclose information if the law requires it, or in a sale or
        merger of the business, with notice to you.
      </p>,
    ],
    id: "sharing",
    title: "Who we share it with",
  },
  {
    body: [
      <p key="a">
        While your account is open, we keep its data so Yed can work for you.
        When you close your account, we stop using it and remove it in a purge
        that runs within 30 days of the request. Some records, such as invoices
        and tax records, are kept for as long as the law requires. You can also
        delete your information at any time from within Yed.
      </p>,
    ],
    id: "retention",
    title: "How long we keep it",
  },
  {
    body: [
      <ul className="list-disc space-y-1 pl-5" key="a">
        <li>
          <strong>Download a copy:</strong> from the profile settings, under
          "Your data".
        </li>
        <li>
          <strong>Close your account:</strong> from the profile settings, under
          "Delete account".
        </li>
        <li>
          <strong>Correct or ask about your information:</strong> write to us at
          the address below.
        </li>
      </ul>,
    ],
    id: "your-rights",
    title: "Your choices and rights",
  },
  {
    body: [
      <p key="a">
        Data is encrypted in transit with HTTPS. Access to production systems is
        limited to people who need it, and connection tokens are kept with the
        provider that issued them. No system is perfectly secure, so we cannot
        promise absolute security.
      </p>,
    ],
    id: "security",
    title: "Security",
  },
  {
    body: [
      <p key="a">
        Our providers may process information outside your country, including in
        the United States. Where the law requires it, we rely on the safeguards
        those providers offer.
      </p>,
    ],
    id: "transfers",
    title: "Where information is processed",
  },
  {
    body: [
      <p key="a">
        Yed sets the session cookies needed to keep you signed in. We do not use
        advertising trackers.
      </p>,
    ],
    id: "cookies",
    title: "Cookies",
  },
  {
    body: [
      <p key="a">
        Yed is for adults. Do not create an account if you are under the age of
        majority where you live.
      </p>,
    ],
    id: "children",
    title: "Children",
  },
  {
    body: [
      <p key="a">
        We may update this policy. If the change is material, we will tell you
        before it applies.
      </p>,
    ],
    id: "changes",
    title: "Changes to this policy",
  },
  {
    body: [
      <p key="a">
        Questions or requests about your information are welcome. Reach us
        through the support option in the Yed app, and we will respond as soon
        as we can.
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
          We collect only what Yed needs to work for you, and we tell you what
          we do with it.
        </p>
      }
      sections={sections}
      title="Privacy Policy"
      updated="December 8, 2026"
    />
  );
}
