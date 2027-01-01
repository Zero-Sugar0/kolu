"use client";

import { useEffect } from "react";

// Arms homepage sections for the existing yed-enter motion. Content stays
// visible without JavaScript. Reduced motion skips the animation entirely.
export function ScrollEnter() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) {
      return;
    }
    const nodes = [...document.querySelectorAll<HTMLElement>("[data-enter]")];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          entry.target.classList.remove("yed-enter-wait");
          entry.target.classList.add("yed-enter");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    for (const node of nodes) {
      const { top } = node.getBoundingClientRect();
      if (top < window.innerHeight * 0.92) {
        node.classList.add("yed-enter");
      } else {
        node.classList.add("yed-enter-wait");
        observer.observe(node);
      }
    }
    return () => observer.disconnect();
  }, []);
  return null;
}
