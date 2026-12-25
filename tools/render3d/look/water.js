// water.js — water that lies in its bed (the AAA look's `water` part, a PROTOTYPE, docs/aaa-look-proposal.md): Luminati's
// surface shader (engine/world/Water.js WATER_FRAG) with its body, its light and its edge done again, its uniforms kept, so
// each region's own water (world.js valeAir, reachAir, harbourAir, the wet kits) still says its colours.
//   · no stars: Luminati's sun glints are crosses a few pixels wide at three times the sun, which the bloom and the soft
//     band turned into floating luminous dots, the look the owner banned. The sun now lies along the ripples' crests, in
//     patches the wind makes, held under the bloom's threshold;
//   · depth: the bed plain to see at the edge and gone a tile and a half out, the water light over it and darkening on
//     out for four units (Luminati measured two), in seven drawn steps, dithered between, for the four flat bands; broad
//     slow patches where the wind lies on it, a net of light on the shallow bed;
//   · contact: the far bank mirrored in a darker band under it, broken by the ripples; a thin broken foam at the line;
//   · lamps: each point light laid on it as a broken streak toward the camera, where the eye's line meets its reflection.
// Quality low takes one tap of the bank in place of three and leaves out the net of light. It adds no pass and drops the
// stars' six hashes a pixel.

/** how far from the shore the bake measures, units (Water.js maxDistance: its own is 2) */
export const REACH = 4;
const FROM = '    // depth bands: shallow teal rim', TO = '    alpha = max(alpha, max(foam, min(1.0, glint)));';
const BODY = /* glsl */ `
    // (where the sea runs on past the level's edge on a sheet of open water, its shallows and its foam give out before the
    // edge: the shore's texture ends there as if at a wall, and the two met in a ruled line)
    if (uWatSea > 0.5) {
      vec2 at = pc - uShoreRect.xy, far = 1.0 / uShoreRect.zw - at; float in1 = smoothstep(0.0, 4.5, min(min(at.x, at.y), min(far.x, far.y)));
      dist = mix(uMaxDist, dist, in1); depth = mix(uMaxDepth, depth, in1);
    }
    // (a low red sun turned every water one maroon sheet: its light taken nearly white till full night, and its body
    // cooler the redder the light, which the haze and the grade over it still redden)
    float warm = smoothstep(1.15, 2.2, uSunColor.r / max(uSunColor.b, 1e-3)) * (1.0 - smoothstep(0.55, 1.0, night));
    irrUp = lmNeutral(irrUp, 0.65 * (1.0 - smoothstep(0.55, 1.0, night)));
    // the body: seven steps from the shallows to the deep, broad slow patches over it
    float patchN = lmNoise(pc * 0.21 + vec2(t * 0.025, -t * 0.017)) * 0.6 + lmNoise(pc * 0.62 + vec2(-t * 0.03, t * 0.04) + 7.0) * 0.4;
    float body = min(1.0 - exp(-0.72 * dist), depth * 2.6);
    body = clamp(body + (patchN - 0.5) * 0.5 * body, 0.0, 1.0);
    body = clamp(floor(body * 7.0 + (lmBayer4(px) - 0.5) * 0.42 + 0.5) / 7.0, 0.0, 1.0);
    vec3 albedo = body < 0.34 ? mix(uC0, uC1, body / 0.34) : body < 0.67 ? mix(uC1, uC2, (body - 0.34) / 0.33) : mix(uC2, uC3, (body - 0.67) / 0.33);
    albedo *= mix(1.4, mix(0.7, 0.95, night), body) * mix(vec3(1.0), vec3(0.5, 1.04, 1.5), warm);

    // ripples: dashes along the flow, thick where the wind lies on the water and few between
    float rp = lmFlowRipple(pc, flow, t);
    float gust = smoothstep(0.36, 0.66, lmNoise(pc * 0.31 + vec2(t * 0.05, -t * 0.035) + 31.0));
    float hi = step(mix(0.74, 0.62, gust), rp);
    float hi2 = step(mix(0.95, 0.81, gust), rp);
    float lo = 1.0 - step(mix(0.24, 0.36, gust), rp);
    albedo *= 1.0 + 0.2 * hi * (1.0 - hi2) - 0.15 * lo;
    albedo = mix(albedo, uCrest, hi2 * 0.66);
    // the net of light on a shallow bed
    if (uWatLow < 0.5) {
      float net = 1.0 - abs(2.0 * lmNoise(pc * 1.9 + vec2(rp * 0.5, t * 0.12)) - 1.0);
      albedo += uC0 * step(0.86, net) * shadow * 0.34 * smoothstep(0.05, 0.2, dist) * (1.0 - smoothstep(0.35, 1.1, dist));
    }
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

    // the lamps' streaks: the lamp mirrored in the water, drawn out toward the eye and broken by the ripples
    float streak = 0.0;
    #if NUM_POINT_LIGHTS > 0
    {
      vec3 vp = (viewMatrix * vec4(vWorldPos, 1.0)).xyz, nv = normalize((viewMatrix * vec4(normalize(vec3(V.x * (rp - 0.5) * 0.9, 1.0, V.z * (rp - 0.5) * 0.9)), 0.0)).xyz), rv = reflect(normalize(vp), nv), sum = vec3(0.0);
      IncidentLight il;
      for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
        getPointLightInfo(pointLights[i], vp, il);
        sum += il.color * pow(max(dot(rv, il.direction), 0.0), 48.0);
      }
      sum *= (0.45 + 0.55 * step(0.4, rp)) * (1.0 - foam) * 0.16;
      sum = min(sum, vec3(0.95)); streak = max(sum.r, max(sum.g, sum.b)); col += sum;
    }
    #endif

    // (the bed shows through the shallows for a tile and a half; a harbour's water, opaque on purpose, stays so)
    float edgeA = uShallowOpacity > 0.9 ? uShallowOpacity : uShallowOpacity * 0.42;
    alpha = mix(edgeA, uOpacity, smoothstep(0.04, 1.0, dist) * smoothstep(0.0, 0.3, depth));
    alpha = max(alpha, max(bank * 0.8, streak));
    alpha = max(alpha, foam);`;

/** Luminati's water shader with our body (Water.js: tagged in ground.tags.mjs) @param {string} frag @param {any} uniforms @param {{ value: number }} low */
export function waterFragment(frag, uniforms, low) {
  const a = frag.indexOf(FROM), b = frag.indexOf(TO);
  if (a < 0 || b < 0) throw new Error('look/water.js: Luminati\'s water shader has moved');
  uniforms.uWatLow = low; uniforms.uWatSea = { value: 0 };
  return frag.slice(0, a).replace('uniform float uNeutral;', 'uniform float uNeutral;\nuniform float uWatLow, uWatSea;').replace('void main() {', 'void main() {\n  if (uWatSea > 0.5 && vWorldNormal.y < 0.5) discard;   // (no cut face where the sea goes on)') + BODY.trimStart() + frag.slice(b + TO.length);
}

/** a region's water where Luminati's own vivid blue still ran (world.js has the Reach's and the harbours'):
 *  the Vale's slate (Luminati's own went brown at dusk over the warm bed), the Fens' peat, the Greenwood's bottle green under the oaks, the Tidemark's cold slate. Shallow to deep, crest, foam */
const WATERS = {
  vale: ['#66827c', '#52706e', '#3e5b5c', '#2d4748', '#8a9f9c', '#b8c0b4'],   // (greener and greyer than it reads: the light part's shade tint is a blue multiply, and took a slate to cobalt)
  fens: ['#587c86', '#406472', '#2c4f61', '#1d3a4b', '#86a0a4', '#b4bcaa'],
  greenwood: ['#5a867e', '#3f6e6e', '#2b5861', '#1d434f', '#84a89e', '#becebe'],
  tidemark: ['#62909a', '#457a88', '#306578', '#225064', '#90b2b8', '#ccdad8'],
};
/** whether open sea runs on past this water's edges on a sheet of its own (world.js seaAir, a harbour's) @param {any} u its uniforms @param {any} [sheet] the sheet's, a copy of them: open water all of it */
export function waterSea(u, sheet) { if (u?.uWatSea) u.uWatSea.value = 1; if (sheet?.uWatSea) sheet.uWatSea = { value: 0 }; }
/** @param {any} u the water's uniforms @param {string} region */
export function waterAir(u, region) {
  if (u?.uNeutral) u.uNeutral.value = 0.78;   // (it keeps more of its own hue: under a red dusk every water was one maroon sheet)
  const c = WATERS[region]; if (!u || !c) return;
  ['uC0', 'uC1', 'uC2', 'uC3', 'uCrest', 'uFoam'].forEach((k, i) => u[k]?.value.set(c[i])); if (u.uSaturation) u.uSaturation.value = 0.92;
}
