import Image from "next/image";

// Decorative geometry for the homepage. All of it is aria-hidden and adds no
// copy; it only gives the text-led sections something visual to sit with.

// Slowly turning concentric rings and orbiting dots, placed behind the hero panel.
export function HeroOrbit() {
  return (
    <svg
      aria-hidden="true"
      className="yed-hero-orbit pointer-events-none absolute -inset-x-10 -inset-y-12 -z-10 h-[calc(100%+6rem)] w-[calc(100%+5rem)]"
      fill="none"
      viewBox="0 0 600 600"
    >
      <circle
        cx="300"
        cy="300"
        r="292"
        stroke="currentColor"
        strokeOpacity="0.16"
      />
      <circle
        cx="300"
        cy="300"
        r="236"
        stroke="currentColor"
        strokeDasharray="1 7"
        strokeOpacity="0.4"
      />
      <g className="yed-orbit-spin">
        <circle
          cx="300"
          cy="300"
          r="292"
          stroke="currentColor"
          strokeDasharray="120 1715"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />
        <circle cx="300" cy="8" fill="currentColor" r="5" />
        <circle
          cx="536"
          cy="300"
          fill="currentColor"
          fillOpacity="0.55"
          r="3.5"
        />
      </g>
      <g className="yed-orbit-spin-rev">
        <circle
          cx="300"
          cy="300"
          r="236"
          stroke="currentColor"
          strokeDasharray="60 1423"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <circle cx="133" cy="133" fill="currentColor" fillOpacity="0.6" r="4" />
      </g>
    </svg>
  );
}

// Small line symbol that sits at the right end of a section eyebrow.
export function EyebrowSymbol({
  variant = "rings",
}: {
  variant?: "rings" | "orbit" | "grid" | "wave";
}) {
  return (
    <svg
      aria-hidden="true"
      className="yed-eyebrow-symbol"
      fill="none"
      viewBox="0 0 48 48"
    >
      {variant === "rings" ? (
        <>
          <circle
            cx="24"
            cy="24"
            r="21"
            stroke="currentColor"
            strokeOpacity="0.35"
          />
          <circle
            cx="24"
            cy="24"
            r="13"
            stroke="currentColor"
            strokeOpacity="0.6"
          />
          <circle cx="24" cy="24" fill="currentColor" r="4" />
        </>
      ) : null}
      {variant === "orbit" ? (
        <>
          <circle
            cx="24"
            cy="24"
            r="21"
            stroke="currentColor"
            strokeDasharray="2 4"
            strokeOpacity="0.6"
          />
          <g className="yed-orbit-spin">
            <circle cx="24" cy="3" fill="currentColor" r="3" />
          </g>
          <circle
            cx="24"
            cy="24"
            r="9"
            stroke="currentColor"
            strokeOpacity="0.5"
          />
        </>
      ) : null}
      {variant === "grid" ? (
        <g>
          {[8, 24, 40].flatMap((y) =>
            [8, 24, 40].map((x) => (
              <circle
                cx={x}
                cy={y}
                fill="currentColor"
                fillOpacity={x === 24 && y === 24 ? 1 : 0.4}
                key={`${x}-${y}`}
                r="3"
              />
            ))
          )}
        </g>
      ) : null}
      {variant === "wave" ? (
        <g>
          {[6, 12, 18, 24, 30, 36, 42].map((x, i) => {
            const h = [8, 18, 30, 22, 36, 14, 6][i];
            return (
              <line
                className="yed-wave-bar"
                key={x}
                stroke="currentColor"
                strokeLinecap="round"
                strokeOpacity="0.7"
                strokeWidth="3"
                style={{ animationDelay: `${i * 140}ms` }}
                x1={x}
                x2={x}
                y1={24 - h / 2}
                y2={24 + h / 2}
              />
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}

// A wide photographic band: the ridge path, in monochrome, with a drawn route
// that traces itself as the band scrolls into view.
export function HomeImageBand() {
  return (
    <figure
      aria-hidden="true"
      className="yed-image-band yed-reveal relative mt-24 overflow-hidden rounded-[2rem] border md:mt-32"
      style={{ borderColor: "var(--yed-line)" }}
    >
      <Image
        alt=""
        className="yed-band-photo object-cover grayscale"
        fill
        sizes="(max-width: 1152px) 100vw, 1152px"
        src="/landing/mission-route.png"
      />
      <div className="yed-band-shade absolute inset-0" />
      <svg
        className="absolute inset-0 h-full w-full"
        fill="none"
        preserveAspectRatio="none"
        viewBox="0 0 1200 420"
      >
        <path
          className="yed-band-route"
          d="M-20 360 C 180 330, 260 250, 420 262 S 680 330, 820 220 S 1040 90, 1220 70"
          pathLength={1}
          stroke="#f4f3ef"
          strokeDasharray="1"
          strokeLinecap="round"
          strokeOpacity="0.85"
          strokeWidth="2"
        />
      </svg>
      <div className="yed-band-nodes absolute inset-0">
        {[
          ["35%", "62%"],
          ["68%", "52%"],
          ["92%", "19%"],
        ].map(([left, top], i) => (
          <span
            className="yed-band-node absolute"
            key={left}
            style={{ animationDelay: `${i * 0.6}s`, left, top }}
          />
        ))}
      </div>
    </figure>
  );
}

// Concentric rings drawn behind the closing call to action.
export function CtaRings() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-1/2 h-[220%] w-[120%] -translate-x-1/2 -translate-y-1/2 md:w-[80%]"
      fill="none"
      viewBox="0 0 800 800"
    >
      <circle cx="400" cy="400" r="390" stroke="#f4f3ef" strokeOpacity="0.06" />
      <circle cx="400" cy="400" r="310" stroke="#f4f3ef" strokeOpacity="0.08" />
      <circle
        className="yed-orbit-spin"
        cx="400"
        cy="400"
        r="310"
        stroke="#f4f3ef"
        strokeDasharray="3 15"
        strokeOpacity="0.22"
      />
      <circle cx="400" cy="400" r="230" stroke="#f4f3ef" strokeOpacity="0.08" />
      <g className="yed-orbit-spin-rev">
        <circle
          cx="400"
          cy="400"
          r="230"
          stroke="#f4f3ef"
          strokeDasharray="140 1305"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <circle cx="400" cy="170" fill="#f4f3ef" fillOpacity="0.5" r="4" />
      </g>
    </svg>
  );
}
