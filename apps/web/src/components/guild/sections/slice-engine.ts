/**
 * Fruit-Ninja style slicing for the GUILDBRIX wordmark (three.js).
 *
 * - Every letter is a textured quad (the letter drawn to a canvas, positioned from the
 *   DOM wordmark's own per-character boxes, so it lines up with the HTML text).
 * - A swipe (pointer segment) cuts every convex piece it crosses along the swipe line;
 *   both halves keep their texture mapping, get pushed apart, pop up, spin and fall.
 *   Falling pieces can be cut again.
 * - Cuts only happen where the swipe touches visible ink, so swiping through the empty
 *   padding of a letter does nothing.
 * - A blade trail follows the swipe, with a few sparks on every cut.
 * - Once every fragment of a cut letter has left the view, a fresh letter glides in from
 *   the top in its place (one soft overshoot, a damped pendulum swing).
 *
 * Everything is in CSS pixels, y down, origin at the section's top-left corner.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

const MAX_DPR = 2;
/** Wait (ms) after the last fragment of a cut letter has left the view; 0 = drop the same frame. */
const POP_DELAY_MS = 0;
/** Drop-in animation length (letter glides in from the top and swings to rest). */
const DROP_S = 0.5;
/** Safety net: bring the letter back even if a fragment is still hanging around. */
const RESPAWN_FALLBACK_MS = 6000;
/** Pointer speed (px/ms) above which a mouse "swipe" slices (touch and pressed buttons always do). */
const MIN_SPEED = 0.45;
const MAX_SEGMENT = 420;
const TRAIL_MS = 190;
const MAX_TRAIL = 24;
/** Length (px) of the pointed blade tip. */
const TIP_LEN = 26;
const MAX_SPARKS = 160;

interface Letter {
  /** Padded quad rect in section px. */
  x: number;
  y: number;
  w: number;
  h: number;
  tex: CanvasTexture;
  /** Alpha channel of the letter canvas (iw x ih), for ink tests. */
  ink: Uint8Array;
  iw: number;
  ih: number;
  cutAt: number;
  respawned: boolean;
  /** When (performance.now) the replacement pops up; 0 = not scheduled. */
  spawnAt: number;
  pieces: Set<Piece>;
}

interface Piece {
  letter: Letter;
  /** Convex polygon, local coords (centroid at 0,0). */
  verts: { x: number; y: number }[];
  /** Affine map local -> texture uv (image coords, v down): u = au*x + bu*y + cu. */
  uv: { au: number; bu: number; cu: number; av: number; bv: number; cv: number };
  mesh: Mesh;
  geo: BufferGeometry;
  mat: MeshBasicMaterial;
  x: number;
  y: number;
  rot: number;
  vx: number;
  vy: number;
  w: number;
  dynamic: boolean;
  fade: number;
  /** Drop-in progress 0..1 (1 = at rest). */
  pop: number;
  /** Rest position / how far above it the drop starts / start tilt (rad). */
  homeY: number;
  dropDist: number;
  tilt: number;
  radius: number;
}

export interface SliceCallbacks {
  /** After every layout: the lowest ink pixel of the wordmark, in section px. */
  onLayout?: (info: { inkBottom: number }) => void;
  /** Whenever a swipe actually cuts something. */
  onSlice?: (speed: number) => void;
  /** The blade just started moving after being idle (swoosh moment). */
  onSwipe?: (speed: number) => void;
}

export interface SliceEngine {
  /** Re-measure and rebuild (call on resize). */
  layout: () => Promise<void>;
  destroy: () => void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Smooth glide that overshoots the rest position slightly (~4%) and eases back. 0..1 -> 0..1. */
const easeOutSwing = (t: number) => {
  const c1 = 1.0;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export async function createSliceEngine(
  section: HTMLElement,
  textEl: HTMLElement,
  callbacks: SliceCallbacks = {},
): Promise<SliceEngine | null> {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  // 2D layer for juice splats that stay on screen for a moment, under the flying pieces.
  const splatCv = document.createElement("canvas");
  splatCv.setAttribute("aria-hidden", "true");
  splatCv.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:19;display:block";
  section.appendChild(splatCv);
  const splatCtx = splatCv.getContext("2d");
  type Splat = { t: number; cv: HTMLCanvasElement; ox: number; oy: number; w: number; h: number; cx: number; cy: number };
  const splats: Splat[] = [];
  const SPLAT_HOLD = 1700;
  const SPLAT_FADE = 2600;
  const SPLAT_ALPHA = 0.72;
  /** Closed organic blob: wobbly radius, smoothed with quadratic curves. */
  const blobPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number, stretch: number) => {
    const n = 12;
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * rand(0.72, 1.18);
      const x = Math.cos(a) * rr * stretch;
      const y = Math.sin(a) * rr;
      pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
    for (let i = 0; i < n; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
    }
    ctx.closePath();
  };
  /** Fat, rounded "finger" of juice from the pool: tapers slightly, ends in a lumpy blob. */
  const armPath = (ctx: CanvasRenderingContext2D, ox: number, oy: number, a: number, len: number, w: number) => {
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const ex = ox + Math.cos(a) * len;
    const ey = oy + Math.sin(a) * len;
    const wob = rand(-0.25, 0.25) * w;
    ctx.moveTo(ox + nx * w, oy + ny * w);
    ctx.quadraticCurveTo(ox + Math.cos(a) * len * 0.55 + nx * (w * 0.55 + wob), oy + Math.sin(a) * len * 0.55 + ny * (w * 0.55 + wob), ex + nx * w * 0.6, ey + ny * w * 0.6);
    ctx.lineTo(ex - nx * w * 0.6, ey - ny * w * 0.6);
    ctx.quadraticCurveTo(ox + Math.cos(a) * len * 0.55 - nx * (w * 0.55 - wob), oy + Math.sin(a) * len * 0.55 - ny * (w * 0.55 - wob), ox - nx * w, oy - ny * w);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    blobPath(ctx, ex, ey, w * rand(0.95, 1.5), rand(0, 6.28), rand(1, 1.3));
    ctx.fill();
    ctx.beginPath();
  };
  const splatBurst = (x0: number, y0: number, nx: number, ny: number, speed: number) => {
    // Every splat is its own size, shade and spot, so a swipe across the word never repeats.
    const scale = rand(0.55, 1.5);
    const base = rand(15, 30) * scale;
    const ang = Math.atan2(ny, nx);
    const jit = base * 0.9;
    const x = x0 + rand(-jit, jit);
    const y = y0 + rand(-jit, jit);
    const reach = base * 6.5;
    const pad = reach + 12;
    const dpr = Math.min(renderer.getPixelRatio(), 1.5);
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(pad * 2 * dpr);
    cv.height = Math.ceil(pad * 2 * dpr);
    const c = cv.getContext("2d");
    if (!c) return;
    c.scale(dpr, dpr);
    const ox = pad;
    const oy = pad;
    const rot = rand(0, Math.PI * 2);
    const hue = rand(-4, 5);
    c.fillStyle = `hsl(${hue < 0 ? 360 + hue : hue} 100% ${rand(26, 36)}%)`;
    c.beginPath();
    // Irregular pool.
    blobPath(c, ox, oy, base, rot, rand(1, 1.35));
    c.fill();
    c.beginPath();
    blobPath(c, ox + rand(-0.4, 0.4) * base, oy + rand(-0.4, 0.4) * base, base * rand(0.6, 0.9), rot + 1, rand(1, 1.3));
    c.fill();
    c.beginPath();
    // Fat arms at random angles and lengths, skewed along the swipe.
    const arms = 5 + Math.floor(Math.random() * 5);
    for (let i = 0; i < arms; i++) {
      const along = Math.random() < 0.45;
      const a = along ? ang + (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.4, 0.4) : rand(0, Math.PI * 2);
      const len = base * (along ? rand(1.5, 3) : rand(1.1, 2.1));
      armPath(c, ox, oy, a, len, base * rand(0.3, 0.5));
    }
    // Beads: round droplets, big ones near the pool, tiny ones far out.
    const beads = 18 + Math.floor(Math.random() * 22) + Math.round(Math.min(10, speed / 250));
    for (let i = 0; i < beads; i++) {
      const t = Math.pow(Math.random(), 0.7);
      const d = base * (1.6 + t * 4.4);
      const a = Math.random() < 0.5 ? ang + (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.9, 0.9) : rand(0, Math.PI * 2);
      const r = Math.max(0.9, base * rand(0.05, 0.2) * (1 - t * 0.75));
      blobPath(c, ox + Math.cos(a) * d, oy + Math.sin(a) * d, r, rand(0, 6.28), rand(1, 1.5));
      c.fill();
      c.beginPath();
    }
    // A couple of medium satellite blots.
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      const a = rand(0, Math.PI * 2);
      const d = base * rand(1.9, 3.4);
      blobPath(c, ox + Math.cos(a) * d, oy + Math.sin(a) * d, base * rand(0.18, 0.34), rand(0, 6.28), rand(1, 1.4));
      c.fill();
      c.beginPath();
    }
    // Smear: stretched streak flung along the blade direction.
    for (let i = 0; i < 1 + Math.floor(Math.random() * 2); i++) {
      const a = ang + (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.25, 0.25);
      const len = base * rand(2.8, 4.8);
      armPath(c, ox, oy, a, len, base * rand(0.14, 0.26));
    }
    c.globalCompositeOperation = "source-atop";
    const g = c.createRadialGradient(ox, oy, 0, ox, oy, base * 1.5);
    g.addColorStop(0, "rgba(70,0,6,0.7)");
    g.addColorStop(1, "rgba(70,0,6,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, cv.width / dpr, cv.height / dpr);
    splats.push({ t: performance.now(), cv, ox: x - pad, oy: y - pad, w: pad * 2, h: pad * 2, cx: x, cy: y });
    if (splats.length > 14) splats.shift();
  };
  const drawSplats = (now: number): boolean => {
    if (!splatCtx) return false;
    const dpr = renderer.getPixelRatio();
    if (splatCv.width !== Math.ceil(W * dpr) || splatCv.height !== Math.ceil(H * dpr)) {
      splatCv.width = Math.ceil(W * dpr);
      splatCv.height = Math.ceil(H * dpr);
    }
    splatCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    splatCtx.clearRect(0, 0, W, H);
    while (splats.length && now - splats[0].t > SPLAT_HOLD + SPLAT_FADE) splats.shift();
    for (const sp of splats) {
      const age = now - sp.t;
      const pop = Math.min(1, age / 120);
      const k = 0.35 + 0.65 * (1 - Math.pow(1 - pop, 3));
      const fade = age < SPLAT_HOLD ? 1 : Math.pow(1 - (age - SPLAT_HOLD) / SPLAT_FADE, 1.5);
      // Whole splat is one opaque layer, then drawn once with alpha: overlaps never show.
      splatCtx.globalAlpha = SPLAT_ALPHA * fade;
      splatCtx.drawImage(sp.cv, sp.cx - (sp.w / 2) * k, sp.cy - (sp.h / 2) * k, sp.w * k, sp.h * k);
    }
    splatCtx.globalAlpha = 1;
    return splats.length > 0;
  };
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:20;display:block";
  section.appendChild(canvas);
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));

  const scene = new Scene();
  let W = 1;
  let H = 1;
  const camera = new OrthographicCamera(0, 1, 0, 1, -1000, 1000);
  camera.position.z = 10;

  // Touch drags that start on the wordmark must not scroll the page.
  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText = "position:absolute;z-index:21;touch-action:none;pointer-events:auto";
  section.appendChild(overlay);

  let letters: Letter[] = [];
  const pieces = new Set<Piece>();
  let disposed = false;
  let raf = 0;
  let prevT = 0;

  // ---------- sparks ----------
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkAlpha = new Float32Array(MAX_SPARKS);
  const sparkSize = new Float32Array(MAX_SPARKS);
  const sparks = Array.from({ length: MAX_SPARKS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 5 }));
  let sparkCursor = 0;
  const sparkGeo = new BufferGeometry();
  sparkGeo.setAttribute("position", new BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute("aAlpha", new BufferAttribute(sparkAlpha, 1));
  sparkGeo.setAttribute("aSize", new BufferAttribute(sparkSize, 1));
  const sparkMat = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uDpr: { value: renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aSize;
      uniform float uDpr;
      varying float vA;
      void main() {
        vA = aAlpha;
        gl_PointSize = aSize * uDpr;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA;
        gl_FragColor = vec4(1.0, 0.98, 0.55, a);
      }
    `,
  });
  const sparkPoints = new Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 5;
  scene.add(sparkPoints);

  // ---------- blade trail ----------
  const trail: { x: number; y: number; t: number }[] = [];
  const makeRibbon = (half: number, color: [number, number, number], additive: boolean) => {
    // +1 point: the pointed tip ahead of the newest trail point.
    const pos = new Float32Array((MAX_TRAIL + 1) * 2 * 3);
    const alpha = new Float32Array((MAX_TRAIL + 1) * 2);
    const idx: number[] = [];
    for (let i = 0; i < MAX_TRAIL; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("aAlpha", new BufferAttribute(alpha, 1));
    geo.setIndex(idx);
    const mat = new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      ...(additive ? { blending: AdditiveBlending } : {}),
      uniforms: { uColor: { value: color } },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vA;
        void main() {
          vA = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        uniform vec3 uColor;
        varying float vA;
        void main() { gl_FragColor = vec4(uColor, vA); }
      `,
    });
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    return { geo, mat, pos, alpha, half, mesh };
  };
  const glow = makeRibbon(9, [1, 0.93, 0.35], true);
  const core = makeRibbon(2.6, [1, 1, 1], false);

  const updateRibbon = (r: ReturnType<typeof makeRibbon>, now: number) => {
    const n = trail.length;
    r.geo.setDrawRange(0, n < 2 ? 0 : n * 6);
    if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const p = trail[i];
      const a = trail[Math.max(0, i - 1)];
      const b = trail[Math.min(n - 1, i + 1)];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const life = Math.max(0, 1 - (now - p.t) / TRAIL_MS);
      const taper = Math.pow((i + 1) / n, 0.8);
      const w = r.half * taper * life;
      r.pos.set([p.x - dy * w, p.y + dx * w, 3, p.x + dy * w, p.y - dx * w, 3], i * 6);
      const al = life * taper;
      r.alpha[i * 2] = al;
      r.alpha[i * 2 + 1] = al;
    }
    // Pointed blade tip: one extra vertex ahead of the head, zero width (a "<" shaped point
    // instead of a flat cut end).
    const h = trail[n - 1];
    const h0 = trail[Math.max(0, n - 3)];
    let tx = h.x - h0.x;
    let ty = h.y - h0.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const reach = TIP_LEN;
    const hl = Math.max(0, 1 - (now - h.t) / TRAIL_MS);
    r.pos.set([h.x + tx * reach, h.y + ty * reach, 3, h.x + tx * reach, h.y + ty * reach, 3], n * 6);
    r.alpha[n * 2] = hl * 0.9;
    r.alpha[n * 2 + 1] = hl * 0.9;
    r.geo.attributes.position.needsUpdate = true;
    r.geo.attributes.aAlpha.needsUpdate = true;
  };

  // ---------- pieces ----------
  const buildGeometry = (p: Piece) => {
    const n = p.verts.length;
    const pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    p.verts.forEach((v, i) => {
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      uv[i * 2] = p.uv.au * v.x + p.uv.bu * v.y + p.uv.cu;
      uv[i * 2 + 1] = 1 - (p.uv.av * v.x + p.uv.bv * v.y + p.uv.cv); // texture v is up
    });
    const idx: number[] = [];
    for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1);
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("uv", new BufferAttribute(uv, 2));
    geo.setIndex(idx);
    p.radius = Math.max(...p.verts.map((v) => Math.hypot(v.x, v.y)));
    return geo;
  };

  const addPiece = (p: Omit<Piece, "mesh" | "geo" | "mat" | "radius">): Piece => {
    const piece = p as Piece;
    piece.mat = new MeshBasicMaterial({
      map: piece.letter.tex,
      transparent: true,
      side: DoubleSide, // y-down camera flips the winding
      depthTest: false,
      depthWrite: false,
      opacity: piece.fade,
    });
    piece.geo = buildGeometry(piece);
    piece.mesh = new Mesh(piece.geo, piece.mat);
    syncMesh(piece);
    scene.add(piece.mesh);
    piece.letter.pieces.add(piece);
    pieces.add(piece);
    return piece;
  };

  const removePiece = (p: Piece) => {
    scene.remove(p.mesh);
    p.geo.dispose();
    p.mat.dispose();
    p.letter.pieces.delete(p);
    pieces.delete(p);
  };

  function syncMesh(p: Piece) {
    p.mesh.position.set(p.x, p.y, 0);
    p.mesh.rotation.z = p.rot;
    p.mat.opacity = p.fade;
  }

  const spawnLetterPiece = (l: Letter, popIn: boolean) => {
    addPiece({
      letter: l,
      verts: [
        { x: -l.w / 2, y: -l.h / 2 },
        { x: l.w / 2, y: -l.h / 2 },
        { x: l.w / 2, y: l.h / 2 },
        { x: -l.w / 2, y: l.h / 2 },
      ],
      uv: { au: 1 / l.w, bu: 0, cu: 0.5, av: 0, bv: 1 / l.h, cv: 0.5 },
      x: l.x + l.w / 2,
      y: l.y + l.h / 2,
      rot: 0,
      vx: 0,
      vy: 0,
      w: 0,
      dynamic: false,
      fade: 1,
      pop: popIn ? 0 : 1,
      homeY: l.y + l.h / 2,
      // start just above the top edge of the section, with a slight random tilt
      dropDist: l.y + l.h + 40,
      tilt: popIn ? (Math.random() < 0.5 ? -1 : 1) * rand(0.14, 0.26) : 0,
    });
    if (popIn) {
      const q = [...l.pieces].find((c) => !c.dynamic);
      if (q) {
        q.y = q.homeY - q.dropDist;
        q.rot = q.tilt;
        syncMesh(q);
      }
    }
  };

  const inkAt = (l: Letter, u: number, v: number) => {
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
    return l.ink[Math.floor(v * l.ih) * l.iw + Math.floor(u * l.iw)] > 110;
  };

  const polyArea = (v: { x: number; y: number }[]) => {
    let a = 0;
    for (let i = 0; i < v.length; i++) {
      const p = v[i];
      const q = v[(i + 1) % v.length];
      a += p.x * q.y - q.x * p.y;
    }
    return a / 2;
  };

  // Ink coverage of a polygon (sample grid), so empty slivers are dropped.
  const inkSamples = (p: Piece, verts: { x: number; y: number }[], uv: Piece["uv"]) => {
    const xs = verts.map((v) => v.x);
    const ys = verts.map((v) => v.y);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const sign = Math.sign(polyArea(verts)) || 1;
    let count = 0;
    const N = 14;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = x0 + ((i + 0.5) / N) * (x1 - x0);
        const y = y0 + ((j + 0.5) / N) * (y1 - y0);
        let inside = true;
        for (let k = 0; k < verts.length; k++) {
          const a = verts[k];
          const b = verts[(k + 1) % verts.length];
          if (sign * ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) < 0) {
            inside = false;
            break;
          }
        }
        if (inside && inkAt(p.letter, uv.au * x + uv.bu * y + uv.cu, uv.av * x + uv.bv * y + uv.cv)) count++;
      }
    }
    return count;
  };

  const sparkBurst = (x: number, y: number, nx: number, ny: number, speed: number) => {
    for (let i = 0; i < 14; i++) {
      const s = sparks[sparkCursor++ % MAX_SPARKS];
      const side = Math.random() < 0.5 ? -1 : 1;
      const a = rand(-0.9, 0.9);
      const sp = rand(120, 380) + speed * 0.05;
      s.x = x + rand(-6, 6);
      s.y = y + rand(-6, 6);
      s.vx = (nx * Math.cos(a) - ny * Math.sin(a)) * sp * side;
      s.vy = (nx * Math.sin(a) + ny * Math.cos(a)) * sp * side - rand(40, 160);
      s.max = s.life = rand(0.35, 0.7);
      s.size = rand(3, 7);
    }
  };

  /** Try to cut `p` with the swipe segment a->b (section px). Returns true when cut. */
  const trySlice = (p: Piece, ax: number, ay: number, bx: number, by: number, swipeSpeed: number): boolean => {
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    const toLocal = (x: number, y: number) => ({ x: c * (x - p.x) + s * (y - p.y), y: -s * (x - p.x) + c * (y - p.y) });
    // Quick reject: far from the piece.
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const half = Math.hypot(bx - ax, by - ay) / 2;
    if (Math.hypot(mx - p.x, my - p.y) > p.radius + half + 2) return false;

    const a = toLocal(ax, ay);
    const b = toLocal(bx, by);
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < 1) return false;
    const dx = (b.x - a.x) / L;
    const dy = (b.y - a.y) / L;
    const nx = -dy;
    const ny = dx;
    const d0 = nx * a.x + ny * a.y;
    const sd = p.verts.map((v) => nx * v.x + ny * v.y - d0);
    if (Math.min(...sd) > -0.5 || Math.max(...sd) < 0.5) return false;

    // Chord of the cut line inside the polygon.
    const hits: { x: number; y: number }[] = [];
    for (let i = 0; i < p.verts.length; i++) {
      const j = (i + 1) % p.verts.length;
      if ((sd[i] >= 0) !== (sd[j] >= 0)) {
        const t = sd[i] / (sd[i] - sd[j]);
        hits.push({ x: p.verts[i].x + (p.verts[j].x - p.verts[i].x) * t, y: p.verts[i].y + (p.verts[j].y - p.verts[i].y) * t });
      }
    }
    if (hits.length < 2) return false;
    const t0 = Math.min(...hits.map((h) => dx * (h.x - a.x) + dy * (h.y - a.y)));
    const t1 = Math.max(...hits.map((h) => dx * (h.x - a.x) + dy * (h.y - a.y)));
    if (t1 < 0 || t0 > L) return false; // the swipe never reaches the polygon
    const tA = Math.max(t0, 0);
    const tB = Math.min(t1, L);
    // Must touch ink along the part of the chord the swipe actually covers.
    let ink = 0;
    const steps = Math.max(1, Math.ceil((tB - tA) / 3));
    for (let i = 0; i <= steps; i++) {
      const t = tA + ((tB - tA) * i) / steps;
      const lx = a.x + dx * t;
      const ly = a.y + dy * t;
      if (inkAt(p.letter, p.uv.au * lx + p.uv.bu * ly + p.uv.cu, p.uv.av * lx + p.uv.bv * ly + p.uv.cv)) ink++;
    }
    if (ink < (steps > 2 ? 2 : 1)) return false;

    // Split the polygon into the two sides.
    const side1: { x: number; y: number }[] = [];
    const side2: { x: number; y: number }[] = [];
    for (let i = 0; i < p.verts.length; i++) {
      const j = (i + 1) % p.verts.length;
      const vi = p.verts[i];
      const vj = p.verts[j];
      (sd[i] >= 0 ? side1 : side2).push(vi);
      if ((sd[i] >= 0) !== (sd[j] >= 0)) {
        const t = sd[i] / (sd[i] - sd[j]);
        const q = { x: vi.x + (vj.x - vi.x) * t, y: vi.y + (vj.y - vi.y) * t };
        side1.push(q);
        side2.push({ ...q });
      }
    }

    // World-space swipe direction + normal (side1 is on the +normal side).
    const wdx = (bx - ax) / Math.hypot(bx - ax, by - ay);
    const wdy = (by - ay) / Math.hypot(bx - ax, by - ay);
    const wnx = -wdy;
    const wny = wdx;

    const spawned: Piece[] = [];
    [side1, side2].forEach((poly, k) => {
      if (poly.length < 3 || Math.abs(polyArea(poly)) < 30) return;
      if (inkSamples(p, poly, p.uv) < 3) return;
      // Re-centre on the centroid.
      let cx = 0;
      let cy = 0;
      let A = 0;
      for (let i = 0; i < poly.length; i++) {
        const u = poly[i];
        const v = poly[(i + 1) % poly.length];
        const cr = u.x * v.y - v.x * u.y;
        A += cr;
        cx += (u.x + v.x) * cr;
        cy += (u.y + v.y) * cr;
      }
      cx /= 3 * A;
      cy /= 3 * A;
      const verts = poly.map((v) => ({ x: v.x - cx, y: v.y - cy }));
      const uv = {
        au: p.uv.au,
        bu: p.uv.bu,
        cu: p.uv.cu + p.uv.au * cx + p.uv.bu * cy,
        av: p.uv.av,
        bv: p.uv.bv,
        cv: p.uv.cv + p.uv.av * cx + p.uv.bv * cy,
      };
      // World position of the new centroid (rotate by the parent's rotation).
      const ox = c * cx - s * cy;
      const oy = s * cx + c * cy;
      const sign = k === 0 ? 1 : -1;
      const sep = 150 + Math.min(swipeSpeed * 0.12, 260);
      const spin = (1.2 + Math.random() * 2.2) * sign * (Math.random() < 0.15 ? -1 : 1);
      spawned.push(
        addPiece({
          letter: p.letter,
          verts,
          uv,
          x: p.x + ox,
          y: p.y + oy,
          rot: p.rot,
          // parent motion (+ its spin at that point) + push apart + pop up + a bit of swipe momentum
          vx: p.vx - p.w * oy + wnx * sep * sign + wdx * swipeSpeed * 0.12,
          vy: p.vy + p.w * ox + wny * sep * sign + wdy * swipeSpeed * 0.12 - rand(180, 330),
          w: p.w + spin,
          dynamic: true,
          fade: 1,
          pop: 1,
          homeY: 0,
          dropDist: 0,
          tilt: 0,
        }),
      );
    });

    // Sparks along the cut.
    const wc = { x: p.x + c * ((a.x + dx * ((tA + tB) / 2))) - s * (a.y + dy * ((tA + tB) / 2)), y: p.y + s * (a.x + dx * ((tA + tB) / 2)) + c * (a.y + dy * ((tA + tB) / 2)) };
    sparkBurst(wc.x, wc.y, wnx, wny, swipeSpeed);
    splatBurst(wc.x, wc.y, wnx, wny, swipeSpeed);

    callbacks.onSlice?.(swipeSpeed);
    p.letter.cutAt = performance.now();
    p.letter.respawned = false;
    p.letter.spawnAt = 0;
    removePiece(p);
    return spawned.length > 0 || true;
  };

  const sliceSegment = (ax: number, ay: number, bx: number, by: number, speed: number) => {
    for (const p of [...pieces]) {
      if (p.fade < 0.6) continue; // fading-in letters aren't solid yet
      trySlice(p, ax, ay, bx, by, speed);
    }
  };

  // ---------- pointer ----------
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  let have = false;

  const onPointer = (e: PointerEvent) => {
    const r = section.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) {
      have = false;
      return;
    }
    const now = performance.now();
    if (have) {
      const dt = Math.max(1, now - lastT);
      const dist = Math.hypot(x - lastX, y - lastY);
      const speed = dist / dt; // px/ms
      const forced = e.pointerType !== "mouse" || (e.buttons & 1) === 1;
      if (dist > 2 && dist < MAX_SEGMENT && (forced || speed > MIN_SPEED)) {
        if (!trail.length || now - trail[trail.length - 1].t > 260) callbacks.onSwipe?.(speed * 1000);
        trail.push({ x, y, t: now });
        if (trail.length > MAX_TRAIL) trail.shift();
        sliceSegment(lastX, lastY, x, y, speed * 1000);
        kick();
      }
    }
    lastX = x;
    lastY = y;
    lastT = now;
    have = true;
  };
  const onLeave = () => {
    have = false;
  };

  // ---------- loop ----------
  const frame = (t: number) => {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(0.05, (t - prevT) / 1000) || 1 / 60;
    prevT = t;
    const now = performance.now();
    const g = Math.min(3400, Math.max(1500, 2600 * (H / 900)));
    let active = false;

    for (const p of [...pieces]) {
      if (p.dynamic) {
        p.vy += g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.w * dt;
        syncMesh(p);
        if (p.y - p.radius > H + 120 || p.x < -p.radius - 600 || p.x > W + p.radius + 600) removePiece(p);
        else active = true;
      } else if (p.pop < 1) {
        // Drop in from the top: a smooth glide with one soft overshoot, while the letter
        // swings like a pendulum (damped sine) until it hangs straight.
        p.pop = Math.min(1, p.pop + dt / DROP_S);
        const e = easeOutSwing(p.pop);
        const ts = p.pop * DROP_S;
        p.y = p.homeY - (1 - e) * p.dropDist;
        p.rot = p.pop >= 1 ? 0 : p.tilt * Math.exp(-7 * ts) * Math.cos(2 * Math.PI * 1.7 * ts);
        syncMesh(p);
        active = true;
      }
    }

    // As soon as every fragment of a cut letter has left the view, drop a new one in
    // from the top in its place.
    for (const l of letters) {
      if (l.cutAt && !l.respawned) {
        active = true;
        if (l.pieces.size === 0 || now - l.cutAt > RESPAWN_FALLBACK_MS) {
          if (!l.spawnAt) l.spawnAt = now + POP_DELAY_MS;
          if (now >= l.spawnAt) {
            l.respawned = true;
            l.cutAt = 0;
            l.spawnAt = 0;
            if (![...l.pieces].some((q) => !q.dynamic)) spawnLetterPiece(l, true);
          }
        }
      }
    }

    // Trail.
    while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();
    updateRibbon(glow, now);
    updateRibbon(core, now);
    if (trail.length) active = true;

    // Sparks.
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (s.life > 0) {
        s.life -= dt;
        s.vy += g * 0.5 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        active = true;
      }
      const a = s.life > 0 ? s.life / s.max : 0;
      sparkPos[i * 3] = s.x;
      sparkPos[i * 3 + 1] = s.y;
      sparkPos[i * 3 + 2] = 2;
      sparkAlpha[i] = a;
      sparkSize[i] = s.size * (0.4 + 0.6 * a);
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.aAlpha.needsUpdate = true;
    sparkGeo.attributes.aSize.needsUpdate = true;

    if (drawSplats(now)) active = true;

    renderer.render(scene, camera);
    if (active && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf && !disposed) {
      prevT = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  // ---------- layout ----------
  const clearLetters = () => {
    for (const p of [...pieces]) removePiece(p);
    letters.forEach((l) => l.tex.dispose());
    letters = [];
  };

  const layout = async () => {
    if (disposed) return;
    const cs = getComputedStyle(textEl);
    const text = (textEl.textContent ?? "").trim();
    const fontSize = parseFloat(cs.fontSize);
    const font = `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
    try {
      await document.fonts.load(font, text);
    } catch {
      /* use whatever is loaded */
    }
    if (disposed) return;

    const sr = section.getBoundingClientRect();
    W = Math.max(1, sr.width);
    H = Math.max(1, sr.height);
    renderer.setSize(W, H, false);
    camera.left = 0;
    camera.right = W;
    camera.top = 0;
    camera.bottom = H;
    camera.updateProjectionMatrix();
    sparkMat.uniforms.uDpr.value = renderer.getPixelRatio();

    clearLetters();
    let inkBottom = 0;
    const node = textEl.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    const dpr = renderer.getPixelRatio();
    const padX = fontSize * 0.08;
    const padY = fontSize * 0.06;
    const range = document.createRange();

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch.trim() === "") continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rr = range.getBoundingClientRect();
      const x = rr.left - sr.left - padX;
      const y = rr.top - sr.top - padY;
      const w = rr.width + 2 * padX;
      const h = rr.height + 2 * padY;

      const cv = document.createElement("canvas");
      cv.width = Math.ceil(w * dpr);
      cv.height = Math.ceil(h * dpr);
      const ctx = cv.getContext("2d");
      if (!ctx) continue;
      ctx.scale(cv.width / w, cv.height / h);
      ctx.font = font;
      ctx.fillStyle = cs.color;
      ctx.textBaseline = "alphabetic";
      const ascent = ctx.measureText(ch).fontBoundingBoxAscent ?? rr.height * 0.9;
      ctx.fillText(ch, padX, padY + ascent);

      const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
      const ink = new Uint8Array(cv.width * cv.height);
      for (let k = 0; k < ink.length; k++) ink[k] = data[k * 4 + 3];

      const tex = new CanvasTexture(cv);
      tex.colorSpace = SRGBColorSpace;
      tex.minFilter = LinearFilter;
      tex.generateMipmaps = false;
      const letter: Letter = { x, y, w, h, tex, ink, iw: cv.width, ih: cv.height, cutAt: 0, respawned: true, spawnAt: 0, pieces: new Set() };
      letters.push(letter);
      spawnLetterPiece(letter, false);

      // Lowest ink row of this letter (for placing the hint under the wordmark).
      for (let row = cv.height - 1; row >= 0; row--) {
        let hit = false;
        for (let col = 0; col < cv.width; col += 2) {
          if (ink[row * cv.width + col] > 110) {
            hit = true;
            break;
          }
        }
        if (hit) {
          inkBottom = Math.max(inkBottom, y + ((row + 1) / cv.height) * h);
          break;
        }
      }
    }
    callbacks.onLayout?.({ inkBottom });

    // Touch overlay over the wordmark.
    const tr = textEl.getBoundingClientRect();
    overlay.style.left = `${tr.left - sr.left}px`;
    overlay.style.top = `${Math.max(0, tr.top - sr.top)}px`;
    overlay.style.width = `${tr.width}px`;
    overlay.style.height = `${tr.height}px`;

    textEl.style.opacity = "0"; // the canvas draws the letters now
    renderer.render(scene, camera);
  };

  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("pointercancel", onLeave);
  window.addEventListener("pointerup", onLeave);
  const onVis = () => {
    if (!document.hidden) kick();
  };
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    textEl.style.opacity = "";
  });

  await layout();
  if (disposed) return null;

  return {
    layout,
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointercancel", onLeave);
      window.removeEventListener("pointerup", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      clearLetters();
      [glow, core].forEach((r) => {
        r.geo.dispose();
        r.mat.dispose();
      });
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      splatCv.remove();
      overlay.remove();
      textEl.style.opacity = "";
    },
  };
}
