const vaultItems = [
  { name: "Business email", status: "Connected" },
  { name: "Supplier portal", status: "Approval needed" },
  { name: "Ad account", status: "Connected" },
];

export function HomeTrust() {
  return (
    <section
      aria-labelledby="trust-title"
      className="mt-28 grid gap-10 rounded-[2rem] bg-foreground p-7 text-background md:grid-cols-2 md:items-center md:p-12"
    >
      <div>
        <p className="text-xs font-medium tracking-[0.18em] text-background/70 uppercase">
          Private by account
        </p>
        <h2
          className="font-display mt-4 text-balance text-4xl leading-[1.02] tracking-tight sm:text-5xl"
          id="trust-title"
        >
          Your passwords never enter the chat.
        </h2>
        <p className="mt-5 max-w-md text-pretty leading-relaxed text-background/75">
          Saved access lives in a credential vault tied to your account. Yed
          uses it to finish work, and you can take over the browser at any step
          and hand control back.
        </p>
      </div>

      <figure className="rounded-2xl bg-background/10 p-4 sm:p-5">
        <ul aria-label="Example credential vault" className="grid gap-3">
          {vaultItems.map((item) => (
            <li
              className="flex items-center justify-between gap-3 rounded-xl bg-background/10 px-4 py-3 text-sm"
              key={item.name}
            >
              <span>{item.name}</span>
              <span className="text-xs text-background/70">{item.status}</span>
            </li>
          ))}
        </ul>
        <figcaption className="mt-4 text-xs text-background/60">
          Example vault view
        </figcaption>
      </figure>
    </section>
  );
}
