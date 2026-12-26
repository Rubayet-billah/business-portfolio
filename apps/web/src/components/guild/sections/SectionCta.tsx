import Link from "next/link";

/** Section 5 — CTA (Figma 113:2) */
export default function SectionCta() {
  return (
    <section id="contact" aria-labelledby="contact-h" className="g-sec g-cta">
      <h2 id="contact-h" className="g-display g-cta-giant" data-reveal="rise">
        <span>LET&apos;S</span> <span>TALK</span>
      </h2>
      <div>
        <p className="g-cta-sub g-serif" data-reveal>
          have a project in mind?
        </p>
        <Link href="/contact-us" className="g-cta-btn" data-reveal style={{ "--d": "0.12s" } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/calendar.svg" alt="" width={22} height={22} />
          book a meeting
        </Link>
      </div>
    </section>
  );
}
