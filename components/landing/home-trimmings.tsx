const trimmings = [
  {
    description:
      "Create, update and retrieve records across the apps your business already uses.",
    name: "Business actions",
    tag: "2,100+ tools",
  },
  {
    description:
      "Keyword demand, search results, backlinks and competitor signals.",
    name: "Search and growth",
    tag: "SEO research",
  },
  {
    description:
      "Find people who match your criteria and fill in the details that matter.",
    name: "Lead finding",
    tag: "Enrichment",
  },
  {
    description:
      "Sensitive actions and outbound calls wait for your confirmation.",
    name: "Approval first",
    tag: "You decide",
  },
  {
    description:
      "Adjust a mission, pause it, resume it or stop it whenever you like.",
    name: "Pause or stop",
    tag: "Any time",
  },
  {
    description:
      "iMessage, Slack, Telegram and WhatsApp, with the same context.",
    name: "Connected channels",
    tag: "4 channels",
  },
];

export function HomeTrimmings() {
  return (
    <section aria-labelledby="trimmings-title" className="mt-28">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <h2
          className="font-display text-balance text-4xl leading-[1.02] tracking-tight sm:text-5xl"
          id="trimmings-title"
        >
          Included in every plan.
        </h2>
        <p className="text-xs font-medium tracking-[0.18em] text-secondary-foreground uppercase">
          The same teammate on every plan
        </p>
      </div>

      <ul className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
        {trimmings.map((item) => (
          <li className="grid gap-2" key={item.name}>
            <div className="flex items-baseline gap-3">
              <span className="font-medium">{item.name}</span>
              <span
                aria-hidden="true"
                className="flex-1 translate-y-[-0.3em] border-b border-dotted border-muted-foreground/60"
              />
              <span className="rounded-md bg-yed-accent/15 px-2 py-0.5 text-xs font-medium text-foreground">
                {item.tag}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-secondary-foreground">
              {item.description}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
