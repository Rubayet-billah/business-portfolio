const WORK = [
  { cls: "g-card-1", tag: "Brand identity · Web", name: "Northwind", year: "2026" },
  { cls: "g-card-2", tag: "Web design · Dev", name: "Lumen Health", year: "2025" },
  { cls: "g-card-3", tag: "Marketing · Brand", name: "Orbit Labs", year: "2025" },
];

/** Section 2 — Work (Figma 112:53) */
export default function SectionWork() {
  return (
    <section id="work" aria-labelledby="work-h" className="g-sec g-work">
      <div className="g-work-head">
        <h2 id="work-h" className="g-serif" data-reveal>
          selected work
        </h2>
        <a href="#work" className="g-pill" data-reveal style={{ "--d": "0.1s" } as React.CSSProperties}>
          View all work ↗
        </a>
      </div>
      <div className="g-cards">
        {WORK.map((w, i) => (
          <article key={w.name} className={`g-card ${w.cls}`} data-reveal="rise" style={{ "--d": `${i * 0.12}s` } as React.CSSProperties}>
            <span className="b b1" aria-hidden="true" />
            <span className="b b2" aria-hidden="true" />
            <span className="g-tag">{w.tag}</span>
            <h3 className="g-card-name g-serif">{w.name}</h3>
            <span className="g-card-year">{w.year}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
