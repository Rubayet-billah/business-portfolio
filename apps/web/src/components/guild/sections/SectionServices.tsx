const SERVICES = [
  { n: "01", title: "Web design", desc: "Fast, considered websites that look sharp and turn visitors into customers." },
  { n: "02", title: "Development", desc: "Next.js builds, CMS setups and smooth animation, shipped clean and fast." },
  { n: "03", title: "Branding", desc: "Identity systems, logos and guidelines with real personality." },
  { n: "04", title: "Marketing", desc: "Launch campaigns, content and growth work that keeps brands moving." },
];

/** Section 1 — Services (Figma 112:24) */
export default function SectionServices() {
  return (
    <section id="services" aria-labelledby="services-h" className="g-sec g-services">
      <h2 id="services-h" className="g-serif" data-reveal>
        everything your brand needs, built in-house.
      </h2>
      <div className="g-bricks" aria-hidden="true" data-reveal="fade">
        <i />
        <i />
      </div>
      <div className="g-rows">
        {SERVICES.map((s, i) => (
          <a key={s.n} href="#contact" className="g-row" data-reveal style={{ "--d": `${i * 0.09}s` } as React.CSSProperties}>
            <span className="g-row-num">{s.n}</span>
            <span className="g-row-title g-serif">{s.title}</span>
            <p className="g-row-desc">{s.desc}</p>
            <span className="g-row-go" aria-hidden="true">↗</span>
          </a>
        ))}
      </div>
    </section>
  );
}
