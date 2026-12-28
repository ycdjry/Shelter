// The ground, painted in its own material: from the place in the world (metres), never from a picture laid out in tiles, so
// nothing repeats however far the camera sees. It is most of every picture: make it good before anything stands on it.
//
//   const g = groundMat(PAINT.grass);        one of the four below, or your own few lines of GLSL
//   groundMat(PAINT.planks, { colour: 0xa06c58 })   a ground of one colour, without vertex colours
//   groundMat(PAINT.sand + PAINT.slabs)      one after the other: slabs half buried in sand
//
// A paint finds these and changes the last three:
//   p      where we are, x and z in metres       fine   1 near the camera, 0 far off: multiply whatever is smaller than a
//   gN(p)  soft noise 0..1, about one blob a metre       hand by it, or it flickers in the distance
//   gH(p)  a number of its own for each whole p   c      the colour. It arrives as the mesh's vertex colour, or as `colour`
//   rough  1 dull, 0.3 polished                   bump   the slope, x and z: 0.2 is a lot
// tools: GLSL functions of your own that the paint calls.
// Large things (where the way is bright, where the wood begins, mud by the water) belong in the vertex colours, worked out in
// plain JavaScript: grass and flowers can then ask the same function and stand in the ground's own colour (garden.js tone).
// Small things (blades, grain, joints, cracks) belong here. Two or three colours close to each other are enough; keep the
// strongest contrast on the ground weaker than the line's.
import * as THREE from 'three';

const TOOLS = `varying vec3 vGp;
  float gH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x), f.y); }
  float gLine(float d, float w) { return 1.0 - smoothstep(w * 0.5, w * 1.6, d); }      // a line w wide where d is near 0`;

export function groundMat(paint, { colour = null, uniforms = {}, tools = '', name = paint } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: colour ?? 0xffffff, vertexColors: colour === null, roughness: 1 }); m.defines = { ...m.defines, LOOK_GROUND: '' };       // (LOOK_GROUND: look.js leaves out the rim light)
  m.customProgramCacheKey = () => 'ground ' + name;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + TOOLS + '\n' + tools)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 c = diffuseColor.rgb; float rough = 1.0; vec2 bump = vec2(0.0);
        { vec2 p = vGp.xz + 500.0; float fine = 1.0 - smoothstep(18.0, 60.0, length(vViewPosition)); ${paint} }        // (+ 500: the noise wants positive numbers)
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal - mat3(viewMatrix) * vec3(bump.x, 0.0, bump.y));');
  };
  return m;
}

export const PAINT = {
  // a lawn: the nap of the blades, darker clover in patches, here and there a daisy too small to model
  grass: `{ vec2 q = vec2(dot(p, vec2(0.8, 0.6)), dot(p, vec2(-0.6, 0.8))); float nap = gN(q * vec2(9.0, 2.2)) * 0.6 + gN(q * vec2(21.0, 5.0)) * 0.4, mid = gN(p * 0.55);
    c *= 0.82 + 0.2 * mid + mix(0.12, 0.26 * nap, fine); float clover = smoothstep(0.56, 0.7, gN(p * 0.8 + 40.0) * 0.7 + gN(p * 3.1) * 0.3); c = mix(c, c * vec3(0.72, 0.94, 0.86), clover * 0.8);
    vec2 k = floor(p * 1.9), o = fract(p * 1.9) - 0.5 - (vec2(gH(k + 3.0), gH(k + 9.0)) - 0.5) * 0.7; float a = atan(o.y, o.x), r = length(o) * (1.0 + 0.16 * cos(a * 8.0)), on = step(0.62, gH(k)) * smoothstep(0.5, 0.62, gN(p * 0.33 + 11.0)) * fine;
    c = mix(c, vec3(0.93, 0.91, 0.84), on * (1.0 - smoothstep(0.075, 0.09, r))); c = mix(c, vec3(0.86, 0.6, 0.12), on * (1.0 - smoothstep(0.022, 0.034, r))); }`,
  // a hillside, for whatever rises beyond the lawn: three greens in broad drifts, long pale grass combed downhill, and where
  // it is steep the turf breaks along level lines and the earth shows (one smooth green slope is what makes a place look like any cartoon)
  hill: `{ vec3 n = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); float steep = 1.0 - n.y, turn = smoothstep(0.35, 0.65, abs(n.x) / (abs(n.x) + abs(n.z) + 0.001));
    float big = gN(p * 0.045) * 0.65 + gN(p * 0.13 + 7.0) * 0.35, mid = gN(p * 0.42 + 3.0), soft = gN(p * 2.1) * 0.5 + gN(p * 5.3) * 0.5, nap = mix(soft, mix(gN(p * vec2(4.6, 0.8)) * 0.6 + gN(p * vec2(11.0, 1.9)) * 0.4, gN(p * vec2(0.8, 4.6)) * 0.6 + gN(p * vec2(1.9, 11.0)) * 0.4, turn), smoothstep(0.02, 0.12, steep)); nap = mix(0.5, nap, 0.45 + 0.55 * fine);
    c = mix(c * vec3(0.66, 0.82, 0.86), c, smoothstep(0.3, 0.5, big)); c = mix(c, c * vec3(1.42, 1.2, 0.8), smoothstep(0.52, 0.66, big) * 0.85);
    float straw = smoothstep(0.5, 0.68, gN(p * vec2(0.19, 0.15) + 31.0) * 0.6 + mid * 0.4); c = mix(c, c * vec3(1.5, 1.28, 0.95) + vec3(0.03, 0.02, 0.0), straw * 0.7 * (0.4 + 0.6 * nap)); c *= 0.78 + 0.4 * nap;
    float h = vGp.y * 0.36 + 1.5 * gN(p * 0.11) + 0.4 * gN(p * 0.6), step_ = abs(fract(h) - 0.5) * 2.0, torn = smoothstep(0.07, 0.2, steep) * smoothstep(0.44, 0.56, gN(p * 0.12 + 17.0) * 0.7 + mid * 0.3);
    float bare = torn * smoothstep(0.5, 0.62, step_ + 0.35 * (gN(p * 1.9) - 0.5)), lip = torn * smoothstep(0.3, 0.5, step_) * (1.0 - smoothstep(0.5, 0.66, step_));
    c = mix(c, vec3(0.27, 0.18, 0.11) * (0.75 + 0.5 * gN(p * vec2(3.0) + vGp.y * 4.0)), bare * 0.85); c *= 1.0 - 0.4 * lip; }`,
  // boards along x: every one of another length and tone, grain that runs with it, a dark joint, a worn shine
  planks: `{ float W = 0.86, row = floor(p.y / W), L = 3.8, s = p.x + gH(vec2(row, 5.0)) * 40.0, n = floor(s / L), id = gH(vec2(n, row)); vec2 f = vec2(fract(s / L) * L, fract(p.y / W) * W);
    float grain = gN(vec2(s * 0.9 + id * 30.0, p.y * 17.0)) * 0.6 + gN(vec2(s * 3.0, p.y * 46.0 + id * 9.0)) * 0.4, joint = max(gLine(min(f.y, W - f.y), 0.016), gLine(min(f.x, L - f.x), 0.016));
    c *= mix(vec3(0.68, 0.61, 0.62), vec3(1.3, 1.24, 1.06), id) * (0.84 + mix(0.13, 0.26 * grain, fine)); c *= 1.0 - 0.62 * joint * (0.35 + 0.65 * fine); rough = 0.5 + 0.2 * grain; }`,
  // stone slabs in rows, no two alike, some cracked, the joints a little sunk
  slabs: `{ vec2 q = vec2(dot(p, vec2(0.7071)), dot(p, vec2(-0.7071, 0.7071))) + 0.1 * vec2(gN(p * 1.3), gN(p * 1.3 + 8.0)); float H = 1.9, row = floor(q.x / H), W = 1.7 + 1.9 * gH(vec2(row, 3.0)), y = q.y + gH(vec2(row, 7.0)) * 3.0, id = gH(vec2(row, floor(y / W)) + 0.5);
    vec2 f = vec2(fract(q.x / H) * H, fract(y / W) * W), e = min(f, vec2(H, W) - f); float d = min(e.x, e.y), a = id * 6.28, crack = abs(dot(f - 0.5 * vec2(H, W), vec2(cos(a), sin(a))) + 0.3 * (gN(p * 1.7) - 0.5) + 0.12 * (gN(p * 5.0) - 0.5));
    vec3 st = c * mix(vec3(0.8, 0.82, 0.9), vec3(1.1, 1.06, 1.0), id) * (0.84 + 0.2 * gN(p * 2.3) + 0.12 * gN(p * 9.0) * fine); st *= 1.0 - 0.45 * gLine(crack, 0.03) * step(0.7, id) * fine;
    c = st * (1.0 - 0.6 * gLine(d, 0.05)); rough = 0.85; vec2 up = e.x < e.y ? vec2(0.7071) * (f.x < H * 0.5 ? 1.0 : -1.0) : vec2(-0.7071, 0.7071) * (f.y < W * 0.5 ? 1.0 : -1.0); bump -= up * gLine(d, 0.09) * 0.35 * fine; }`,
  // sand: broad drifts of two tones, and ripples the wind left, which come and go
  sand: `{ float big = gN(p * 0.05) * 0.6 + gN(p * 0.21 + 3.0) * 0.4; c *= mix(vec3(0.86, 0.8, 0.74), vec3(1.1, 1.08, 1.04), smoothstep(0.25, 0.75, big)) * (0.95 + 0.1 * gN(p * 14.0) * fine);
    vec2 w = vec2(0.82, 0.57); float x = dot(p, w) * 5.6 + 8.0 * gN(p * 0.33) + 3.5 * gN(p * 0.9 + 5.0), on = smoothstep(0.34, 0.62, gN(p * 0.11 + 21.0)) * fine; c *= 1.0 + 0.07 * sin(x) * on; bump += w * cos(x) * 0.17 * on; }`,
};
