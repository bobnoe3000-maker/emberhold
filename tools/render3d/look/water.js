// water.js — water that lies in its bed (the AAA look's `water` part, a PROTOTYPE, docs/aaa-look-proposal.md): Luminati's
// surface shader (engine/world/Water.js WATER_FRAG) with its body, its light and its edge done again, its uniforms kept, so
// each region's own water (world.js valeAir, reachAir, harbourAir, the wet kits) still says its colours.
//   · no stars: Luminati's sun glints are crosses a few pixels wide at three times the sun, which the bloom and the soft
//     band turned into floating luminous dots, the look the owner banned. The sun now lies along the ripples' crests, in
//     patches the wind makes, held under the bloom's threshold;
//   · depth: a gradient from the bank to the deep in seven drawn steps, dithered between, the bed showing through at the
//     edge, for the four flat bands;
//   · contact: the far bank mirrored in a darker band under it, broken by the ripples; a thin broken foam at the line.
// Quality low takes one tap of the bank in place of three. It adds no pass and drops the stars' six hashes a pixel.

const FROM = '    // depth bands: shallow teal rim', TO = '    alpha = max(alpha, max(foam, min(1.0, glint)));';
const BODY = /* glsl */ `
    // the body: seven steps from the shallows to the deep, slow darker patches in it
    float patchN = lmNoise(pc * 0.42 + vec2(t * 0.03, -t * 0.021)) * 0.75 + lmNoise(pc * 1.3 - t * 0.05) * 0.25;
    float body = 1.0 - exp(-1.05 * depth / uDeepAt);
    body = clamp(body + (patchN - 0.5) * 0.34 * body, 0.0, 1.0);
    body = clamp(floor(body * 7.0 + (lmBayer4(px) - 0.5) * 0.42 + 0.5) / 7.0, 0.0, 1.0);
    vec3 albedo = body < 0.34 ? mix(uC0, uC1, body / 0.34) : body < 0.67 ? mix(uC1, uC2, (body - 0.34) / 0.33) : mix(uC2, uC3, (body - 0.67) / 0.33);

    // ripples: dashes along the flow, thick where the wind lies on the water and few between
    float rp = lmFlowRipple(pc, flow, t);
    float gust = smoothstep(0.4, 0.66, lmNoise(pc * 0.31 + vec2(t * 0.05, -t * 0.035) + 31.0));
    float hi = step(mix(0.82, 0.68, gust), rp);
    float hi2 = step(mix(0.95, 0.81, gust), rp);
    float lo = 1.0 - step(0.2, rp);
    albedo = mix(albedo, uC0, hi * (1.0 - hi2) * 0.42 * (0.4 + 0.6 * body));
    albedo = mix(albedo, uCrest, hi2 * 0.7);
    albedo *= 1.0 - lo * 0.12;
    col = albedo * irrUp;

    // the bank behind (up the screen: the world's -x-z), mirrored: dark, broken by the ripples
    vec2 wob = vec2(0.7, -0.7) * (rp - 0.5) * 0.4, upS = vec2(-0.7071);
    float bank = 0.0;
    if (uWatLow > 0.5) bank = 0.75 * step(texture2D(uShore, (pc + upS * 0.5 + wob - uShoreRect.xy) * uShoreRect.zw).r, 0.02);
    else for (int k = 0; k < 3; k++) bank = max(bank, (1.0 - 0.32 * float(k)) * step(texture2D(uShore, (pc + upS * (0.32 + 0.4 * float(k)) + wob * (0.6 + 0.5 * float(k)) - uShoreRect.xy) * uShoreRect.zw).r, 0.02));
    col = mix(col, uC3 * vec3(0.62, 0.72, 0.62) * irrUp, 0.74 * bank);

    // the sky on it, stronger on the crests, weaker in shade and none over the bank's image
    float fres = uReflect * (0.35 + 1.2 * pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0)) * mix(0.4, 1.0, shadow);
    col = mix(col, sky, clamp(fres + hi * 0.05 * mix(0.4, 1.0, shadow), 0.0, 0.6) * (1.0 - 0.7 * bank));

    // foam: a thin broken line where it meets the land, now and then one rolling in
    float fn = lmNoise(pc * 2.1 + vec2(t * 0.13, -t * 0.09));
    float brk = lmNoise(pc * 1.15 + vec2(-t * 0.04, t * 0.03) + 5.0);
    float contact = step(dist, (0.03 + 0.09 * fn) * uFoamAmount) * step(0.44, brk);
    float phase = dist * 2.3 + t * 0.22 + fn * 0.35;
    float lines = step(0.9, fract(phase)) * (1.0 - smoothstep(0.1, 0.62 * uFoamAmount, dist)) * step(0.52, brk);
    float foam = max(contact * 0.8, lines * 0.5);
    col = mix(col, uFoam * irrUp, foam);

    // the sun along the crests, under the bloom's threshold
    vec3 L = normalize(uSunDirection);
    vec3 N = normalize(vec3((rp - 0.5) * 0.35, 1.0, (fn - 0.5) * 0.35));
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 6.0);
    float glint = hi2 * smoothstep(0.02, 0.5, spec + 0.1) * uGlint * gust * shadow * step(0.02, L.y) * (1.0 - foam);
    col += glint * min(uSunColor, vec3(1.1)) * mix(0.2, 0.08, night);

    float edgeA = uShallowOpacity > 0.9 ? uShallowOpacity : uShallowOpacity * 0.5;
    alpha = mix(edgeA, uOpacity, smoothstep(0.0, 0.34, depth));
    alpha = max(alpha, foam);`;

/** Luminati's water shader with our body (Water.js: tagged in ground.tags.mjs) @param {string} frag @param {any} uniforms @param {{ value: number }} low */
export function waterFragment(frag, uniforms, low) {
  const a = frag.indexOf(FROM), b = frag.indexOf(TO);
  if (a < 0 || b < 0) throw new Error('look/water.js: Luminati\'s water shader has moved');
  uniforms.uWatLow = low;
  return frag.slice(0, a).replace('uniform float uNeutral;', 'uniform float uNeutral;\nuniform float uWatLow;') + BODY.trimStart() + frag.slice(b + TO.length);
}

/** a region's water where Luminati's own vivid blue still ran (world.js has the Vale's, the Reach's and the harbours'):
 *  the Fens' peat, the Greenwood's bottle green under the oaks, the Tidemark's cold slate. Shallow to deep, crest, foam */
const WATERS = {
  fens: ['#64746a', '#4a605c', '#354d50', '#233940', '#8c9c8e', '#b4bcaa'],
  greenwood: ['#5a867e', '#3f6e6e', '#2b5861', '#1d434f', '#84a89e', '#becebe'],
  tidemark: ['#62909a', '#457a88', '#306578', '#225064', '#90b2b8', '#ccdad8'],
};
/** @param {any} u the water's uniforms @param {string} region */
export function waterAir(u, region) {
  const c = WATERS[region]; if (!u || !c) return;
  ['uC0', 'uC1', 'uC2', 'uC3', 'uCrest', 'uFoam'].forEach((k, i) => u[k]?.value.set(c[i])); if (u.uSaturation) u.uSaturation.value = 0.92;
}
