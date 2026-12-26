"use client";

import { useEffect } from "react";

/** Reveals `[data-reveal]` elements as they scroll into view. Content stays visible without JS. */
export default function ScrollEffects() {
  useEffect(() => {
    const root = document.documentElement;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!("IntersectionObserver" in window)) return;
    root.classList.add("reveal-on");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).setAttribute("data-in", "");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    els.forEach((el) => io.observe(el));
    // Groups (the process staircase): once the group is on screen, reveal its items one after another.
    const groups = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal-group]"));
    const timers: number[] = [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gio = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          gio.unobserve(e.target);
          const items = Array.from(e.target.children) as HTMLElement[];
          items.forEach((it, i) => {
            if (reduce) it.setAttribute("data-in", "");
            else timers.push(window.setTimeout(() => it.setAttribute("data-in", ""), 350 + i * 750));
          });
        }
      },
      { threshold: 0.3, rootMargin: "0px 0px -12% 0px" },
    );
    groups.forEach((el) => gio.observe(el));
    return () => {
      io.disconnect();
      gio.disconnect();
      timers.forEach(clearTimeout);
      root.classList.remove("reveal-on");
    };
  }, []);
  return null;
}
