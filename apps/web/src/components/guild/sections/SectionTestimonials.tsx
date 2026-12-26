import Image from "next/image";

const CARDS = [
  { cls: "g-tcard-1", q: "Smooth process, sharp results. The site feels fast and unmistakably us.", name: "Daniel Cho", co: "Lumen Health", img: "daniel" },
  { cls: "g-tcard-2", q: "They think like builders, not just designers. Every decision had a reason.", name: "Aisha Bello", co: "Orbit Labs", img: "aisha" },
  { cls: "g-tcard-3", q: "Best agency experience we've had. On time, on budget and genuinely fun.", name: "Tom Reed", co: "Kairo", img: "tom" },
];

/** Section 4b — Testimonials (Figma 122:24) */
export default function SectionTestimonials() {
  return (
    <section id="words" aria-labelledby="words-h" className="g-sec g-quotes">
      <h2 id="words-h" className="g-serif" data-reveal>
        kind words
      </h2>
      <figure className="g-feature">
        <span className="g-feature-mark g-serif" aria-hidden="true" data-reveal="fade">
          “
        </span>
        <blockquote className="g-serif" data-reveal style={{ "--d": "0.08s" } as React.CSSProperties}>
          Guild Brix rebuilt our brand and website in eight weeks. Inquiries doubled and people finally understand what we do.
        </blockquote>
        <figcaption className="g-by" data-reveal style={{ "--d": "0.2s" } as React.CSSProperties}>
          <Image src="/images/t/maria.png" alt="" width={56} height={56} />
          <div>
            <b>Maria Novak</b>
            <span>Founder, Northwind</span>
          </div>
        </figcaption>
      </figure>
      <div className="g-tcards">
        {CARDS.map((c, i) => (
          <figure key={c.name} className={`g-tcard ${c.cls}`} style={{ margin: 0, "--d": `${i * 0.12}s` } as React.CSSProperties} data-reveal="rise">
            <blockquote style={{ margin: 0 }}>
              <p>{c.q}</p>
            </blockquote>
            <figcaption>
              <Image src={`/images/t/${c.img}.png`} alt="" width={48} height={48} />
              <div>
                <b>{c.name}</b>
                <span>{c.co}</span>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
