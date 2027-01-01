"use client";

import { motion, useReducedMotion } from "framer-motion";
import { AccentPill } from "@/components/app/accent-pill";
import type { PillTone } from "@/lib/ui/accents";

const CATEGORIES: { label: string; tone: PillTone }[] = [
  { label: "Briefs", tone: "indigo" },
  { label: "Follow-ups", tone: "amber" },
  { label: "Meetings", tone: "sky" },
  { label: "Missions", tone: "violet" },
];

export const Greeting = () => {
  const reduceMotion = useReducedMotion();
  const initial = reduceMotion ? false : { opacity: 0, y: 10 };
  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="flex flex-col items-center px-4" key="overview">
      <motion.div
        animate={{ opacity: 1, y: 0 }}
        className="text-center font-display text-3xl tracking-[-0.03em] text-foreground md:text-4xl"
        initial={initial}
        transition={{ ...transition, delay: reduceMotion ? 0 : 0.2 }}
      >
        What should we move forward?
      </motion.div>
      <motion.div
        animate={{ opacity: 1, y: 0 }}
        className="mt-2 max-w-md text-center text-muted-foreground text-sm leading-6"
        initial={initial}
        transition={{ ...transition, delay: reduceMotion ? 0 : 0.32 }}
      >
        Brief the day, follow up with a client, or hand Yed the next step.
      </motion.div>
      <motion.ul
        animate={{ opacity: 1, y: 0 }}
        className="mt-4 flex flex-wrap items-center justify-center gap-1.5"
        initial={initial}
        transition={{ ...transition, delay: reduceMotion ? 0 : 0.42 }}
      >
        {CATEGORIES.map((item) => (
          <li key={item.label}>
            <AccentPill className="text-[11px]" tone={item.tone}>
              {item.label}
            </AccentPill>
          </li>
        ))}
      </motion.ul>
    </div>
  );
};
