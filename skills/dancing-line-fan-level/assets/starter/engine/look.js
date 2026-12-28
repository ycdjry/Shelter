// One finish over everything. A level made of good single models still looks like a pile of models until one medium lies
// over all of it. Every MeshStandardMaterial in the world gets the same few lines added to its shader, on top of
// whatever it already does, and the numbers come from the place (level/places.js), blended like the light:
//   shade   what is out of the sun takes the sky's colour (lavender indoors, blue on snow) and is lifted, never black
//   rim     edges catch the sky, and the sun's colour where the light comes from behind
//   grain   surfaces are painted, not plastic: soft brush marks and a slow drift of warm and cool
//   air     the far part of the picture goes over to the sky's colour
//   cloud   outdoors, the shadows of clouds drift over the ground and everything on it; dap: sun through leaves
//   wind    grass, flowers and crowns sway in one wind whose gusts roll over the land as a wave. Never lamps
//   pool    the light gathers where the line is, so every picture has a middle
//   quiet   what is not the line speaks lower: away from it the lightest and darkest come closer together, and whatever has the
//           line's own colour loses some of it. For rooms full of bars and streets full of signs
//   front   at a change of scene, what the front has just passed glows for a moment
// The line is not touched (linelook.js), nor glows, sprites and your own shader materials.
import * as THREE from 'three';
import { smooth, lerp, clamp, held } from 'models/core.js';

export const LOOK = {
  uLkShade: { value: new THREE.Color(1, 1, 1) }, uLkShadeK: { value: 0 }, uLkLift: { value: 0 }, uLkTerm: { value: 0 },
  uLkRim: { value: new THREE.Color(1, 1, 1) }, uLkRimK: { value: 0 },
  uLkAir: { value: new THREE.Color(1, 1, 1) }, uLkAirK: { value: 0 }, uLkAirR: { value: new THREE.Vector2(16, 72) },
  uLkGrain: { value: 0 }, uLkCloud: { value: 0 }, uLkCloudAt: { value: new THREE.Vector2() }, uLkT: { value: 0 },
  uLkWind: { value: new THREE.Vector2(0.8, 0.6) }, uLkWindK: { value: 0 },
  uLkFront: { value: new THREE.Vector4(0.633, 0.774, 0, 1) },     // the front's direction (x, z), where it starts, how far it runs
  uLkSweep: { value: new THREE.Vector3(-1, 1, 0) },                // how far through its run (0..1), the run in seconds, on (0/1)
  uLkFrontC: { value: new THREE.Color(0x8ff0ff) },
  uLkSunD: { value: new THREE.Vector2(0.8, 0) }, uLkDap: { value: 0 },          // sun through leaves: how the sun slants (x/y, z/y), how deep the shade
  uLkHead: { value: new THREE.Vector2(0, 0) }, uLkPool: { value: 0 }, uLkQuiet: { value: 0 }, uLkLine: { value: new THREE.Color(1, 0.6, 0.75) },                              // where the line is; how far the light falls off away from it
};
// and for the whole picture (main.js hands it to post.js): its darks lean to this place's shade colour, its lights to
// the colour of its sun, so even what has its own shader (sky, glows, water, the line's surroundings) is in one light
export const GRADE = { shade: new THREE.Color(1, 1, 1), light: new THREE.Color(1, 1, 1), k: 0, leak: 0, leakC: new THREE.Color(1, 1, 1) };
// the light of many lamps (lamps.js): a picture from above. O: its middle (x, z), how many metres wide, is there any
export const LAMPLIGHT = { on: false, uLkLampT: { value: null }, uLkLampO: { value: new THREE.Vector4(0, 0, 1, 0) } };
// sun or moon that comes in by windows only (windows.js): the same kind of picture. O: middle and width; G: how much it holds in the place being left, and in the one behind a front
export const WINLIGHT = { on: false, uLkWinT: { value: null }, uLkWinO: { value: new THREE.Vector3(0, 0, 1) }, uLkWinG: { value: new THREE.Vector2(0, 0) } };
export const LOOKCFG = { low: false };     // low quality: no painted grain (fine detail a small screen can't show anyway)

// ---------------------------------------------------------------- the shader lines
const COMMON_V = /* glsl */`
varying vec3 vLkW;
uniform float uLkT, uLkWindK;
uniform vec3 uLkWindP;
uniform vec2 uLkWind;`;
// world position (after anything else moved the vertex: the fronts that raise things out of the ground), then the wind
const WIND_V = /* glsl */`
{
  vec3 lkWp = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);
  float lkA = uLkWindP.x * uLkWindK;
  if (lkA > 0.0) {
    vec4 lkO = vec4(0.0, 0.0, 0.0, 1.0);
    #ifdef USE_INSTANCING
      lkO = instanceMatrix * lkO;
    #endif
    lkO = modelMatrix * lkO;                                     // the plant's own foot: its beat in the wind
    // how much this point moves: by its height in the plant (0: grass, stems: 0 at the foot, 1 at the top), all of it
    // (1: a flower head, a crown), or by its height above the ground (2: bamboo, culm and leaves alike, so they stay together)
    float lkH = uLkWindP.y < 0.5 ? pow(clamp(transformed.y, 0.0, 1.4), 1.6) : uLkWindP.y < 1.5 ? 1.0 : pow(clamp(lkWp.y / uLkWindP.z, 0.0, 1.2), 1.6);
    float lkPh = dot(lkO.xz, vec2(0.37, 0.61));
    float lkG = sin(dot(lkO.xz, uLkWind) * 0.2244 - uLkT * 2.468);   // a gust rolling over the land: 28 m apart, 11 m/s
    float lkS = 0.5 * sin(uLkT * 1.9 + lkPh * 3.1) + 0.22 * sin(uLkT * 3.4 + lkPh * 5.3) + 0.7 * max(lkG, 0.0) + 0.2;
    lkWp.xz += uLkWind * (lkA * lkH * lkS);
    lkWp.y -= lkA * lkH * abs(lkS) * 0.2;
    mvPosition = viewMatrix * vec4(lkWp, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #if NUM_CLIPPING_PLANES > 0
      vClipPosition = - mvPosition.xyz;
    #endif
  }
  vLkW = lkWp;
}`;
const COMMON_F = /* glsl */`
varying vec3 vLkW;
uniform vec3 uLkShade, uLkRim, uLkAir, uLkFrontC;
uniform vec2 uLkSunD, uLkHead;
uniform float uLkDap, uLkPool, uLkQuiet;
uniform vec3 uLkLine;
uniform vec2 uLkCloudAt;
uniform float uLkShadeK, uLkLift, uLkTerm, uLkRimK, uLkAirK, uLkGrain, uLkCloud, uLkT;
uniform vec2 uLkAirR, uLkWind;
uniform vec4 uLkFront;
uniform vec3 uLkSweep;
#ifdef LK_LAMPS
uniform sampler2D uLkLampT; uniform vec4 uLkLampO;
#endif
#ifdef LK_WINDOWS
uniform sampler2D uLkWinT; uniform vec3 uLkWinO; uniform vec2 uLkWinG;
#endif
float lkHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float lkNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lkHash(i), lkHash(i + vec2(1.0, 0.0)), f.x), mix(lkHash(i + vec2(0.0, 1.0)), lkHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
// painted, not plastic: brush marks long one way and short the other, at two sizes, and a slow drift of warm and cool
const GRAIN_F = /* glsl */`
if (uLkGrain > 0.0) {
  vec3 lkq = vLkW;
  vec2 lkb = vec2(lkq.x * 0.8 + lkq.z * 0.45, lkq.z * 0.8 - lkq.x * 0.45) + lkq.y * vec2(0.9, 1.7);
  float lkB = (lkNoise(vec2(lkb.x * 1.1, lkb.y * 4.6)) - 0.5) * 0.7 + (lkNoise(vec2(lkb.x * 2.7, lkb.y * 10.0) + 5.3) - 0.5) * 0.3;
  float lkHue = lkNoise(lkq.xz * 0.09 + lkq.y * 0.05 + 11.0);
  diffuseColor.rgb *= 1.0 + uLkGrain * lkB * 1.7;
  diffuseColor.rgb *= mix(vec3(1.0 + uLkGrain * 0.35, 1.0, 1.0 - uLkGrain * 0.35), vec3(1.0 - uLkGrain * 0.35, 1.0, 1.0 + uLkGrain * 0.35), lkHue);
}`;
// clouds over the sun, and the colour of what is out of it
const SHADE_F = /* glsl */`
#if NUM_DIR_LIGHTS > 0
  float lkSunL = max(dot(directionalLights[0].color, vec3(0.299, 0.587, 0.114)), 0.05);
#else
  float lkSunL = 1.0;
#endif
#ifdef LK_WINDOWS
{
  float lkWk = uLkSweep.x, lkWd = uLkFront.z + uLkFront.w * lkWk * lkWk * (3.0 - 2.0 * lkWk) - dot(vLkW.xz, uLkFront.xy), lkWg = uLkSweep.z > 0.5 && lkWd > 0.0 ? uLkWinG.y : uLkWinG.x;
  if (lkWg > 0.0) {                              // back along the sun's ray to the floor's height: is there glass on it?
    vec2 lkWu = (vLkW.xz - uLkSunD * vLkW.y - uLkWinO.xy) / uLkWinO.z + 0.5;
    float lkWl = mix(1.0, 0.1 + 1.9 * texture2D(uLkWinT, lkWu).r, lkWg);
    reflectedLight.directDiffuse *= lkWl; reflectedLight.directSpecular *= lkWl;
  }
}
#endif
if (uLkCloud > 0.001) {
  vec2 lkc = vLkW.xz * 0.021 + uLkCloudAt + uLkWind * uLkT * 0.045;           // a few big clouds' shadows, drifting with the wind
  float lkC = lkNoise(lkc) * 0.6 + lkNoise(lkc * 2.3 + 7.1) * 0.28 + lkNoise(lkc * 5.3 - 3.7) * 0.12;
  float lkCs = smoothstep(0.47, 0.57, lkC) * uLkCloud;
  reflectedLight.directDiffuse *= 1.0 - lkCs; reflectedLight.directSpecular *= 1.0 - lkCs; reflectedLight.indirectDiffuse *= 1.0 - 0.34 * lkCs;       // (what a cloud covers is darker by its sky light too: half a picture in shade is what makes the other half shine)
}
if (uLkDap > 0.001) {
  // crowns out of the picture: broad patches of shade with spots of sun in them, laid along the sun's own slant (so
  // they climb over a stone the way a shadow does), the spots stirring in the wind
  vec2 lkp = vLkW.xz - uLkSunD * vLkW.y;
  float lkM = smoothstep(0.47, 0.6, lkNoise(lkp * 0.085 + 3.7) * 0.72 + lkNoise(lkp * 0.31 - 8.1) * 0.28);
  if (lkM > 0.01) {
    vec2 lks = uLkWind * (0.10 * sin(uLkT * 1.3 + lkp.x * 0.4) + 0.06 * sin(uLkT * 2.3 + lkp.y * 0.7));
    float lkN = lkNoise((lkp + lks) * 1.25) * 0.6 + lkNoise((lkp - lks * 1.4) * 2.9 + 4.4) * 0.4;
    float lkL = 1.0 - lkM * (1.0 - smoothstep(0.5, 0.64, lkN)) * uLkDap;
    reflectedLight.directDiffuse *= lkL; reflectedLight.directSpecular *= lkL;
  }
}
if (uLkShadeK > 0.001) {
  // how much sun reaches here (0 in shade, 1 full on): the sun's own share of the light, against the surface's colour
  float lkAlb = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.02);
  float lkDir = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114)) * 3.14159 / (lkAlb * lkSunL);
  float lkSh = (1.0 - smoothstep(0.04, 0.6, lkDir)) * uLkShadeK;
  // in the shade the local colour takes the sky's colour, and runs a little richer, never grey (a painter's shadow:
  // lavender on a cream wall, blue on snow, deep teal-green under a tree on the grass); lift: raised, never black
  vec3 lkI = reflectedLight.indirectDiffuse;
  float lkIl = dot(lkI, vec3(0.299, 0.587, 0.114));
  vec3 lkIs = max(mix(vec3(lkIl), lkI, 1.0 + 0.6 * uLkShadeK), 0.0) + mix(diffuseColor.rgb, vec3(lkAlb), 0.25) * uLkLift;
  reflectedLight.indirectDiffuse = mix(lkI, lkIs * uLkShade, lkSh);
  // and where the light turns into the shade the colour runs richer (the warm edge of a painted shadow)
  float lkTm = smoothstep(0.02, 0.18, lkDir) * (1.0 - smoothstep(0.22, 0.6, lkDir)) * uLkTerm;
  reflectedLight.directDiffuse += diffuseColor.rgb * (diffuseColor.rgb / lkAlb) * lkTm * lkSunL * 0.05;
}
#ifdef LK_LAMPS
if (uLkLampO.w > 0.0) {
  vec2 lkLu = (vLkW.xz - uLkLampO.xy) / uLkLampO.z + 0.5, lkLe = smoothstep(0.0, 0.04, lkLu) * smoothstep(0.0, 0.04, 1.0 - lkLu);
  float lkLy = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);       // (what faces up gets most, what stands upright still a good part, the higher the less; no more than 4: a mistake that lights far too many must not hide the picture)
  reflectedLight.indirectDiffuse += diffuseColor.rgb * min(texture2D(uLkLampT, lkLu).rgb, vec3(4.0)) * (lkLe.x * lkLe.y * (0.62 + 0.38 * lkLy) * (1.0 - 0.9 * smoothstep(2.5, 9.5, vLkW.y)));
}
#endif
`;
// the sky on the edges, the air in the distance, and the glow of a passing front
const FINISH_F = /* glsl */`
{
  vec3 lkV = normalize(vViewPosition);
  // only true edges (the outline of a thing against what is behind it), and not what faces the sky: the floor, seen
  // from above at a slant, would otherwise go milky all over
  float lkUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  float lkF = smoothstep(0.5, 0.97, 1.0 - clamp(dot(normal, lkV), 0.0, 1.0)) * (1.0 - smoothstep(0.45, 0.8, lkUp));
  #ifdef LOOK_ROCK
    lkF *= 0.22;                                   // (split rock: its clefts are all edges, and the sky's light in them read as white wire)
  #endif
  #ifdef USE_ALPHATEST
    lkF *= 0.4;                                    // (cut-out leaves: each is an edge, and a crown came out hemmed in white)
  #endif
  #ifdef LOOK_GROUND
    lkF = 0.0;
  #endif
  #if NUM_DIR_LIGHTS > 0
    float lkBack = clamp(dot(-lkV, directionalLights[0].direction), 0.0, 1.0);
    vec3 lkSunC = directionalLights[0].color / max(dot(directionalLights[0].color, vec3(0.299, 0.587, 0.114)), 0.05);
  #else
    float lkBack = 0.0; vec3 lkSunC = vec3(1.0);
  #endif
  vec3 lkRimC = mix(uLkRim, lkSunC, lkBack * 0.6);
  outgoingLight += lkRimC * (lkF * uLkRimK * (0.5 + 1.1 * lkBack)) * mix(0.3 + 0.7 * diffuseColor.rgb, (diffuseColor.rgb * vec3(1.9, 1.7, 0.7) + vec3(0.05, 0.05, 0.0)) * min(1.0, uLkRim.r * uLkRim.r), smoothstep(0.02, 0.12, diffuseColor.g - max(diffuseColor.r * 0.92, diffuseColor.b)));      // (light through leaves is yellow green, never white)
  if (uLkSweep.z > 0.5 && uLkSweep.x < 1.0) {
    // just behind the front (the side where the new place already is) things still glow a little, and cool down in a few metres
    float lkK = clamp(uLkSweep.x, 0.0, 1.0);
    float lkD = uLkFront.z + uLkFront.w * lkK * lkK * (3.0 - 2.0 * lkK) - dot(vLkW.xz, uLkFront.xy);   // metres behind the front
    outgoingLight += uLkFrontC * (0.45 * exp(-max(lkD, 0.0) * 0.9) * step(0.0, lkD)) * (0.35 + diffuseColor.rgb);
  }
  if (uLkQuiet > 0.001) {
    float lkY = max(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.004), lkOff = smoothstep(2.5, 16.0, length(vLkW.xz - uLkHead));
    vec3 lkA = outgoingLight - min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b)), lkB = uLkLine - min(uLkLine.r, min(uLkLine.g, uLkLine.b));
    float lkSame = dot(lkA, lkB) / max(length(lkA) * length(lkB), 1e-4), lkFull = max(lkA.r, max(lkA.g, lkA.b)) / max(max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), 1e-4);
    outgoingLight = mix(outgoingLight, vec3(lkY) * mix(vec3(1.0), uLkShade, 0.4), 0.55 * uLkQuiet * smoothstep(0.86, 0.97, lkSame) * smoothstep(0.35, 0.7, lkFull));
    outgoingLight *= pow(lkY / 0.16, (lkY > 0.16 ? -0.45 : -0.24) * uLkQuiet * lkOff);      // (the lights come down more than the darks come up, or it turns to haze)
  }
  if (uLkPool > 0.001) {                         // the light gathers where the line is: away from it things go down toward the shade's colour
    float lkFar = smoothstep(7.0, 34.0, length(vLkW.xz - uLkHead));
    outgoingLight *= mix(vec3(1.0), uLkShade * 0.42, lkFar * uLkPool);
  }
  outgoingLight = mix(outgoingLight, uLkAir, uLkAirK * smoothstep(uLkAirR.x, uLkAirR.y, length(vViewPosition)));
}`;

const WINDU = new WeakMap();        // each material's own wind (see setWind), kept so it can change after the shader is built
const windU = (m) => { let u = WINDU.get(m); if (!u) { const w = m.userData.wind; u = { value: new THREE.Vector3(w ? w.a : 0, w ? w.mode : 0, w ? w.href : 1) }; WINDU.set(m, u); } return u; };
function patch(sh, m) {
  if (sh.vertexShader.includes('vLkW')) return;        // (a copy that took over the hook of one already done)
  for (const k in LOOK) sh.uniforms[k] = LOOK[k];
  if (LAMPLIGHT.on) { sh.uniforms.uLkLampT = LAMPLIGHT.uLkLampT; sh.uniforms.uLkLampO = LAMPLIGHT.uLkLampO; }
  if (WINLIGHT.on) for (const k of ['uLkWinT', 'uLkWinO', 'uLkWinG']) sh.uniforms[k] = WINLIGHT[k];
  sh.uniforms.uLkWindP = windU(m);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + COMMON_V)
    .replace('#include <clipping_planes_vertex>', '#include <clipping_planes_vertex>' + WIND_V);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + (LAMPLIGHT.on ? '\n#define LK_LAMPS' : '') + (WINLIGHT.on ? '\n#define LK_WINDOWS' : '') + COMMON_F)
    .replace('#include <color_fragment>', '#include <color_fragment>' + GRAIN_F)
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>' + SHADE_F)
    .replace('#include <opaque_fragment>', FINISH_F + '\n#include <opaque_fragment>');
}
// give one material the finish (keeping its own shader changes); wind: { a: metres, rigid } for plants
const DONE = new WeakSet();          // (not a flag in userData: copies of a material carry that over, but not the hook)
export function lookify(m) {
  if (!m || !m.isMeshStandardMaterial || DONE.has(m)) return;
  DONE.add(m);
  const prev = m.onBeforeCompile, own = prev !== THREE.Material.prototype.onBeforeCompile;
  const pk = m.customProgramCacheKey, base = pk === THREE.Material.prototype.customProgramCacheKey ? prev.toString() : null;   // (the default key is the hook's own source: take it before the hook changes)
  if (own && String(pk.call(m)).startsWith('rock')) (m.defines ||= {}).LOOK_ROCK = '';   // (models/rocks.js rockFinish)
  m.onBeforeCompile = function (sh, r) { if (own) prev.call(this, sh, r); patch(sh, this); };
  m.customProgramCacheKey = function () { return (base ?? pk.call(this)) + '|lk1' + (LAMPLIGHT.on ? 'l' : '') + (WINLIGHT.on ? 'w' : ''); };
  m.needsUpdate = true;
}
// everything under root (run again now and then: a few things are made later, as they come in)
export function lookScene(root) {
  root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) lookify(m); });
}
// a plant's sway: a = metres at the top, mode 0 by its own height (geometry 0..1), 1 all of it, 2 by height above the
// ground up to href metres. (The models mark their own materials: models/core.js setWind)
export function setWind(m, a, mode = 0, href = 1) {
  if (m) for (const x of [].concat(m)) { x.userData.wind = { a, mode, href }; const u = WINDU.get(x); if (u) u.value.set(a, mode, href); }
  return m;
}

// ---------------------------------------------------------------- the finish of each place (level/places.js)
const BASE = { shade: [1, 1, 1], shadeK: 0, lift: 0, rim: [1, 1, 1], rimK: 0, air: 0, grain: 0, cloud: 0, cloudAt: [0, 0], wind: 0, term: 0.6, pool: 0, quiet: 0, dap: 0, leak: 0, leakC: 0xffffff, grade: 1 };
export const finish = (o) => { const f = { ...BASE, ...o }; return { ...f, shade: new THREE.Color(...f.shade), rim: new THREE.Color(...f.rim), leakC: new THREE.Color(f.leakC) }; };
let KEYS = [[-1e9, finish({})], [1e9, finish({})]];
// [[beat, finish], ...]: held from one key to the next, blended in between
export const setFinishes = (keys) => { KEYS = keys; };
// once a frame: this place's finish, the sky's colour for the air, the clock, and a front if one is running
export function lookUpdate(beat, t, skyCol, front, sunCol, sunX = 26, sunZ = 0) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= beat) i++;
  const [ba, a] = KEYS[i], [bb, b] = KEYS[i + 1], f = smooth(clamp((beat - ba) / (bb - ba), 0, 1));
  LOOK.uLkShade.value.copy(a.shade).lerp(b.shade, f); LOOK.uLkShadeK.value = lerp(a.shadeK, b.shadeK, f); LOOK.uLkLift.value = lerp(a.lift, b.lift, f);
  LOOK.uLkTerm.value = lerp(a.term, b.term, f);
  LOOK.uLkRim.value.copy(a.rim).lerp(b.rim, f); LOOK.uLkRimK.value = lerp(a.rimK, b.rimK, f);
  LOOK.uLkAirK.value = lerp(a.air, b.air, f); LOOK.uLkGrain.value = lerp(a.grain, b.grain, f);
  LOOK.uLkCloud.value = lerp(a.cloud, b.cloud, f); LOOK.uLkCloudAt.value.set(...(f < 0.5 ? a : b).cloudAt); LOOK.uLkWindK.value = lerp(a.wind, b.wind, f);
  LOOK.uLkPool.value = lerp(a.pool, b.pool, f); LOOK.uLkQuiet.value = lerp(a.quiet, b.quiet, f); LOOK.uLkDap.value = lerp(a.dap, b.dap, f); LOOK.uLkSunD.value.set(sunX / 34, sunZ / 34);
  GRADE.leak = lerp(a.leak, b.leak, f); GRADE.leakC.copy(a.leakC).lerp(b.leakC, f);
  if (LOOKCFG.low) LOOK.uLkGrain.value = 0;
  const o = globalThis.__lookOver;          // self-check: try other numbers on a held picture ({ shadeK: 1, shade: [r, g, b], ... })
  if (o) for (const k in o) { const u = LOOK['uLk' + k[0].toUpperCase() + k.slice(1)]; if (u) Array.isArray(o[k]) ? u.value.setRGB ? u.value.setRGB(...o[k]) : u.value.set(...o[k]) : (u.value = o[k]); }
  if (o && o.leak !== undefined) GRADE.leak = o.leak;
  if (skyCol) LOOK.uLkAir.value.copy(skyCol);
  const sh = LOOK.uLkShade.value, shl = sh.r * 0.299 + sh.g * 0.587 + sh.b * 0.114;
  GRADE.shade.setRGB(sh.r / shl, sh.g / shl, sh.b / shl); GRADE.k = o && o.gradeK !== undefined ? o.gradeK : LOOK.uLkShadeK.value * lerp(a.grade, b.grade, f);
  LOOK.uLkT.value = t;
  if (sunCol) { const l = Math.max(0.05, sunCol.r * 0.299 + sunCol.g * 0.587 + sunCol.b * 0.114); GRADE.light.setRGB(0.5 + 0.5 * sunCol.r / l, 0.5 + 0.5 * sunCol.g / l, 0.5 + 0.5 * sunCol.b / l); }
  if (front) { LOOK.uLkFront.value.set(front.dx, front.dz, front.s0, front.run); LOOK.uLkSweep.value.set(front.k, front.secs, 1); if (front.col !== undefined) LOOK.uLkFrontC.value.set(front.col); }
  else LOOK.uLkSweep.value.z = 0;
}
// (what changes here while the level plays is put back after a fall: rewind.js)
held([LOOK, GRADE]);

// A crown's shadow with the sun coming through it. The shadow map knows no leaves, only a solid ball: so holes are cut in
// what the crown gives to the map, all along the sun's own slant, or the far side of the crown would close them again.
// dapple(tree): for the trees whose shadow falls on open ground
let LEAFY = null;
export function dapple(o) {
  if (!LEAFY) { LEAFY = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); LEAFY.onBeforeCompile = (sh) => { sh.uniforms.uLkSunD = LOOK.uLkSunD;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLf;').replace('#include <project_vertex>', '#include <project_vertex>\nvLf = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLf; uniform vec2 uLkSunD; float lfH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float lfN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lfH(i), lfH(i + vec2(1, 0)), f.x), mix(lfH(i + vec2(0, 1)), lfH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('void main() {', 'void main() { vec2 q = vLf.xz - uLkSunD * vLf.y; if (lfN(q * 1.15) * 0.55 + lfN(q * 2.7 + 7.0) * 0.45 > 0.545) discard;'); }; }
  o.traverse(m => { if (m.isMesh && (m.name === 'crown' || m.geometry.userData.crown || m.material.userData.wind)) m.customDepthMaterial = LEAFY; }); return o;
}
