/**
 * Hero v8 stripes: the asset itself (public/images/sections/c-stripes.png) is the
 * texture, so the resting frame is the asset. Motion is a small displacement of
 * the sample position and it is exactly zero when `uMotion` and the cursor are 0
 * (reduced motion draws that single frame).
 */

export const STRIPE_VERTEX = /* glsl */ `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

export const STRIPE_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D tMap;    // the stripes asset (row 0 = top of the image)
  uniform vec2  uImg;        // asset size in px
  uniform float uTime;       // seconds, advanced faster while scrolling
  uniform vec2  uMouse;      // 0..1, y up, eased on the CPU
  uniform float uMouseOn;    // 0..1 cursor presence (eased)
  uniform vec2  uResolution; // canvas size in device px
  uniform float uScroll;     // 0..1 scroll energy
  uniform float uMotion;     // 0 = exact asset, 1 = idle motion on
  uniform float uFit;        // 0 = contain, 1 = cover
  varying vec2 vUv;

  // Image fit, anchored right top (uv space, y up): halfway between contain and
  // cover (uFit 0 = contain, 1 = cover). The image extent is mixed linearly, which
  // is exactly what the CSS fallback does.
  vec2 containUv(vec2 uv) {
    float rc = uResolution.x / uResolution.y;
    float ri = uImg.x / uImg.y;
    vec2 sContain = rc > ri ? vec2(rc / ri, 1.0) : vec2(1.0, ri / rc);
    vec2 sCover = rc > ri ? vec2(1.0, ri / rc) : vec2(rc / ri, 1.0);
    vec2 s = 1.0 / mix(1.0 / sContain, 1.0 / sCover, uFit);
    vec2 anchor = vec2(1.0, 1.0);
    return (uv - anchor) * s + anchor;
  }

  // Reflect at the image edge instead of clamping, so displaced edges don't smear.
  vec2 mirrorUv(vec2 p) {
    return 1.0 - abs(1.0 - mod(p, 2.0));
  }

  void main() {
    float aspect = uResolution.x / uResolution.y;
    vec2 pos = vec2(vUv.x * aspect, vUv.y);        // aspect-correct, y up
    vec2 mouse = vec2(uMouse.x * aspect, uMouse.y);

    // Cursor: a soft, wide pull toward the pointer. Smooth gaussian, no ripples.
    vec2 toM = mouse - pos;
    float mg = exp(-dot(toM, toM) * 3.0) * uMouseOn;
    vec2 d = toM * 0.04 * mg;

    // Idle wave: always playing, seamless loop (one cycle ~ 12.6 s). The stripes
    // (running up-right at ~62 deg) drift sideways in a slow wave that travels
    // along their length. Low spatial frequency, so edges stay straight and soft.
    float ang = radians(62.0);
    vec2 along = vec2(cos(ang), sin(ang));
    vec2 across = vec2(-sin(ang), cos(ang));
    float wave = sin(dot(pos, along) * 4.0 - uTime * 0.5);
    d += across * wave * 0.0045 * uMotion * (1.0 + 0.6 * uScroll);

    vec2 duv = vUv + vec2(d.x / aspect, d.y);

    // Letterbox (outside the undisplaced image rect) stays white; the image's own
    // edges are white too, so there is no visible seam.
    vec2 q = containUv(vUv);
    float inside = step(0.0, min(q.x, q.y)) * step(max(q.x, q.y), 1.0);
    vec2 p = mirrorUv(containUv(duv));
    vec3 col = texture2D(tMap, vec2(p.x, 1.0 - p.y)).rgb;

    gl_FragColor = vec4(mix(vec3(1.0), col, inside), 1.0);
  }
`;
