// fxgpu.js — what the AAA look's effects are drawn with (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md): three
// batches in the scene itself, before the bloom and the tone curve, so an effect has a shoulder (its colour deepens where
// the old light plane, added over the finished picture, clipped to white) and can darken as well as light.
//
//   cards    fire that cools to smoke, dust, frost's mist, sparks, splinters, flames, a ward's shell, a shaft of light:
//            one instanced quad, one program, a `kind` each;
//   marks    what lies on the floor: scorch, rime, cracks, gouges, a ring running out, holy ground, a sigil;
//   ribbons  a blade's sweep and a bolt's tail, rebuilt each frame from where they've been.
//
// All three blend premultiplied (ONE, ONE_MINUS_SRC_ALPHA): alpha 0 is light alone, alpha 1 a solid thing, and fire and
// its smoke share a draw. A card is written once as it's born and moved by its shader from its age, so a burst costs
// nothing after its first frame; what must follow someone (a shell, a flame on a body) is held: written again each frame.
// Shapes are cut from one small noise (fxnoise.js) and eaten away as they go: nothing is dithered, nothing is a flipbook.
// The clock is the frame's own (setClock), so a hit-stop, ?dev&slow and a capture on the manual clock hold them too.
// Each batch is one draw while anything in it lives, and none else.
import * as THREE from 'three';
import { noisePixels } from './fxnoise.js';

export const KIND = { fire: 0, dust: 1, spark: 2, shard: 3, flame: 4, shell: 5, shaft: 6, glow: 7, streak: 8, claw: 9 };
export const MARK = { scorch: 0, frost: 1, crack: 2, gouge: 3, ring: 4, glyph: 5, sigil: 6, swirl: 7, pool: 8, goo: 9 };

const U = { uT: { value: 0 }, uN: { value: /** @type {any} */ (null) }, uE: { value: 1 }, uAmb: { value: new THREE.Vector3(1, 1, 1) }, uR: { value: new THREE.Vector3(1, 0, 0) }, uU: { value: new THREE.Vector3(0, 1, 0) }, uF: { value: new THREE.Vector3(0, 0, 1) } };
export const fxUniforms = U;

// a colour from a heat: the one colour given, deepened toward its own ember as it cools, paled as it's hottest, so every
// element (fire, frost, arcane, holy) shares the curve and none of them ends in white
const RAMP = 'vec3 ramp(vec3 c, float h) { return pow(max(c, vec3(1e-3)), vec3(mix(2.7, 0.5, clamp(h, 0.0, 1.0)))); }';

const CARD_VS = `
attribute vec4 aPos, aVel, aForm, aPhys, aLook, aCol;
uniform float uT; uniform vec3 uR, uU, uF;
varying vec2 vP; varying vec4 vK, vS; varying vec3 vC;
void main() {
  float t = uT - aPos.w, u = t / max(aVel.w, 1e-3), kind = floor(aLook.x + 1e-3), bias = fract(aLook.x + 1e-3) * 4.0;
  if (u < 0.0 || u >= 1.0 || aVel.w <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float dr = max(aPhys.y, 1e-3), k = exp(-dr * t), gy = aCol.w;
  vec3 p = aPos.xyz + aVel.xyz * (1.0 - k) / dr; p.y -= 0.5 * aPhys.x * t * t;
  float size = mix(aForm.x, aForm.y, 1.0 - (1.0 - u) * (1.0 - u));
  bool hard = kind == 2.0 || kind == 3.0;
  if (hard) { float b = gy - p.y; if (b > 0.0) p.y = gy + 0.3 * b * exp(-3.0 * b); } else if (kind < 1.5) p.y = max(p.y, gy + size * 0.35);
  vec2 c = position.xy, d;
  if (kind == 2.0) {
    // a spark: a streak along its own way on the screen, as long as it's fast; at rest on the floor, a fleck
    vec3 w = aVel.xyz * k; w.y -= aPhys.x * t; if (aPos.y + aVel.y * (1.0 - k) / dr - 0.5 * aPhys.x * t * t < gy) w *= 0.25;
    vec2 s = vec2(dot(w, uR), dot(w, uU)); float l = length(s); s = l > 1e-3 ? s / l : vec2(0.0, 1.0);
    float L = clamp(l * aPhys.z, size, size * 16.0); d = s * c.y * L + vec2(-s.y, s.x) * c.x * size; vS.z = L / size;
  } else {
    float a = aForm.z + aForm.w * t, sa = sin(a), ca = cos(a), x = c.x * size, y = c.y * size * aPhys.z;
    if (kind == 3.0) x *= 0.25 + 0.75 * abs(cos(a * 1.7 + aPhys.w));   // (a splinter turning over)
    d = vec2(x * ca - y * sa, x * sa + y * ca); vS.z = aPhys.z;
  }
  vP = c; vK = vec4(kind, u, aLook.y, aLook.z); vC = aCol.rgb;
  vS.x = aPhys.w; vS.y = p.y + d.y * uU.y - gy; vS.w = size;
  vec3 q = p + uR * d.x + uU * d.y + uF * bias;
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
}`;
const CARD_FS = `
uniform sampler2D uN; uniform float uT, uE; uniform vec3 uAmb;
varying vec2 vP; varying vec4 vK, vS; varying vec3 vC;
${RAMP}
const vec3 KEY = vec3(-0.55, 0.62, 0.56);
void main() {
  float kind = floor(vK.x + 0.5), u = vK.y, heat = vK.z, dens = vK.w, sd = vS.x; vec2 p = vP; vec4 o = vec4(0.0);
  if (kind < 1.5) {                                            // fire (0) and what it leaves; dust, mist, smoke (1)
    float r = dot(p, p); if (r > 1.0) discard;
    vec2 q = p * (0.10 + 0.09 * vS.w) + vec2(sd * 0.37, sd * 0.71);
    float n = texture2D(uN, q + vec2(0.0, -u * 0.13)).r;
    float m = texture2D(uN, q * 1.9 + vec2(0.31, -u * 0.27)).g;
    float f = n * 0.6 + m * 0.4, body = 1.0 - r + (f - 0.5) * 1.5;
    float cut = kind < 0.5 ? mix(0.1, 1.2, smoothstep(0.25, 1.0, u)) : mix(0.2, 1.25, smoothstep(0.1, 1.0, u));
    float a = smoothstep(cut, cut + 0.34, body) * smoothstep(1.0, 0.72, r) * smoothstep(0.0, 0.3, vS.y);
    vec3 N = normalize(vec3(p + (vec2(n, m) - 0.5) * 1.5, 0.7));
    float l = clamp(0.42 + 0.58 * dot(N, KEY), 0.0, 1.0);
    if (kind < 0.5) {
      float h = clamp(heat * (0.9 - u * 2.15) + (f - 0.5) * 2.3 + (0.4 - r) * 0.6, 0.0, 1.0), em = smoothstep(0.02, 0.36, h), d = dens * smoothstep(0.02, 0.26, u);
      vec3 smoke = mix(vec3(0.07, 0.06, 0.058), vec3(0.34, 0.29, 0.26), l) * uAmb + ramp(vC, 0.12) * 0.10 * max(0.0, 1.0 - u * 1.7) * uE;
      o.rgb = (ramp(vC, 0.9 * h) * mix(0.3, 1.95, h * h) * em * uE + smoke * d * (1.0 - em)) * a;
      o.a = a * max(em * 0.86, d);
    } else {
      float d = dens * smoothstep(0.0, 0.07, u);
      o = vec4((vC * mix(0.44, 1.22, l) * uAmb + vC * heat * uE) * a * d, a * d);
    }
  } else if (kind < 2.5) {                                     // a spark
    float e = (1.0 - abs(p.y)) * 1.6, w = clamp(e, 0.0, 1.0) * smoothstep(1.0, 0.1, abs(p.x) / max(0.15, min(1.0, 0.45 + 0.55 * (p.y + 1.0) * 0.5)));
    float h = clamp(heat * (1.0 - u) + 0.35 * p.y * (1.0 - u), 0.0, 1.0);
    o.rgb = ramp(vC, h) * (0.35 + 2.2 * h) * w * uE * smoothstep(1.0, 0.8, u); o.a = w * 0.35 * smoothstep(1.0, 0.8, u);
  } else if (kind < 3.5) {                                     // a splinter: a triangle of two faces
    float e = min(p.y + 0.85, 0.85 - abs(p.x) * 1.25 - p.y * 0.5), face = step(p.x * 0.8 + p.y * 0.25, 0.0);
    if (vS.z > 2.5) { float v = p.y * 0.5 + 0.5, x = p.x + 0.9 * v * v - 0.35 + 0.12 * sin(v * 9.0); e = (1.0 - v) * 0.62 * (0.8 + 0.2 * sin(v * 23.0)) - abs(x); face = step(x, 0.0); }   // (a long one: a thorned root, hooked over at its tip)
    float a = smoothstep(0.0, 0.18, e) * smoothstep(1.0, 0.75, u);
    o = vec4((vC * mix(0.4, 1.35, face) * uAmb + ramp(vC, 0.75) * heat * (0.3 + 0.7 * face) * uE) * a, a);
  } else if (kind < 4.5) {                                     // a flame standing on something
    float v = p.y * 0.5 + 0.5, s = uT * 0.9 + sd;
    float n = texture2D(uN, vec2(p.x * 0.16 + sd * 0.61, v * 0.26 - s * 0.62)).r, m = texture2D(uN, vec2(p.x * 0.3 + sd * 0.23, v * 0.5 - s * 1.05)).g;
    float body;
    if (vS.z > 1.3) { float x = p.x + (n - 0.5) * 1.7 * v, w = (0.5 + 0.45 * smoothstep(0.0, 0.3, v)) * sqrt(max(0.0, 1.0 - v)); body = 1.0 - abs(x) / max(0.05, w) - (m - 0.24) * (1.4 + 1.5 * v) * v; }
    else {                                                     // (a low wide one: a hedge of tongues, each its own height)
      float x = p.x + (n - 0.5) * 0.5 * v, top = texture2D(uN, vec2(x * 0.34 + sd, s * 0.16)).r * 0.75 + texture2D(uN, vec2(x * 0.62 - sd, 0.4 - s * 0.3)).g * 0.6;
      body = (top * (1.05 - x * x * 0.95) - v * (0.8 + 0.5 * m)) * 1.9;
    }
    float a = smoothstep(0.0, 0.42, body) * smoothstep(0.0, 0.12 + 0.34 * m, v + (n - 0.5) * 0.12) * smoothstep(1.0, 0.7, v) * smoothstep(1.0, 0.9, abs(p.x));
    float h = clamp(body * 0.85 + 0.2 - v * 0.6 + (m - 0.5) * 0.5, 0.0, 1.0) * heat;
    o.rgb = ramp(vC, h * 0.85) * mix(0.4, 2.0, h) * a * uE * min(1.0, heat * 1.4); o.a = a * dens;
  } else if (kind < 5.5) {                                     // a ward's shell: heat its brightness, dens the ripple of a blow (0..1, 1 none), u how far it's drawn
    float r2 = dot(p, p); if (r2 > 1.0) discard; float z = sqrt(1.0 - r2), fres = pow(1.0 - z, 2.1);
    vec2 g = vec2(atan(p.x, z + 0.15), asin(clamp(p.y, -1.0, 1.0)));
    float veil = texture2D(uN, g * vec2(0.19, 0.17) + vec2(uT * 0.028, -uT * 0.05) + sd).a, soft = texture2D(uN, g * 0.12 - vec2(uT * 0.04, 0.0)).r;
    float line = smoothstep(0.55, 1.0, veil) * (0.25 + 0.75 * soft);
    float hit = dens < 1.0 ? exp(-9.0 * abs(length(p - vec2(cos(sd), sin(sd)) * 0.75) - dens * 1.7)) * (1.0 - dens) : 0.0;
    float edge = smoothstep(1.0, 0.94, r2), glint = pow(max(0.0, dot(normalize(vec3(p, z)), normalize(vec3(-0.5, 0.62, 0.6)))), 24.0);
    float I = fres * 1.25 + line * 0.4 * (0.25 + fres) + hit * 1.6 + glint * 0.8;
    o.rgb = ramp(vC, 0.22 + 0.42 * min(1.0, I)) * I * heat * edge * uE; o.a = edge * (0.03 + 0.16 * fres + 0.2 * hit) * min(1.0, heat);
  } else if (kind < 6.5) {                                     // a shaft of light, soft-sided, its foot on the floor
    float v = p.y * 0.5 + 0.5, s = texture2D(uN, vec2(p.x * 0.23 + sd, v * 0.05 + uT * 0.11)).r, s2 = texture2D(uN, vec2(p.x * 0.5 + sd * 1.7, v * 0.08 + uT * 0.19)).g;
    float ray = smoothstep(0.42, 0.78, texture2D(uN, vec2(p.x * 0.9 + sd * 2.3 + uT * 0.021, 0.31 + v * 0.03 + uT * 0.05)).g), w = exp(-p.x * p.x * (3.2 + 2.0 * v)) * (1.0 - p.x * p.x);
    float I = w * (0.22 + 0.75 * s * s2 * 2.0 + 0.62 * ray) * smoothstep(1.0, 0.2, v) * smoothstep(0.0, 0.1, v);
    o.rgb = ramp(vC, 0.52 + 0.34 * min(1.0, I * heat)) * I * heat * uE * 0.92; o.a = I * dens;
  } else if (kind < 7.5) {                                     // a soft glow, gone with its age
    float r = dot(p, p); if (r > 1.0) discard; float I = pow(1.0 - r, 3.0) * (1.0 - u) * heat;
    o.rgb = ramp(vC, 0.3 + 0.7 * I) * I * uE; o.a = I * dens;
  } else {                                                     // a cut's flash (8), one long tapered stroke; a claw's (9), three
    float y = p.y, x = p.x * 1.0, wipe = smoothstep(-0.2, 0.2, u * 5.5 + 0.3 - (y * 0.5 + 0.5)), I = 0.0;
    float taper = max(1e-3, 1.0 - y * y);
    if (kind < 8.5) I = smoothstep(taper * 0.75, 0.0, abs(x + 0.35 * y * y - 0.17));
    else for (int i = -1; i <= 1; i++) I = max(I, smoothstep(taper * 0.22, 0.0, abs(x + 0.28 * y * y - 0.14 - float(i) * 0.5)) * (i == 0 ? 1.0 : 0.75));
    I *= wipe * smoothstep(1.0, 0.45, u) * taper;
    o.rgb = ramp(vC, I) * I * (0.7 + 1.6 * I) * heat * uE; o.a = I * dens;
  }
  if (!(o.a + dot(o.rgb, vec3(1.0)) >= 0.003)) discard;
  gl_FragColor = clamp(o, 0.0, 60.0);
}`;

const MARK_VS = `
attribute vec4 aPos, aForm, aLook, aLife;
uniform float uT;
varying vec2 vP; varying vec4 vK, vL; varying vec3 vC; varying float vT;
void main() {
  float t = uT - aPos.w; if (t < 0.0 || t >= aLife.x + aLife.y) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec2 c = position.xy; float s = sin(aForm.z), k = cos(aForm.z), x = c.x * aForm.x, y = c.y * aForm.y;
  vP = c; vK = vec4(aForm.w, aLife.z, aLife.w, aForm.x); vC = aLook.rgb; vL = vec4(aLook.w, 1.0 - smoothstep(aLife.x, aLife.x + aLife.y, t), aLife.x, 0.0); vT = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.x + x * k - y * s, aPos.y, aPos.z + x * s + y * k, 1.0);
}`;
const MARK_FS = `
uniform sampler2D uN; uniform float uT, uE; uniform vec3 uAmb;
varying vec2 vP; varying vec4 vK, vL; varying vec3 vC; varying float vT;
${RAMP}
const float TAU = 6.2831853;
// cracks run out from a blow: about n of them, each its own way, bend and length, thinning to nothing (x: the crack, y: its
// lit lip on one side). (The cells' own lines, laid whole, read as a wire net on the floor.)
vec2 rays(float a, float r, float n, float sd, float len, float w) {
  float bend = texture2D(uN, vec2(r * 0.45 + sd * 0.3, 0.5 + sd)).r - 0.5, jag = texture2D(uN, vec2(r * 1.1, a / TAU * 2.0 + sd)).g - 0.5;
  float q = a / TAU * n + sd * 5.0 + bend * 1.1, id = mod(floor(q), n), h = fract(sin(id * 12.99 + sd * 7.23) * 437.58), k = fract(h * 61.7);
  float x = (fract(q) - 0.5 - (h - 0.5) * 0.55) + jag * 0.5 * smoothstep(0.0, 0.3, r), d = abs(x) / n * TAU * r, l = len * (0.6 + 0.4 * k), W = w * sqrt(max(0.0, 1.0 - r / l)) + 0.005, f = fwidth(r) * 1.1;
  float on = step(r, l) * smoothstep(0.02, 0.09, r); return vec2(smoothstep(W + f, W * 0.3, d), smoothstep(W * 2.6 + f, W, d) * step(0.0, x)) * on;
}
float band(float r, float at, float w) { float f = fwidth(r) * 1.2; return smoothstep(w + f, w * 0.35, abs(r - at)); }
void main() {
  float kind = floor(vK.x + 0.5), sd = vK.y, prog = vK.z, amp = vL.x, fade = vL.y, t = vT; vec2 p = vP; float r = length(p);
  if (r > 1.0 && kind != 3.0) discard;
  float a = atan(p.y, p.x), sz = vK.w; vec4 o = vec4(0.0); vec2 q = p * sz * 0.17 + sd * vec2(0.37, 0.61);
  if (kind < 0.5) {                                            // a scorch: soot thrown outward in rays, its cracks cooling
    vec4 n = texture2D(uN, q); float ray = texture2D(uN, vec2(a / TAU * 3.0 + sd, r * 0.16)).g;
    float e = r + (n.r - 0.5) * 0.55 + (ray - 0.5) * 0.5, shape = smoothstep(1.0, 0.5, e) * smoothstep(1.0, 0.86, r), ash = smoothstep(0.45, 0.8, e) * smoothstep(1.12, 0.86, e) * n.g, cool = exp(-t / 0.7);
    float line = smoothstep(0.62, 0.95, texture2D(uN, q * 1.35 + 0.2).a) * smoothstep(0.85, 0.1, e);
    float g = line * cool + shape * exp(-t / 0.16) * 0.5;
    o = vec4(ramp(vC, 0.25 + 0.55 * cool) * g * 1.5 * uE * amp + vec3(0.40, 0.37, 0.35) * uAmb * ash * 0.5 * fade * amp, clamp(shape * (0.44 + 0.34 * n.g) + ash * 0.15, 0.0, 0.8) * fade * min(1.0, amp));
  } else if (kind < 1.5) {                                     // rime: needles run out from the middle, and draw back as it goes
    float grow = min(1.0, prog), back = mix(0.25, 1.0, fade);
    float nd = texture2D(uN, vec2(a / TAU * 5.0 + sd, r * 0.22 + sd)).g, nf = texture2D(uN, vec2(a / TAU * 11.0 + sd * 2.0, r * 0.3)).g; vec4 n = texture2D(uN, q * 1.5);
    float e = r / max(0.05, grow * back) + (nd - 0.5) * 0.62 + (nf - 0.5) * 0.3;
    float cover = smoothstep(1.0, 0.66, e), rim = cover * smoothstep(0.45, 0.95, e), vein = smoothstep(0.6, 1.0, n.a) * cover;
    float al = clamp(cover * (0.2 + 0.36 * n.r) + rim * 0.4 + vein * 0.22, 0.0, 0.86) * fade * amp;
    vec3 ice = mix(vC * vec3(0.5, 0.68, 0.86), mix(vC, vec3(1.0), 0.45), clamp(rim * 0.8 + vein * 0.6 + n.g * 0.3, 0.0, 1.0));
    float hot = exp(-t / 0.3);
    o = vec4(ice * uAmb * 0.95 * al + ramp(vC, 0.45) * (rim * 0.65 + vein * 0.4) * (0.16 + 0.9 * hot) * fade * amp * uE, al);
  } else if (kind < 2.5) {                                     // the floor broken: dark lines from the blow, each with a lit lip
    float open = min(1.0, prog); vec4 n = texture2D(uN, q * 0.8); vec2 L = max(rays(a, r, 7.0, sd, open, 0.034), rays(a, r, 11.0, sd + 3.1, 0.62 * open, 0.02) * smoothstep(0.12, 0.24, r)); float e = r + (n.r - 0.5) * 0.6;
    float nr = smoothstep(0.42 * open, 0.05, e), far = smoothstep(open, open * 0.4, e), net = smoothstep(0.66, 0.9, texture2D(uN, q * 1.7 + 0.37).a) * smoothstep(0.55 * open, 0.2, e);
    float ln = max(L.x, net), lip = L.y * (1.0 - ln), slab = (n.b - 0.42) * far * 0.6;   // (each piece tipped its own way: a little darker, a little lighter)
    float d = clamp(ln * 0.62 + nr * 0.3 + max(0.0, slab), 0.0, 0.74) * fade * amp, glow = exp(-t / 0.34) * (ln * 1.25 * smoothstep(open * 1.05, 0.1, r) + nr * 0.3 + L.y * 0.25);
    o = vec4(vec3(0.62, 0.57, 0.5) * uAmb * (lip * 0.34 * (0.3 + n.r) + max(0.0, -slab) * 0.3) * fade * amp + ramp(vC, 0.45) * glow * uE, max(d, lip * 0.3 * fade * amp));
  } else if (kind < 3.5) {                                     // a gouge: one stroke cut in the floor, its lip lit
    float n = texture2D(uN, vec2(p.x * 0.35 + sd, p.y * 0.1)).g, m = texture2D(uN, vec2(p.x * 0.9 - sd, 0.3)).r, y = p.y + 0.8 * p.x * p.x - 0.35 + (n - 0.5) * 0.4, w = max(1e-3, 0.4 * (1.0 - p.x * p.x) * smoothstep(0.2, 0.62, m + 0.25 * (1.0 - abs(p.x))));
    float ln = smoothstep(w, w * 0.2, abs(y)) * step(abs(p.x), 1.0), lip = smoothstep(w * 1.9, w, abs(y + w * 0.4)) * (1.0 - ln) * step(y, 0.0);
    o = vec4(vec3(0.55, 0.5, 0.45) * uAmb * lip * 0.4 * fade + ramp(vC, 0.35) * ln * exp(-t / 0.18) * uE, max(ln * 0.62, lip * 0.25) * fade * amp);
  } else if (kind < 4.5) {                                     // a ring running out: prog how far; amp > 0 light, < 0 dust
    float n = texture2D(uN, vec2(a / TAU * 4.0 + sd, r * 0.4 - t * 0.5)).r, at = prog * 0.94, w = 0.15 * (1.0 - prog * 0.6);
    float x = (r - at) / w, I = smoothstep(1.0, 0.0, x) * smoothstep(-2.6, 0.0, x) * (0.5 + 0.9 * n) * smoothstep(1.0, 0.94, r) * step(0.02, prog);
    if (amp > 0.0) o = vec4(ramp(vC, 0.3 + 0.45 * I) * I * amp * uE, I * 0.35 * min(1.0, amp)); else o = vec4(vC * uAmb, 1.0) * min(0.75, I * 0.75) * -amp;
  } else if (kind < 5.5) {                                     // holy ground: two lines and what turns between them, a light running round
    float f = a + t * 0.12, run = 0.55 + 0.45 * pow(max(0.0, 0.5 + 0.5 * cos(a - t * 0.9)), 6.0);
    float l = band(r, 0.95, 0.016) + band(r, 0.72, 0.009) * 0.8, tick = smoothstep(0.035, 0.012, abs(fract(f / TAU * 24.0) - 0.5) * r / 3.8) * step(0.86, r) * step(r, 0.925);
    float ang = abs(fract(f / TAU * 8.0) - 0.5) * 2.0, leaf = r / 0.68, pet = band(ang, 1.0 - pow(leaf, 1.6), 0.055) * step(0.2, leaf) * step(leaf, 1.0) * smoothstep(0.2, 0.4, leaf);
    float st = band(r, 0.2, 0.012), fl = smoothstep(1.0, 0.2, r) * (0.35 + 0.65 * texture2D(uN, q * 0.8 + t * 0.01).r);
    float drawn = smoothstep(0.0, 0.12, prog * 1.12 - fract(a / TAU + 0.25 + sd)), I = (l + tick * 0.6 + pet * 0.7 + st * 0.7) * run * drawn;
    o = vec4(ramp(vC, 0.35 + 0.35 * run) * (I * 0.95 + fl * 0.13) * amp * uE, clamp(I * 0.35 + fl * 0.10, 0.0, 0.6) * min(1.0, amp));
  } else if (kind < 6.5) {                                     // a mage's sigil: rings and two triangles, filling by angle to prog
    float f = a - t * 0.9, l = band(r, 0.94, 0.02) + band(r, 0.8, 0.01), tri = 9.0;
    for (int i = 0; i < 2; i++) { float b = f + float(i) * 3.14159; float k = cos(mod(b, TAU / 3.0) - TAU / 6.0) * r; tri = min(tri, abs(k - 0.395)); }
    float tl = smoothstep(0.024, 0.006, tri) * step(r, 0.8), c = band(r, 0.3, 0.014), on = smoothstep(0.0, 0.06, prog * 1.06 - fract(a / TAU + 0.25));
    float heat = smoothstep(0.5, 1.0, prog), I = (l + tl * 0.85 + c) * mix(0.22, 1.0, on), fl = smoothstep(1.0, 0.0, r) * prog * prog * (0.4 + 0.6 * texture2D(uN, q - t * 0.12).r);
    o = vec4(ramp(vC, 0.3 + 0.45 * heat * on) * (I * (0.7 + 0.8 * heat) + fl * 0.8) * amp * uE, clamp(smoothstep(1.0, 0.85, r) * 0.42 + I * 0.2, 0.0, 0.7) * min(1.0, amp));
  } else if (kind < 7.5) {                                     // a whirl drawing in: arms of dust and light over a floor gone dark
    float s = log(max(r, 0.03)) * 2.6 + a + t * 6.5, n = texture2D(uN, vec2(s / TAU + sd, r * 0.55 + t * 0.55)).r, m = texture2D(uN, vec2(s / TAU * 3.0, r * 0.9 + t * 0.9)).g;
    float arm = pow(max(0.0, 0.5 + 0.5 * cos(s * 3.0 + (n - 0.5) * 4.0)), 2.2) * smoothstep(1.0, 0.78, r) * (0.3 + m), core = smoothstep(0.3, 0.0, r);
    float I = arm * (0.3 + 0.7 * smoothstep(1.0, 0.25, r));
    o = vec4(ramp(vC, 0.2 + 0.6 * I) * (I * 0.95 + core * 0.55) * amp * uE, clamp(smoothstep(1.0, 0.15, r) * 0.6 + arm * 0.2, 0.0, 0.8) * min(1.0, amp));
  } else if (kind < 8.5) {                                     // a pool of light, and a thin edge to it (prog: the edge's strength)
    float I = (1.0 - r) * (1.0 - r) * 0.55 + band(r, 0.9, 0.05) * prog * (0.75 + 0.25 * sin(a * 3.0 + t * 2.0));
    o = vec4(ramp(vC, 0.3 + 0.3 * I) * I * amp * uE, I * 0.3 * min(1.0, amp));
  } else {                                                     // wet: a slick thrown down, a sheen on its edge
    vec4 n = texture2D(uN, q * 1.1); float ray = texture2D(uN, vec2(a / TAU * 4.0 + sd, r * 0.1)).g, e = r + (n.r - 0.5) * 0.5 + (ray - 0.5) * 0.55;
    float c = smoothstep(0.8, 0.68, e), lip = smoothstep(0.52, 0.72, e) * c;
    o = vec4(vC * uAmb * (0.35 + 0.8 * lip) * c * 0.8 * fade * amp + ramp(vC, 0.4) * lip * 0.22 * fade * amp * uE, c * 0.8 * fade * amp);
  }
  if (!(o.a + dot(abs(o.rgb), vec3(1.0)) >= 0.003)) discard;
  gl_FragColor = clamp(o, 0.0, 60.0);
}`;

const RIB_VS = `
attribute vec4 aR, aC; varying vec4 vR, vC; uniform vec3 uF;
void main() { vR = aR; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(position + uF * fract(aR.z) * 4.0, 1.0); }`;
// (x: its age 0 → 1 · y: 0 the grip's side, 1 the edge that cuts · z: 0 a blade, 1 a bolt's tail (y across it), its fraction × 4 how
//  far it's drawn toward the eye, over whoever it goes round · w: a seed)
const RIB_FS = `
uniform sampler2D uN; uniform float uE; varying vec4 vR, vC;
${RAMP}
void main() {
  float u = clamp(vR.x, 0.0, 1.0), v = clamp(vR.y, 0.0, 1.0); vec4 o;   // (an antialiased edge asks a hair past both ends: the root of less than nothing is no number, a line of black pixels)
  if (vR.z < 1.0) {                                            // light smeared along the blade's way, most at its edge; it narrows to the edge as it goes
    float inn = mix(0.04, 0.88, smoothstep(0.0, 0.95, u)), x = clamp((v - inn) / max(0.06, 0.965 - inn), 0.0, 1.0), k = 1.0 - u, w = 0.028 + 0.05 * k;
    float sm = texture2D(uN, vec2(v * 0.62 + vR.w, u * 0.16 + vR.w * 1.7)).g * 0.65 + texture2D(uN, vec2(v * 1.7 + vR.w, u * 0.3)).r * 0.5;
    float body = pow(x, 2.4) * (0.25 + 1.0 * sm) * k * k, e = (v - 0.945) / w, lip = exp(-e * e) * k * sqrt(k), out1 = smoothstep(1.0, 0.95, v) * smoothstep(0.0, 0.05, u);
    float I = (body * 0.8 + lip) * out1, h = clamp(lip * 0.85 * k + body * 0.35, 0.0, 1.0);
    o = vec4(ramp(vC.rgb, 0.12 + 0.66 * h) * I * (0.55 + 1.15 * h) * vC.a * uE, I * 0.16 * min(1.0, vC.a));
  } else {
    float x = abs(v - 0.5) * 2.0, n = texture2D(uN, vec2(u * 0.6 + vR.w, v * 0.35 + vR.w)).r, w = max(1e-3, (1.0 - u * 0.85) * smoothstep(-0.02, 0.1, u)), a = smoothstep(w, w * 0.1, x) * (1.0 - u) * smoothstep(u * 1.1 - 0.3, u * 1.1 + 0.1, n + 0.25);
    float h = clamp((1.0 - x) * (1.0 - u * 1.6), 0.0, 1.0);
    o = vec4(ramp(vC.rgb, 0.1 + 0.8 * h) * (0.35 + 1.5 * h) * a * vC.a * uE, a * 0.3 * min(1.0, vC.a));
  }
  if (!(o.a + dot(o.rgb, vec3(1.0)) >= 0.003)) discard;
  gl_FragColor = clamp(o, 0.0, 60.0);
}`;

const material = (vertexShader, fragmentShader, name) => {
  const m = new THREE.ShaderMaterial({ name, vertexShader, fragmentShader, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  return m;
};

/**
 * one instanced batch of `n` written once and `held` written each frame, w vec4s apiece. The held come first in the
 * buffer, so a shell stands under the sparks.
 * @param {string[]} names the attributes, a vec4 each @param {number} n @param {number} held @param {THREE.Material} mat @param {number} order @param {THREE.BufferGeometry} quad
 */
function batch(names, n, held, mat, order, quad) {
  const W = names.length * 4, data = new Float32Array((n + held) * W), buf = new THREE.InstancedInterleavedBuffer(data, W, 1); buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  names.forEach((nm, i) => geo.setAttribute(nm, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = n + held;
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.name = mat.name; mesh.castShadow = false; mesh.receiveShadow = false; mesh.visible = false;
  let at = 0, h = 0, h0 = 0, lo = Infinity, hi = -1, until = -1;
  // (what's written waits till it's uploaded: a frame stepped and not drawn, a capture's or a hidden page's, sends nothing)
  buf.onUpload(() => { lo = Infinity; hi = -1; });
  const dirty = (i) => { if (i < lo) lo = i; if (i > hi) hi = i; };
  return {
    mesh, data, W, n, held, buf,
    /** the next slot for one written once; it lives till `end` @param {number} end @returns {number} its place in data */
    born(end) { const i = held + at; at = (at + 1) % n; dirty(i); if (end > until) until = end; return i * W; },
    /** a slot for this frame alone, or -1 (all taken) */
    hold() { if (h >= held) return -1; dirty(h); return h++ * W; },
    /** the frame's writes sent, last frame's held not written again put out @param {number} T @param {number} dead the float that says a slot's life */
    flush(T, dead) {
      for (let i = h; i < h0; i++) { data[i * W + dead] = 0; dirty(i); }
      mesh.visible = h > 0 || until > T;
      if (hi >= 0) { buf.clearUpdateRanges(); buf.addUpdateRange(lo * W, (hi - lo + 1) * W); buf.needsUpdate = true; }
      h0 = h; h = 0;
    },
    clear() { data.fill(0); at = h = h0 = 0; until = -1; lo = 0; hi = n + held - 1; },
    get live() { return mesh.visible; },
  };
}

/** @param {{ low: boolean }} o */
export function createFxGpu({ low }) {
  if (!U.uN.value) {
    const t = new THREE.DataTexture(noisePixels(128), 128, 128, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uN.value = t;
  }
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const markMat = material(MARK_VS, MARK_FS, 'ember:fx-marks'); markMat.polygonOffset = true; markMat.polygonOffsetFactor = -2; markMat.polygonOffsetUnits = -2;
  const cards = batch(['aPos', 'aVel', 'aForm', 'aPhys', 'aLook', 'aCol'], low ? 144 : 288, low ? 36 : 56, material(CARD_VS, CARD_FS, 'ember:fx-cards'), 6, quad);
  const marks = batch(['aPos', 'aForm', 'aLook', 'aLife'], low ? 14 : 28, low ? 16 : 24, markMat, 1, quad);
  // the ribbons: R of them, S cross-sections each, two points a section
  const R = low ? 6 : 10, SEG = low ? 26 : 44, V = R * SEG * 2, pos = new Float32Array(V * 3), aR = new Float32Array(V * 4), aC = new Float32Array(V * 4), idx = [];
  const rg = new THREE.BufferGeometry(), dyn = (a, k) => { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); return b; };
  rg.setAttribute('position', dyn(pos, 3)); rg.setAttribute('aR', dyn(aR, 4)); rg.setAttribute('aC', dyn(aC, 4));
  const ix = new Uint16Array(R * (SEG - 1) * 6); rg.setIndex(new THREE.BufferAttribute(ix, 1).setUsage(THREE.DynamicDrawUsage)); void idx;
  const ribbon = new THREE.Mesh(rg, material(RIB_VS, RIB_FS, 'ember:fx-ribbons')); ribbon.frustumCulled = false; ribbon.renderOrder = 5; ribbon.name = 'ember:fx-ribbons'; ribbon.visible = false; ribbon.castShadow = false;
  let vn = 0, inx = 0;
  const kit = {
    low, cards, marks, ribbon, SEG,
    /** a card: o.hold: this frame's alone (age: how far through its life) @param {any} o */
    card(o) {
      const T = U.uT.value, life = o.life ?? 1, at = o.hold ? cards.hold() : cards.born(T + (o.delay || 0) + life); if (at < 0) return;
      const d = cards.data;
      d[at] = o.x; d[at + 1] = o.y; d[at + 2] = o.z; d[at + 3] = o.hold ? T - (o.age || 0) * life : T + (o.delay || 0);
      d[at + 4] = o.vx || 0; d[at + 5] = o.vy || 0; d[at + 6] = o.vz || 0; d[at + 7] = life;
      d[at + 8] = o.s0 ?? o.s; d[at + 9] = o.s1 ?? o.s0 ?? o.s; d[at + 10] = o.rot || 0; d[at + 11] = o.spin || 0;
      d[at + 12] = o.g || 0; d[at + 13] = o.drag || 0; d[at + 14] = o.as ?? 1; d[at + 15] = o.seed ?? 0;
      d[at + 16] = o.kind + Math.min(3.9, o.bias ?? 0.8) / 4; d[at + 17] = o.heat ?? 1; d[at + 18] = o.dens ?? 0.8; d[at + 19] = 0;
      const c = o.col; d[at + 20] = c[0]; d[at + 21] = c[1]; d[at + 22] = c[2]; d[at + 23] = o.gy;
    },
    /** a mark on the floor @param {any} o */
    mark(o) {
      const T = U.uT.value, hold = o.life ?? 1, out = o.fade ?? 0.5, at = o.hold ? marks.hold() : marks.born(T + hold + out); if (at < 0) return -1;
      const d = marks.data, c = o.col;
      d[at] = o.x; d[at + 1] = o.y; d[at + 2] = o.z; d[at + 3] = o.hold ? T - (o.age || 0) : T;
      d[at + 4] = o.r; d[at + 5] = o.r2 ?? o.r; d[at + 6] = o.rot || 0; d[at + 7] = o.kind;
      d[at + 8] = c[0]; d[at + 9] = c[1]; d[at + 10] = c[2]; d[at + 11] = o.amp ?? 1;
      d[at + 12] = o.hold ? 1e4 : hold; d[at + 13] = out; d[at + 14] = o.seed ?? 0; d[at + 15] = o.prog ?? 1;
      return at;
    },
    ribbonStart() { vn = 0; inx = 0; },
    /** a ribbon's next cross-section (a: the grip's side or one side, b: the other); first: it begins here */
    section(first, ax, ay, az, bx, by, bz, u, kind, seed, col, gain) {
      if (vn + 2 > V) return false;
      const v = vn; vn += 2;
      pos[v * 3] = ax; pos[v * 3 + 1] = ay; pos[v * 3 + 2] = az; pos[v * 3 + 3] = bx; pos[v * 3 + 4] = by; pos[v * 3 + 5] = bz;
      for (let k = 0; k < 2; k++) { const i = (v + k) * 4; aR[i] = u; aR[i + 1] = k; aR[i + 2] = kind; aR[i + 3] = seed; aC[i] = col[0]; aC[i + 1] = col[1]; aC[i + 2] = col[2]; aC[i + 3] = gain; }
      if (!first && inx + 6 <= ix.length) { ix[inx] = v - 2; ix[inx + 1] = v - 1; ix[inx + 2] = v; ix[inx + 3] = v; ix[inx + 4] = v - 1; ix[inx + 5] = v + 1; inx += 6; }
      return true;
    },
    ribbonEnd() {
      ribbon.visible = inx > 0; rg.setDrawRange(0, inx); if (!inx) return;
      for (const [a, k] of [[rg.attributes.position, 3], [rg.attributes.aR, 4], [rg.attributes.aC, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, vn * k); a.needsUpdate = true; }
      rg.index.clearUpdateRanges(); rg.index.addUpdateRange(0, inx); rg.index.needsUpdate = true;
    },
    flush() { cards.flush(U.uT.value, 7); marks.flush(U.uT.value, 12); },
    add(scene) { scene.add(marks.mesh); scene.add(ribbon); scene.add(cards.mesh); },
    /** drawn once whatever's in them, so their programs compile behind a level's warm-up and not in a fight */
    warm(on) { for (const m of [marks.mesh, ribbon, cards.mesh]) m.visible = on; },
    dispose() { for (const m of [marks.mesh, ribbon, cards.mesh]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } },
  };
  return kit;
}
