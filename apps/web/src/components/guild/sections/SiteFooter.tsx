import Link from "next/link";
import BrickMark from "@/components/guild/site/BrickMark";

const COLS = [
  {
    h: "Services",
    links: [
      ["Web design", "/services/web-design-and-development"],
      ["Brand design", "/services/brand-design"],
      ["UI/UX design", "/services/ui-ux-design"],
      ["All services", "/services"],
    ],
  },
  {
    h: "Company",
    links: [
      ["Work", "/portfolio"],
      ["About", "/about-us"],
      ["Blog", "/blog"],
      ["Contact", "/contact-us"],
    ],
  },
];

const SOCIAL = [
  { label: "LinkedIn", icon: "in" },
  { label: "X", icon: "x" },
  { label: "Instagram", icon: "ig" },
  { label: "Behance", icon: "be" },
];

const INFO = [
  ["Email", "hello@guildbrix.com"],
  ["Phone", "+1 (000) 000 0000"],
  ["Based", "Fully remote · 5 time zones"],
  ["Hours", "Mon – Fri · 9am – 6pm"],
];

/** Section 6 — Footer (Figma 149:2) */
export default function SiteFooter() {
  return (
    <footer className="g-sec g-foot">
      <div className="g-foot-brand">
        <BrickMark />
        Guild Brix
      </div>
      <p className="g-foot-tag g-serif">Brands, built brick by brick.</p>
      <nav aria-label="Footer" className="g-foot-cols">
        {COLS.map((c) => (
          <div key={c.h}>
            <h4>{c.h}</h4>
            {c.links.map(([label, href]) => (
              <Link key={label} href={href}>
                {label}
              </Link>
            ))}
          </div>
        ))}
        <div>
          <h4>Social</h4>
          <div className="g-foot-social">
            {SOCIAL.map((s) => (
              <a key={s.label} href="#" aria-label={s.label}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/icons/${s.icon}.svg`} alt="" width={18} height={18} />
              </a>
            ))}
          </div>
        </div>
      </nav>
      <hr className="g-foot-rule" />
      <dl className="g-foot-info">
        {INFO.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{k === "Email" ? <a href={`mailto:${v}`}>{v}</a> : v}</dd>
          </div>
        ))}
      </dl>
      <a href="#top" className="g-foot-top" aria-label="Back to top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/back-to-top.svg" alt="" width={52} height={52} />
        <span aria-hidden="true">↑</span>
      </a>
      <p className="g-foot-copy">© 2026 Guild Brix. All rights reserved.</p>
      <p className="g-foot-legal">
        <Link href="/terms-and-conditions">Terms &amp; Conditions</Link>
        <Link href="/privacy-policy">Privacy Policy</Link>
      </p>
    </footer>
  );
}
