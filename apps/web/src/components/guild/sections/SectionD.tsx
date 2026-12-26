import SliceWordmark from "./SliceWordmark";

/**
 * Section D — "Hero v10 — Blue Yellow" (Figma 93:49, 1440x1040).
 * No nav in this frame. The wordmark is full-bleed (scales with width); everything
 * else is centred and scales with --u. Vertical positions are % of the screen so the
 * section is always exactly 100svh. Below `lg` it stacks.
 */
export default function SectionD() {
  return (
    <section
      aria-label="Your brand deserves better"
      className="u-wt relative isolate flex min-h-screen flex-col items-center overflow-hidden px-6 pb-16 text-center text-white"
      style={{
        backgroundImage:
          "linear-gradient(180deg, rgb(16, 38, 106) 0%, rgb(26, 68, 174) 22%, rgb(47, 116, 214) 48%, rgb(74, 163, 232) 72%, rgb(156, 205, 242) 90%, rgb(199, 229, 248) 100%)",
      }}
    >
      {/* Wordmark: 201.598 / 1440 of the width, 26 in from the left, bleeds off the top */}
      <SliceWordmark
        className="-mx-6 w-[calc(100%+3rem)] self-start whitespace-nowrap pl-[1.8056vw] font-display text-[13.9999vw] font-black leading-[normal] tracking-[-0.02em] text-[#f6ff12] lg:absolute lg:left-0 lg:top-[-0.1091em] lg:m-0 lg:w-auto lg:p-0 lg:pl-[calc(26*var(--ux))] lg:text-[length:calc(201.598*var(--ux))]"
      />

      {/* Centre block (headline, intro, CTA) in one flow with Figma's gaps (28 / 30).
          It has its own scale: follows the width, capped at 1.7x the height fit. */}
      <div className="contents lg:absolute lg:inset-x-0 lg:top-[41.3462%] lg:flex lg:flex-col lg:items-center lg:[--u:min(calc(100vw/1440),calc(100svh/1040*1.7))]">
        <h1 className="mt-auto pt-10 font-serif text-[clamp(2.25rem,9vw,4.75rem)] font-normal leading-[0.96] tracking-[-0.02em] text-[#f6ff12] lg:mt-0 lg:pt-0 lg:text-[length:calc(76*var(--u))]">
          <span className="block">your brand deserves better.</span>
          <span className="block">so does your website.</span>
        </h1>

        <p className="mt-8 max-w-[520px] text-[15px] font-medium leading-[1.5] lg:mt-[calc(28*var(--u))] lg:w-[calc(520*var(--u))] lg:max-w-none lg:text-[length:calc(15*var(--u))]">
          Guild Brix is a digital agency: web design, development, branding and
          marketing built to help brands stand out and grow.
        </p>

        <a
          href="#work"
          className="relative mb-auto mt-8 flex h-[42px] w-[138px] items-center justify-center border-2 border-[#3f78e0] bg-[#10285f] text-[14px] font-medium leading-[normal] text-[#f6ff12] lg:mb-0 lg:mt-[calc(30*var(--u))] lg:h-[calc(42*var(--u))] lg:w-[calc(138*var(--u))] lg:border-[length:calc(2*var(--u))] lg:text-[length:calc(14*var(--u))]"
        >
          see our work
          {/* Corner ticks (93:66–93:69) */}
          <span aria-hidden="true" className="absolute -left-0.5 -top-0.5 h-0.5 w-2.5 bg-[#f6ff12] lg:-left-[calc(2*var(--u))] lg:-top-[calc(2*var(--u))] lg:h-[calc(2*var(--u))] lg:w-[calc(10*var(--u))]" />
          <span aria-hidden="true" className="absolute -left-0.5 -top-0.5 h-2.5 w-0.5 bg-[#f6ff12] lg:-left-[calc(2*var(--u))] lg:-top-[calc(2*var(--u))] lg:h-[calc(10*var(--u))] lg:w-[calc(2*var(--u))]" />
          <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-0.5 w-2.5 bg-[#f6ff12] lg:-bottom-[calc(2*var(--u))] lg:-right-[calc(2*var(--u))] lg:h-[calc(2*var(--u))] lg:w-[calc(10*var(--u))]" />
          <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-2.5 w-0.5 bg-[#f6ff12] lg:-bottom-[calc(2*var(--u))] lg:-right-[calc(2*var(--u))] lg:h-[calc(10*var(--u))] lg:w-[calc(2*var(--u))]" />
        </a>
      </div>
    </section>
  );
}
