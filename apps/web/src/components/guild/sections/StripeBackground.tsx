"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Mesh, Program, Renderer, Texture, Triangle, Vec2 } from "ogl";
import { STRIPE_FRAGMENT, STRIPE_VERTEX } from "./stripe-shader";

const MAX_DPR = 2;
/** Image fit: 0 = contain, 1 = cover (right/top anchored). Keep in sync with the CSS fallback. */
const FIT = 0.5;
/** Cursor easing per 60fps frame (frame-rate independent below). */
const MOUSE_LERP = 0.08;
/** Time offset used for the idle motion's start. */
const STILL_TIME = 0;

/**
 * Sets up the WebGL stripes. Returns a cleanup function, or null when WebGL is
 * unavailable (the CSS fallback then stays visible).
 */
function createStripes(
  container: HTMLElement,
  img: HTMLImageElement,
  section: HTMLElement,
  onReady: () => void,
  onLost: () => void,
  still: boolean,
): (() => void) | null {
  let renderer: Renderer;
  try {
    renderer = new Renderer({
      dpr: Math.min(window.devicePixelRatio || 1, MAX_DPR),
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  const gl = renderer.gl;
  const canvas = gl.canvas as HTMLCanvasElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block";
  container.appendChild(canvas);

  let program: Program;
  let mesh: Mesh;
  try {
    // Upload the pixels untouched (no colour-space conversion), so the resting
    // frame is the asset.
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const isWebgl2 = renderer.isWebgl2;
    const texture = new Texture(gl, {
      image: img,
      flipY: false,
      generateMipmaps: isWebgl2, // NPOT mipmaps need WebGL2
      minFilter: isWebgl2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
      magFilter: gl.LINEAR,
      wrapS: gl.CLAMP_TO_EDGE,
      wrapT: gl.CLAMP_TO_EDGE,
    });
    program = new Program(gl, {
      vertex: STRIPE_VERTEX,
      fragment: STRIPE_FRAGMENT,
      uniforms: {
        tMap: { value: texture },
        uImg: { value: new Vec2(img.naturalWidth, img.naturalHeight) },
        uTime: { value: 0 },
        uMouse: { value: new Vec2(0.7, 0.7) },
        uMouseOn: { value: 0 },
        uResolution: { value: new Vec2(1, 1) },
        uScroll: { value: 0 },
        uMotion: { value: still ? 0 : 1 },
        uFit: { value: FIT },
      },
      depthTest: false,
    });
    mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  } catch {
    canvas.remove();
    return null;
  }

  const u = program.uniforms;
  const mouseTarget = new Vec2(0.7, 0.7);
  let mouseOnTarget = 0;
  let scrollTarget = 0;
  let lastScrollY = window.scrollY;
  let lastScrollT = performance.now();

  let raf = 0;
  let prev = 0;
  let visible = true;
  let disposed = false;
  let clock = still ? STILL_TIME : 0;

  const touch = window.matchMedia("(pointer: coarse)").matches;

  const draw = () => renderer.render({ scene: mesh });

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    u.uResolution.value.set(gl.drawingBufferWidth, gl.drawingBufferHeight);
    if (still) draw();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = container.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = 1 - (e.clientY - r.top) / r.height;
    const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
    mouseTarget.set(x, y);
    mouseOnTarget = inside ? 1 : 0;
  };
  const onLeave = () => {
    mouseOnTarget = 0;
  };

  const onScroll = () => {
    const now = performance.now();
    const dy = Math.abs(window.scrollY - lastScrollY);
    const dt = Math.max(1, now - lastScrollT);
    lastScrollY = window.scrollY;
    lastScrollT = now;
    // px/ms -> 0..1, so a brisk wheel flick reaches ~1.
    scrollTarget = Math.min(1, Math.max(scrollTarget, (dy / dt) / 2.5));
  };

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - prev) / 1000) || 1 / 60;
    prev = t;

    // Frame-rate independent easing (0.08 per 60fps frame).
    const k = 1 - Math.pow(1 - MOUSE_LERP, dt * 60);
    u.uMouse.value.x += (mouseTarget.x - u.uMouse.value.x) * k;
    u.uMouse.value.y += (mouseTarget.y - u.uMouse.value.y) * k;
    u.uMouseOn.value += (mouseOnTarget - u.uMouseOn.value) * k;

    // Scroll energy rises quickly, settles over ~1s.
    u.uScroll.value += (scrollTarget - u.uScroll.value) * (1 - Math.pow(0.9, dt * 60));
    scrollTarget *= Math.pow(0.94, dt * 60);

    // Accumulate time so a speed change never makes the pattern jump.
    clock += dt * (1 + 1.2 * u.uScroll.value);
    u.uTime.value = clock;

    draw();
  };

  const sync = () => {
    if (still) return;
    const run = visible && !document.hidden;
    if (run && !raf) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
    onLost();
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  io.observe(section);

  const ro = new ResizeObserver(resize);
  ro.observe(container);

  if (!still) {
    // Mouse effects are skipped on touch devices; the idle motion stays.
    if (!touch) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", sync);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);

  resize();
  draw(); // first frame before the canvas replaces the fallback
  onReady();
  sync();

  return () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    raf = 0;
    io.disconnect();
    ro.disconnect();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("scroll", onScroll);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("visibilitychange", sync);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
}

/**
 * Live WebGL stripes for Hero v8. The static asset <img> is shown first and stays
 * if WebGL is unavailable; the canvas (same asset as a texture, same fit) fades in
 * over it once ready. Sits behind the content (absolute, z-index -1).
 */
export default function StripeBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const section = container?.closest("section");
    const img = container?.querySelector("img");
    if (!container || !section || !img) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | null = null;
    let disposed = false;

    const showFallback = (on: boolean) => {
      if (fallbackRef.current) fallbackRef.current.style.opacity = on ? "1" : "0";
    };

    // (Re)start whenever the reduced-motion preference changes.
    const apply = () => {
      if (disposed) return;
      stop?.();
      stop = createStripes(
        container,
        img,
        section,
        () => showFallback(false),
        () => showFallback(true),
        reduce.matches, // reduced motion: one still frame (= the asset), no loop
      );
      if (!stop) showFallback(true);
    };

    const start = () => apply();
    if (img.complete && img.naturalWidth > 0) start();
    else img.addEventListener("load", start, { once: true });

    reduce.addEventListener("change", apply);
    return () => {
      disposed = true;
      img.removeEventListener("load", start);
      reduce.removeEventListener("change", apply);
      stop?.();
      stop = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-white"
      style={{ zIndex: -1 }}
    >
      <div
        ref={fallbackRef}
        className="absolute inset-0 transition-opacity duration-500"
        style={{ containerType: "size" }}
      >
        {/* Same fit as the shader: width = mix(contain, cover) of the 1555:1011 asset */}
        <Image
          src="/images/sections/c-stripes.png"
          alt=""
          width={3110}
          height={2022}
          preload
          unoptimized
          className="absolute right-0 top-0 h-auto max-w-none"
          style={{
            width: `calc(min(100cqw, 100cqh * 3110 / 2022) * ${1 - FIT} + max(100cqw, 100cqh * 3110 / 2022) * ${FIT})`,
          }}
        />
      </div>
    </div>
  );
}
