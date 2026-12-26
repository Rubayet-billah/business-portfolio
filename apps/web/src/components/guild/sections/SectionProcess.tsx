const STEPS = [
  { n: "01", t: "Discover", d: "We learn your goals, audience and market.", w: "WEEK 1" },
  { n: "02", t: "Design", d: "Brand, layout and motion shaped into a clear direction.", w: "WEEKS 2 – 3" },
  { n: "03", t: "Build", d: "Fast, clean development, tested on every screen.", w: "WEEKS 4 – 7" },
  { n: "04", t: "Grow", d: "Launch, measure and keep improving with you.", w: "WEEK 8 +" },
];

/** Section 4 — Process (Figma 112:90): a four-step staircase */
export default function SectionProcess() {
  return (
    <section id="process" aria-labelledby="process-h" className="g-sec g-process">
      <h2 id="process-h" className="g-serif" data-reveal>
        how we work
      </h2>
      <ol className="g-steps" data-reveal-group style={{ listStyle: "none", padding: 0 }}>
        {STEPS.map((s, i) => (
          <li key={s.n} className={`g-step g-step-${i + 1}`} style={{ "--i": i } as React.CSSProperties}>
            <span className="g-step-num g-serif">{s.n}</span>
            <h3>{s.t}</h3>
            <p>{s.d}</p>
            <span className="g-step-week">{s.w}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
