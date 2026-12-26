"use client";

import { useEffect, useRef, useState } from "react";
import { getSliceAudio, type SoundState } from "./slice-audio";

/**
 * The GUILDBRIX wordmark. It renders as normal HTML text first (and stays that way for
 * reduced motion / no WebGL); once three.js is up the letters become sliceable
 * Fruit-Ninja-style pieces drawn over it (see slice-engine.ts).
 *
 * A speech-bubble hint under the wordmark ("swipe to slice", with an animated slash)
 * shows while slicing is available and fades away after the first cut.
 */
export default function SliceWordmark({ className }: { className: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [inkBottom, setInkBottom] = useState<number | null>(null); // null = slicing not running
  const [sliced, setSliced] = useState(false);
  const wasLocked = useRef(false);
  const [sound, setSound] = useState<SoundState>("locked");

  useEffect(() => {
    const a = getSliceAudio();
    if (!a) return;
    const sync = () => setSound(a.state());
    sync();
    return a.subscribe(sync);
  }, []);

  useEffect(() => {
    const el = ref.current;
    const section = el?.closest("section");
    if (!el || !section) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let engine: Awaited<ReturnType<typeof import("./slice-engine").createSliceEngine>> = null;
    let cancelled = false;
    let timer = 0;
    const audio = getSliceAudio();
    // Audio stays locked until a real gesture; the first click/tap/key anywhere unlocks it.
    const unlock = () => audio?.unlock();
    const gestures = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
    gestures.forEach((g) => window.addEventListener(g, unlock, { passive: true }));

    const start = async () => {
      if (reduce.matches || engine || cancelled) return;
      const { createSliceEngine } = await import("./slice-engine");
      const e = await createSliceEngine(section, el, {
        onLayout: ({ inkBottom: b }) => setInkBottom(b),
        onSlice: (speed) => {
          setSliced(true);
          audio?.cut(speed);
        },
        onSwipe: (speed) => audio?.swoosh(speed),
      });
      if (cancelled || reduce.matches) {
        e?.destroy();
        return;
      }
      engine = e;
    };
    const stop = () => {
      engine?.destroy();
      engine = null;
      setInkBottom(null);
    };
    const onPref = () => (reduce.matches ? stop() : void start());

    // Rebuild (and reset) when the section is resized.
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void engine?.layout(), 160);
    });
    ro.observe(section);

    void start();
    reduce.addEventListener("change", onPref);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      ro.disconnect();
      reduce.removeEventListener("change", onPref);
      gestures.forEach((g) => window.removeEventListener(g, unlock));
      stop();
    };
  }, []);

  const showHint = inkBottom !== null && !sliced;

  return (
    <>
      <p ref={ref} aria-hidden="true" className={className}>
        GUILDBRIX
      </p>

      {inkBottom !== null && getSliceAudio() && (
        <div className="sound-hint">
          <button
            type="button"
            className="sound-hint-btn"
            onPointerDownCapture={() => {
              wasLocked.current = getSliceAudio()?.state() === "locked";
            }}
            onKeyDownCapture={() => {
              wasLocked.current = getSliceAudio()?.state() === "locked";
            }}
            onClick={() => {
              const a = getSliceAudio();
              if (!a) return;
              // The very first click anywhere (this button included) only unlocks sound.
              if (wasLocked.current) {
                wasLocked.current = false;
                a.setMuted(false);
                a.unlock();
              } else if (a.state() === "on") a.setMuted(true);
              else {
                a.setMuted(false);
                a.unlock();
              }
            }}
            aria-label={sound === "on" ? "Mute slice sounds" : "Turn on slice sounds"}
            aria-pressed={sound === "on"}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7.33 3.33 4 6H2v4h2l3.33 2.67V3.33Z" />
              {sound === "on" ? (
                <>
                  <path d="M10 6a3 3 0 0 1 0 4" />
                  <path d="M12 4.2a5.6 5.6 0 0 1 0 7.6" />
                </>
              ) : (
                <path d="m10.67 6.33 3.33 3.34m0-3.34-3.33 3.34" />
              )}
            </svg>
          </button>
        </div>
      )}

      {inkBottom !== null && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute z-[22] transition-opacity duration-500 ${showHint ? "opacity-100" : "opacity-0"}`}
          style={
            {
              // Figma 131:2: the 214x91 sketch bubble, tilted, scaled to ~75%, centred at x=1263.6 of the 1440 frame, just under the wordmark ink.
              "--bw": "max(132px, calc(160 * var(--ux)))",
              top: `calc(${inkBottom}px + var(--bw) * 91 / 428 + max(8px, calc(10 * var(--ux))))`,
              left: "clamp(calc(var(--bw) / 2 + 8px), calc(1263.6 * var(--ux)), calc(100% - var(--bw) / 2 - 8px))",
              width: "var(--bw)",
              height: "calc(var(--bw) * 91 / 214)",
              transform: "translate(-50%, -50%) rotate(-7deg)",
            } as React.CSSProperties
          }
        >
          <div className="slice-hint relative size-full">
            <svg viewBox="0 0 214 91" className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path
                pathLength={1}
                className="slice-hint-line"
                stroke="#fff"
                strokeOpacity="0.95"
                strokeWidth="2.6"
                d="M55.489 30.3L63.489 1.30001L74.489 29.3C109.489 25.3 147.489 30.3 183.489 26.3C205.489 25.3 216.489 41.3 211.489 58.3C208.489 76.3 193.489 90.3 173.489 88.3C137.489 92.3 92.489 86.3 37.489 89.3C13.489 91.3 -0.511044 74.3 1.48896 56.3C3.48896 38.3 19.489 28.3 49.489 32.3L59.489 28.3M57.489 32.3L64.489 4.30001C67.489 14.3 71.489 22.3 76.489 30.3C117.489 28.3 152.489 32.3 185.489 30.3C202.489 31.3 209.489 44.3 208.489 58.3C205.489 74.3 189.489 86.3 169.489 85.3C132.489 89.3 89.489 84.3 41.489 87.3C19.489 88.3 5.48896 72.3 6.48896 58.3"
              />
            </svg>
            <span
              className="slice-hint-text absolute left-0 right-0 text-center font-hand leading-none text-white"
              style={{ top: "64%", transform: "translateY(-50%)", fontSize: "calc(var(--bw) * 30 / 214)" }}
            >
              swipe to slice
            </span>
          </div>
        </div>
      )}
    </>
  );
}
