import {
  BookOpenIcon,
  BuildingIcon,
  HardHatIcon,
  MegaphoneIcon,
  ScissorsIcon,
  StethoscopeIcon,
  SunIcon,
  TrendingUpIcon,
  UtensilsIcon,
} from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";
import { EyebrowSymbol } from "./home-visuals";

const card: CSSProperties = {
  background: "var(--yed-surface)",
  borderColor: "var(--yed-line)",
};

const businesses = [
  {
    icon: ScissorsIcon,
    name: "Salons and barbers",
    text: "Reminds clients to rebook, confirms tomorrow's appointments, and books a client who calls at 8pm.",
  },
  {
    icon: SunIcon,
    name: "Owners who run everything",
    text: "A morning brief of what came in overnight, which calls were taken, and what needs your decision.",
  },
  {
    icon: StethoscopeIcon,
    name: "Clinics and healthcare practices",
    text: "Appointment reminders, after-hours calls and intake follow-ups. Your team approves before anything touches patient data.",
  },
  {
    icon: BuildingIcon,
    name: "Hospitals and larger healthcare operations",
    text: "Staff onboarding, certification renewals, supplier follow-ups and summaries for management meetings.",
  },
  {
    icon: UtensilsIcon,
    name: "Restaurants",
    text: "Flags stock that will run out, drafts reorders for your approval, and answers the phone during service.",
  },
  {
    icon: HardHatIcon,
    name: "Contractors and construction",
    text: "Turns site notes into a quote draft, follows up unanswered quotes, and chases unpaid invoices politely.",
  },
  {
    icon: MegaphoneIcon,
    name: "Agencies and creators",
    text: "Plans content, tracks sponsorship enquiries, and sends invoices after a post goes live, once approved.",
  },
  {
    icon: BookOpenIcon,
    name: "Writers and publishers",
    text: "Plans a book launch from the publication date, tracks submissions, and checks royalty statements.",
  },
  {
    icon: TrendingUpIcon,
    name: "Sales teams",
    text: "Sorts new enquiries by fit, prepares a brief before every call, and flags deals that have gone quiet.",
  },
];

const improvements = [
  {
    text: "A caller gets a real answer, a booking, or a clear message for your team, and you get a notice straight away.",
    title: "Fewer missed opportunities",
  },
  {
    text: "Next steps become tasks after the meeting, so follow-up doesn't depend on someone remembering it.",
    title: "Follow-through after every meeting",
  },
  {
    text: "Goals run on a rhythm and every step is marked, so you can see progress and step in at any time.",
    title: "Work that finishes on schedule",
  },
];

export function HomeBusinesses() {
  return (
    <section
      aria-labelledby="businesses-title"
      className="mt-24 md:mt-32"
      data-enter=""
    >
      <div className="yed-reveal grid gap-6 md:grid-cols-2 md:items-end">
        <div>
          <p className="yed-eyebrow">
            Built for businesses
            <EyebrowSymbol variant="grid" />
          </p>
          <h2
            className="yed-display mt-5 text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="businesses-title"
          >
            How Yed helps{" "}
            <em className="text-secondary-foreground">your business run.</em>
          </h2>
        </div>
        <p className="max-w-md text-pretty leading-relaxed text-secondary-foreground md:justify-self-end">
          Most businesses lose time in the gaps: the call nobody answered, the
          enquiry left unread, the meeting nobody wrote up. Yed closes those
          gaps in the way each kind of business works.
        </p>
      </div>

      <div className="mt-10 grid gap-3 md:grid-cols-3">
        {[
          {
            alt: "An HVAC van, tools, and an outdoor unit beside a house.",
            src: "/landing/hvac-desk.jpg",
          },
          {
            alt: "A dental reception desk with a schedule screen and a treatment room beyond.",
            src: "/landing/dental-desk.jpg",
          },
          {
            alt: "An agency team standing at a whiteboard of blank campaign boards.",
            src: "/landing/agency-desk.jpg",
          },
        ].map((photo) => (
          <figure
            className="relative aspect-[4/3] overflow-hidden rounded-2xl border"
            key={photo.src}
            style={card}
          >
            <Image
              alt={photo.alt}
              className="object-cover"
              fill
              sizes="(max-width: 768px) 100vw, 360px"
              src={photo.src}
            />
          </figure>
        ))}
      </div>

      <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {businesses.map(({ icon: Icon, name, text }) => (
          <li
            className="yed-card yed-reveal flex flex-col rounded-2xl border p-5 sm:p-6"
            key={name}
            style={card}
          >
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-full border"
              style={{ borderColor: "var(--yed-rule)" }}
            >
              <Icon size={16} strokeWidth={1.6} />
            </span>
            <h3 className="mt-5 text-[15px] font-semibold tracking-tight sm:text-base">
              {name}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-secondary-foreground">
              {text}
            </p>
          </li>
        ))}
      </ul>

      <div
        className="yed-reveal mt-12 grid gap-8 border-t pt-10 md:grid-cols-3"
        style={{ borderColor: "var(--yed-line)" }}
      >
        {improvements.map((item, index) => (
          <div key={item.title}>
            <span
              className="yed-display text-sm"
              style={{ color: "var(--yed-aluminum)" }}
            >
              0{index + 1}
            </span>
            <h3 className="mt-2 text-base font-semibold tracking-tight">
              {item.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-secondary-foreground">
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
