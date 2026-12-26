import Image from "next/image";
import CountUp from "@/components/guild/site/CountUp";

const STATS = [
  { to: 120, suffix: "+", label: "projects shipped" },
  { to: 9, suffix: "", label: "years building" },
  { to: 98, suffix: "%", label: "clients who return" },
];

// Corner order matches the Figma ring: top-right, bottom-right, bottom-left, top-left.
const TEAM = [
  { name: "Alex Rivera", role: "Creative Director", img: "alex", side: "r", pos: "tr" },
  { name: "Sam Chen", role: "Lead Developer", img: "sam", side: "r", pos: "br" },
  { name: "Lena Park", role: "Head of Growth", img: "lena", side: "l", pos: "bl" },
  { name: "Maya Okoye", role: "Brand Strategist", img: "maya", side: "l", pos: "tl" },
];

/** Section 3 — About (Figma 112:78) + Section 3b — Team (Figma 122:3) */
export default function SectionAbout() {
  return (
    <>
      <section id="about" aria-labelledby="about-h" className="g-sec g-about">
        <h2 id="about-h" className="g-display" data-reveal>
          <span>WE BUILD</span>
          <span>BRANDS THAT LAST.</span>
        </h2>
        <p className="g-about-body" data-reveal style={{ "--d": "0.1s" } as React.CSSProperties}>
          Guild Brix is a small, senior team of designers and developers. We lay the foundation, then build everything on top.
        </p>
        <div className="g-stats">
          {STATS.map((s, i) => (
            <div key={s.label} className="g-stat">
              <span className="g-stat-rule" data-reveal="line" style={{ "--d": `${i * 0.15}s` } as React.CSSProperties} />
              <span className="g-stat-num g-serif" data-reveal style={{ "--d": `${0.1 + i * 0.15}s` } as React.CSSProperties}>
                <CountUp to={s.to} suffix={s.suffix} />
              </span>
              <span className="g-stat-label" data-reveal="fade" style={{ "--d": `${0.2 + i * 0.15}s` } as React.CSSProperties}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section id="team" aria-labelledby="team-h" className="g-sec g-team">
        <div className="g-team-wrap">
          <h2 id="team-h" className="g-serif" data-reveal>
            the people behind the bricks.
          </h2>
          <p className="g-team-intro" data-reveal style={{ "--d": "0.1s" } as React.CSSProperties}>
            A remote-first team of senior designers and developers. You work directly with the people who build.
          </p>
          <div className="g-orbit-wrap" aria-hidden="false">
            <i className="g-ring" aria-hidden="true" />
            <span className="g-ring-mark" aria-hidden="true">
              <i />
              <i />
            </span>
            <ul className="g-orbit" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {TEAM.map((p) => (
                <li key={p.name} className={`g-orb g-orb-${p.pos}`} data-side={p.side}>
                  <div className="g-orb-in">
                    <Image src={`/images/team/${p.img}.png`} alt={p.name} width={100} height={100} />
                  </div>
                  <div className="g-orb-arm" aria-hidden="true">
                    <div className="g-orb-spin">
                      <div className="g-orb-label">
                        <b>{p.name}</b>
                        <span>{p.role}</span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <ul className="g-roster" style={{ listStyle: "none", padding: 0 }}>
            {TEAM.map((p) => (
              <li key={p.name}>
                <b>{p.name}</b>
                <span>{p.role}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
