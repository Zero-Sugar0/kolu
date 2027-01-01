"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ACCENT_STYLES } from "@/lib/ui/accents";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { hue: "indigo" as const, label: "Briefs" },
  { hue: "amber" as const, label: "Follow-ups" },
  { hue: "sky" as const, label: "Meetings" },
  { hue: "violet" as const, label: "Missions" },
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
          <li
            className={cn(
              "rounded-full px-2.5 py-0.5 font-medium text-[11px] ring-1",
              ACCENT_STYLES[item.hue].badge
            )}
            key={item.label}
          >
            {item.label}
          </li>
        ))}
      </motion.ul>
    </div>
  );
};
