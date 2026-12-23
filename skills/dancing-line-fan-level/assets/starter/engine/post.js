// The picture after the scene is drawn: contact shade, bloom from the bright parts, tone map, grade, screen.
// Tone map: AgX (soft shoulders, colours stay calm) or ACES (crisp, brighter), blended by look.aces (0..1).
// Your own full-picture effects belong in `final`; keep the line readable under them, and use few.
import * as THREE from 'three';

const SAFE = /* glsl */`
float safe1(float v){ return (isnan(v) || isinf(v) || !(v > 0.0)) ? 0.0 : min(v, 48.0); }
vec3 safe(vec3 c){ return vec3(safe1(c.r), safe1(c.g), safe1(c.b)); }
`;
const FS_VS = `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const AGX = /* glsl */`
vec3 agxC(vec3 x){ vec3 x2=x*x; vec3 x4=x2*x2;
  return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 c){
  const mat3 toRec2020 = mat3(vec3(0.6274,0.0691,0.0164), vec3(0.3293,0.9195,0.0880), vec3(0.0433,0.0113,0.8956));
  const mat3 toSRGB = mat3(vec3(1.6605,-0.1246,-0.0182), vec3(-0.5876,1.1329,-0.1006), vec3(-0.0728,-0.0083,1.1187));
  const mat3 inset = mat3(vec3(0.856627153315983,0.137318972929847,0.11189821299995),
    vec3(0.0951212405381588,0.761241990602591,0.0767994186031903), vec3(0.0482516061458583,0.101439036467562,0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368,-0.1413297634984383,-0.14132976349843826),
    vec3(-0.11060664309660323,1.157823702216272,-0.11060664309660294), vec3(-0.016493938717834573,-0.016493938717834257,1.2519364065950405));
  c = inset * (toRec2020 * c);
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.49999, 0.0, 1.0);
  c = outset * agxC(c);
  c = pow(max(c, 0.0), vec3(2.2));
  c = clamp(toSRGB * c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c));
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.geo = g; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // One pixel that is not a number (a pow or sqrt of something negative), spread by the blur, blacks out a third of the
    // picture on a real graphics card. Whatever a shader somewhere gets wrong, it stops here: such a pixel counts as dark.
    this.bright = this.pass(SAFE + `uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv;
      void main(){ vec3 c = 0.25 * (safe(texture2D(t, vUv + px * vec2(-0.5,-0.5)).rgb) + safe(texture2D(t, vUv + px * vec2(0.5,-0.5)).rgb)
        + safe(texture2D(t, vUv + px * vec2(-0.5,0.5)).rgb) + safe(texture2D(t, vUv + px * vec2(0.5,0.5)).rgb));
        float l = max(c.r, max(c.g, c.b)); float k = max(l - thr, 0.0); k = k * k / (k + 0.5);
        gl_FragColor = vec4(c * k / max(l, 1e-4), 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 1.0 } });
    this.down = this.pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main(){ gl_FragColor = 0.25 * (texture2D(t, vUv + px * vec2(-1.0,-1.0)) + texture2D(t, vUv + px * vec2(1.0,-1.0))
        + texture2D(t, vUv + px * vec2(-1.0,1.0)) + texture2D(t, vUv + px * vec2(1.0,1.0))); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    // (the weights are worked out once here, not for every pixel, and one look between two pixels brings both back at once)
    this.blurP = this.pass(`uniform sampler2D t; uniform vec2 dir; uniform vec2 kw[8]; uniform int n; varying vec2 vUv;
      void main(){ vec3 acc = texture2D(t, vUv).rgb * kw[0].y;
        for (int i = 1; i < 8; i++) { if (i >= n) break; vec2 o = dir * kw[i].x; acc += (texture2D(t, vUv + o).rgb + texture2D(t, vUv - o).rgb) * kw[i].y; }
        gl_FragColor = vec4(acc, 1.0); }`, { t: { value: null }, dir: { value: new THREE.Vector2() }, n: { value: 1 }, kw: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) } });
    // contact shade: where things meet (a prop and the floor, a trunk and the grass, the line and the ground)
    // the picture darkens a little, so things sit in the world instead of lying on it. From the depth alone, at half size:
    // pairs of taps either side of the pixel; a flat plane gives nothing, a crease or a foot gives shade.
    this.aoP = this.pass(`uniform sampler2D tD; uniform vec2 px; uniform float near, far, p11, rad; varying vec2 vUv;
      float lin(vec2 p){ float d = texture2D(tD, p).x; return near * far / (far - d * (far - near)); }
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ float d0 = texture2D(tD, vUv).x; if (d0 > 0.9999) { gl_FragColor = vec4(0.0); return; }
        float z = lin(vUv), ru = rad * p11 * 0.5 / z, a0 = hh(vUv / px) * 6.2832, occ = 0.0, wsum = 0.0;
        vec2 asp = vec2(px.x / px.y, 1.0);
        for (int i = 0; i < 6; i++) { float fi = float(i), a = a0 + fi * 2.39996, rr = ru * (0.3 + 0.7 * sqrt((fi + 0.5) / 6.0)); vec2 o = vec2(cos(a), sin(a)) * rr * asp;
          float za = lin(vUv + o), zb = lin(vUv - o), da = z - za, db = z - zb;
          float w = (1.0 - smoothstep(rad * 1.5, rad * 3.0, abs(da))) * (1.0 - smoothstep(rad * 1.5, rad * 3.0, abs(db)));
          occ += clamp((da + db - 0.006 * z) / (rad * 0.8), 0.0, 1.0) * w; wsum += 1.0; }
        gl_FragColor = vec4(vec3(occ / wsum), 1.0); }`, { tD: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.5 }, far: { value: 500 }, p11: { value: 1 }, rad: { value: 0.7 } });
    this.final = this.pass(SAFE + AGX + `
      uniform sampler2D tAO; uniform float ao;
      uniform sampler2D tS, tB1, tB2, tB3; uniform float exposure, bloom, vig, sat, fade, fail, aces, con, grade, leak, grain;
      uniform vec2 px; uniform vec3 fadeCol, gradeS, gradeL, leakC, leakD; varying vec2 vUv;
      vec3 acesT(vec3 x){ vec3 c = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 uv = vUv; vec3 c = texture2D(tS, uv).rgb;
        if (isnan(c.r + c.g + c.b) || isinf(c.r + c.g + c.b)) c = safe(texture2D(tS, uv + vec2(px.x * 2.0, 0.0)).rgb);   // (a broken pixel takes its neighbour's colour)
        c = max(c, 0.0);
        if (ao > 0.001) { float k = texture2D(tAO, uv).r * ao * (1.0 - smoothstep(0.9, 1.7, dot(c, vec3(0.2126, 0.7152, 0.0722))));   // (not on things that give light)
          c *= mix(vec3(1.0), mix(vec3(0.34, 0.32, 0.42), gradeS * 0.5, 0.35 * grade), clamp(k, 0.0, 1.0)); }
        vec3 b = texture2D(tB1, uv).rgb * 0.55 + texture2D(tB2, uv).rgb * 0.4 + texture2D(tB3, uv).rgb * 0.35;
        c = (c + b * bloom) * exposure;
        vec3 d = aces > 0.999 ? acesT(c) : aces < 0.001 ? agx(c) : mix(agx(c), acesT(c), aces);
        float l = dot(d, vec3(0.2126, 0.7152, 0.0722));
        if (grade > 0.001) {       // one light over the whole picture: darks toward the place's shade, lights toward its sun
          vec3 gS = mix(vec3(1.0), gradeS, (1.0 - smoothstep(0.05, 0.6, l)) * grade * 0.55);
          vec3 gL = mix(vec3(1.0), gradeL, smoothstep(0.45, 1.0, l) * grade * 0.22);
          d *= gS * gL; l = dot(d, vec3(0.2126, 0.7152, 0.0722));
          d = l + (d - l) * (1.0 + 0.08 * grade);           // (the shade's sky colour greys a warm place a little: give it back)
        }
        if (leak > 0.001) {        // the sun's haze: it comes in over its own side of the picture, in a few soft beams
          vec2 lp = (vUv - 0.5) * vec2(px.y / px.x, 1.0) * 1.3, ld = leakD.xy; float la = lp.x * ld.y - lp.y * ld.x, lt = leakD.z;
          float lb = 0.72 + 0.28 * sin(la * 7.0 + lt * 0.11 + 1.3) * sin(la * 3.1 - lt * 0.07 + 0.4) + 0.12 * sin(la * 17.0 - lt * 0.09);
          float lg = smoothstep(-0.35, 1.25, dot(lp, ld)); d = 1.0 - (1.0 - d) * (1.0 - leakC * clamp(lg * lg * lb * leak, 0.0, 1.0));
        }
        d = l + (d - l) * sat * (1.0 - 0.65 * fail);
        d = (d - 0.45) * con + 0.45;
        float r = length((vUv - 0.5) * 2.0) / 1.41421;
        d *= 1.0 - (vig + 0.25 * fail) * pow(clamp(r - 0.25, 0.0, 1.0), 1.6);
        d = mix(d, fadeCol, fade);
        // a breath of film grain, most in the middle tones; it also keeps the long night gradients from showing steps
        float gn = h2(floor(vUv / px) * 0.37 + fract(leakD.z * 7.13) * 91.7) - 0.5, gl = dot(d, vec3(0.2126, 0.7152, 0.0722));
        d += gn * (0.006 + grain * 4.0 * gl * (1.0 - gl));
        gl_FragColor = vec4(clamp(d, 0.0, 1.0), 1.0);
      }`, {
      tAO: { value: null }, ao: { value: 0 },
      tS: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null },
      exposure: { value: 1 }, bloom: { value: 0.6 }, vig: { value: 0.25 }, sat: { value: 1.05 }, con: { value: 1 }, aces: { value: 0 }, fade: { value: 0 }, fail: { value: 0 }, fadeCol: { value: new THREE.Color(1, 1, 1) },
      px: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, grade: { value: 0 }, gradeS: { value: new THREE.Color(1, 1, 1) }, gradeL: { value: new THREE.Color(1, 1, 1) },
      leak: { value: 0 }, leakC: { value: new THREE.Color(1, 1, 1) }, leakD: { value: new THREE.Vector3(1, 0, 0) }, grain: { value: 0 },
    });
    // The finished picture put on the screen. A phone's screen has three times as many dots each way as it has room to work
    // out, so the picture is made smaller and enlarged here; smooth enlarging alone looks soft, so the crispness of its edges
    // is put back, as far as the four neighbours allow (no halos). k < 1 lays a kept picture over the one on the screen
    this.up = this.pass(`uniform sampler2D t; uniform vec2 px, fit; uniform float sharp, k; varying vec2 vUv;
      void main(){ vec2 uv = (vUv - 0.5) * fit + 0.5; vec3 c = texture2D(t, uv).rgb;
        if (sharp > 0.001) {
          vec3 n = texture2D(t, uv + vec2(0.0, px.y)).rgb, s = texture2D(t, uv - vec2(0.0, px.y)).rgb, e = texture2D(t, uv + vec2(px.x, 0.0)).rgb, w = texture2D(t, uv - vec2(px.x, 0.0)).rgb;
          vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
          vec3 a = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 1e-3), 0.0, 1.0)) * (-0.2 * sharp);
          c = clamp((c + (n + s + e + w) * a) / (1.0 + 4.0 * a), lo, hi); }
        gl_FragColor = vec4(c, k); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, fit: { value: new THREE.Vector2(1, 1) }, sharp: { value: 0 }, k: { value: 1 } });
    Object.assign(this.up.s.children[0].material, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.out = { w: 1, h: 1 }; this.ldr = null; this.kept = null;
    this.rts = []; this.useAO = true;            // (useAO false, before resize: no contact shade on this device)
  }
  pass(fs, uniforms) {
    const m = new THREE.ShaderMaterial({ vertexShader: FS_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    const s = new THREE.Scene(); const mesh = new THREE.Mesh(this.geo, m); mesh.frustumCulled = false; s.add(mesh);
    return { s, u: uniforms };
  }
  // w, h: the picture that is worked out; ow, oh: the screen's own dots, when it has more
  resize(w, h, ow = w, oh = h) {
    this.out = { w: ow, h: oh }; if (this.scene && this.W === w && this.H === h && !!this.ao === this.useAO && !!this.ldr === (ow > w * 1.02)) return;
    for (const r of this.rts) r.dispose();
    const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a), Math.max(1, b), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.W = w; this.H = h;
    // (the depth is only read by the contact shade: without it, it need not leave the graphics card's working memory at all)
    const ao = this.useAO; this.scene = mk(w, h, { depthBuffer: true, samples: 4, resolveDepthBuffer: ao }); if (ao) this.scene.depthTexture = new THREE.DepthTexture(Math.max(1, w), Math.max(1, h));
    this.ao = ao ? mk(w >> 1, h >> 1, { type: THREE.UnsignedByteType }) : null; this.aot = ao ? mk(w >> 1, h >> 1, { type: THREE.UnsignedByteType }) : null;
    this.b2 = mk(w >> 1, h >> 1); this.b2t = mk(w >> 1, h >> 1); this.b4 = mk(w >> 2, h >> 2);
    this.b8 = mk(w >> 3, h >> 3); this.b8t = mk(w >> 3, h >> 3); this.b16 = mk(w >> 4, h >> 4); this.b16t = mk(w >> 4, h >> 4);
    this.ldr = ow > w * 1.02 ? mk(w, h, { type: THREE.UnsignedByteType }) : null;
    this.rts = [...(this.ldr ? [this.ldr] : []), this.scene, ...(ao ? [this.scene.depthTexture, this.ao, this.aot] : []), this.b2, this.b2t, this.b4, this.b8, this.b8t, this.b16, this.b16t];
  }
  run(p, target) { this.r.setRenderTarget(target); this.r.render(p.s, this.cam); }
  blur(src, tmp, sigma) {
    const u = this.blurP.u; sigma = Math.max(0.6, Math.min(sigma, 5.5));
    if (this.sig !== sigma) {
      this.sig = sigma; const R = Math.min(14, Math.ceil(sigma * 2.5)), w = (x) => x > R ? 0 : Math.exp(-0.5 * x * x / (sigma * sigma)), K = u.kw.value; let sum = 1;
      for (let x = 1; x <= R; x++) sum += 2 * w(x);
      K[0].set(0, 1 / sum); let n = 1; for (let x = 1; x <= R; x += 2) { const a = w(x), b = w(x + 1); K[n++].set(x + b / (a + b), (a + b) / sum); } u.n.value = n;
    }
    u.t.value = src.texture; u.dir.value.set(1 / src.width, 0); this.run(this.blurP, tmp);
    u.t.value = tmp.texture; u.dir.value.set(0, 1 / src.height); this.run(this.blurP, src);
  }
  render(scene, camera, look) {
    const r = this.r;
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    const s = Math.max(this.W, this.H) / 1920;
    this.bright.u.t.value = this.scene.texture; this.bright.u.px.value.set(1 / this.W, 1 / this.H); this.bright.u.thr.value = look.thr ?? 1.0;
    this.run(this.bright, this.b2);
    for (const [a, b] of [[this.b2, this.b4], [this.b4, this.b8], [this.b8, this.b16]]) {
      this.down.u.t.value = a.texture; this.down.u.px.value.set(1 / a.width, 1 / a.height); this.run(this.down, b);
    }
    this.blur(this.b2, this.b2t, 5 * s / 2); this.blur(this.b8, this.b8t, 20 * s / 8); this.blur(this.b16, this.b16t, 56 * s / 16);
    const aoK = !this.useAO ? 0 : (look.ao ?? 0.7) * (camera.isPerspectiveCamera ? 1 : 0);
    if (aoK > 0.001) { const a = this.aoP.u; a.tD.value = this.scene.depthTexture; a.px.value.set(1 / this.ao.width, 1 / this.ao.height); a.near.value = camera.near; a.far.value = camera.far; a.p11.value = camera.projectionMatrix.elements[5];
      this.run(this.aoP, this.ao); this.blur(this.ao, this.aot, 1.3); }
    this.final.u.tAO.value = this.ao ? this.ao.texture : null; this.final.u.ao.value = aoK;
    const u = this.final.u;
    u.tS.value = this.scene.texture; u.tB1.value = this.b2.texture; u.tB2.value = this.b8.texture; u.tB3.value = this.b16.texture;
    for (const k of ['exposure', 'bloom', 'vig', 'sat', 'con', 'aces', 'fade', 'fail', 'grade', 'leak', 'grain']) if (look[k] !== undefined) u[k].value = look[k];
    for (const k of ['fadeCol', 'gradeS', 'gradeL', 'leakC', 'leakD']) if (look[k]) u[k].value.copy(look[k]);
    u.px.value.set(1 / this.W, 1 / this.H);
    this.run(this.final, this.ldr); if (this.ldr) this.show(this.ldr);
  }
  show(rt, k = 1) {
    const u = this.up.u, a = (this.out.w / this.out.h) / (rt.width / rt.height); u.fit.value.set(Math.min(1, a), Math.min(1, 1 / a));       // (the phone was turned since: the middle of it)
    u.t.value = rt.texture; u.px.value.set(1 / rt.width, 1 / rt.height); u.sharp.value = Math.min(1, Math.max(0, (this.out.w / rt.width - 1) / 0.35)); u.k.value = k;
    const c = this.r.autoClear; this.r.autoClear = k >= 1; this.run(this.up, null); this.r.autoClear = c;
  }
  // keep the picture that is on the screen: after a fall it stays there, whatever becomes of the world behind it
  keep() {
    if (!this.kept || this.kept.width !== this.W || this.kept.height !== this.H) { this.drop(); this.kept = new THREE.WebGLRenderTarget(this.W, this.H, { depthBuffer: false }); }
    this.run(this.final, this.kept); this.r.setRenderTarget(null);
  }
  drop() { if (this.kept) { this.kept.dispose(); this.kept = null; } }
  // the finished picture once more, small, into a target of your own (engine/guide.js looks at the ground in it)
  copy(target) { this.run(this.final, target); this.r.setRenderTarget(null); }
}
