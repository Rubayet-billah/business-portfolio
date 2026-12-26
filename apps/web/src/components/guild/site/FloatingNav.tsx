"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrickMark from "./BrickMark";

const LINKS = [
  { id: "services", label: "Services", route: "/services" },
  { id: "work", label: "Work", route: "/portfolio" },
  { id: "about", label: "About", route: "/about-us" },
  { id: "process", label: "Process", route: "/#process" },
  { id: "contact", label: "Contact", route: "/contact-us" },
];
/** Extra sections that light up an existing link. */
const ALIAS: Record<string, string> = { team: "about", words: "process" };
const TRACKED = ["services", "work", "about", "team", "process", "words", "contact"];

const SOCIAL = ["Instagram", "LinkedIn", "X", "Dribbble"];

function Star() {
  return (
    <svg className="g-nav-star" viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
      <path d="M10 0c.7 5.6 3.4 9.3 10 10-6.6.7-9.3 4.4-10 10C9.3 14.4 6.6 10.7 0 10 6.6 9.3 9.3 5.6 10 0Z" fill="currentColor" />
    </svg>
  );
}

/**
 * Floating navbar: slides in once the hero (#hero) has scrolled out of view.
 * Desktop = pill with links + CTA. Mobile = compact pill + full-page animated menu.
 */
export default function FloatingNav() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [show, setShow] = useState(!isHome);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [tone, setTone] = useState<"light" | "dark">(isHome ? "dark" : "light");
  const burgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const hero = document.getElementById("hero");
      const heroBottom = hero ? hero.getBoundingClientRect().bottom : -1;
      setShow(!hero || heroBottom <= 72);
      let cur: string | null = null;
      for (const id of TRACKED) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) cur = ALIAS[id] ?? id;
      }
      setActive(cur);
      // Tone of whatever section sits under the bar.
      const under = document.elementsFromPoint(window.innerWidth / 2, 40).find((n) => n.closest(".g-sec") && !n.closest(".g-nav"));
      const sec = under?.closest(".g-sec") as HTMLElement | null;
      if (sec) {
        const m = getComputedStyle(sec).backgroundColor.match(/[\d.]+/g)?.map(Number);
        const lum = m ? (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 : 1;
        setTone(sec.matches(".g-cta, .g-foot") || (m && (m[3] ?? 1) > 0.5 && lum < 0.45) ? "dark" : "light");
      } else if (!isHome) {
        setTone("light");
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [isHome]);

  // Lock page scroll while the full-page menu is open; Esc closes it.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.__lenis?.stop();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    // Leaving the mobile layout closes the menu.
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onMq);
    return () => {
      document.body.style.overflow = prev;
      window.__lenis?.start();
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  const close = useCallback(() => {
    window.__lenis?.start(); // let the anchor scroll run once the menu closes
    setOpen(false);
  }, []);

  return (
    <>
      <header className="g-nav" data-tone={tone} data-show={show || open ? "" : undefined} data-open={open ? "" : undefined} inert={!(show || open)}>
        <div className="g-nav-bar">
          <Link href={isHome ? "#top" : "/"} className="g-nav-logo" onClick={close} aria-label="Guild Brix, back to top">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/logo-circle.svg" alt="" width={40} height={40} />
            <BrickMark />
          </Link>
          <nav aria-label="Primary" className="g-nav-links">
            {LINKS.map((l) => (
              <Link
                key={l.id}
                href={isHome ? `#${l.id}` : l.route}
                aria-current={active === l.id || (!isHome && pathname.startsWith(l.route)) ? "true" : undefined}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <Link href="/contact-us" className="g-nav-cta">
            start a project
            <Star />
          </Link>
          <button
            ref={burgerRef}
            type="button"
            className="g-nav-burger"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div id="site-menu" className="g-menu" data-open={open ? "" : undefined} inert={!open} aria-hidden={!open}>
        <i className="g-menu-p g-menu-p1" aria-hidden="true" />
        <i className="g-menu-p g-menu-p2" aria-hidden="true" />
        <i className="g-menu-p g-menu-p3" aria-hidden="true" />
        <div className="g-menu-bricks" aria-hidden="true">
          <i />
          <i />
        </div>
        <nav aria-label="Menu" className="g-menu-nav">
          <p className="g-menu-eyebrow">
            <span>Menu</span>
          </p>
          <ul>
            {LINKS.map((l, i) => (
              <li key={l.id} style={{ "--i": i } as React.CSSProperties}>
                <Link
                  href={isHome ? `#${l.id}` : l.route}
                  onClick={close}
                  aria-current={active === l.id || (!isHome && pathname.startsWith(l.route)) ? "true" : undefined}
                >
                  <span className="g-menu-n">0{i + 1}</span>
                  <span className="g-menu-w">
                    <span className="g-menu-t">{l.label}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="g-menu-foot" style={{ "--i": 6 } as React.CSSProperties}>
          <a href="mailto:hello@guildbrix.com" className="g-menu-mail">
            <span>hello@guildbrix.com ↗</span>
          </a>
          <div className="g-menu-social">
            {SOCIAL.map((s) => (
              <a key={s} href="#">
                {s}
              </a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
