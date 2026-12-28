// 龍・火の粉・光の輪を描く舞台。画面のピクセルと同じ座標（左上が 0,0）で指示できる。
import * as THREE from "./three.js?v=c7f18ad";

// 光の足し算。透明な画面に重ねるので、色だけ足して透明度は書かない（書くと黒い粒や板になる）
const LIGHT = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const loader = new THREE.TextureLoader();
const tex = {};
export function loadTextures() {
  const one = (n, wrap) => new Promise((ok) => loader.load(`img/${n}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; tex[n] = t; ok(); }, undefined, () => ok()));
  return Promise.all([one("dragon-head"), one("dragon-body", true), one("dragon-tail"), one("dragon-leg")]);
}
export const COLORS = {
  kuro: { tint: [1.0, 0.72, 0.25], amt: 0.0, glow: [1.0, 0.62, 0.16] },
  guren: { tint: [1.0, 0.1, 0.07], amt: 0.95, glow: [1.0, 0.2, 0.08] },
  soukai: { tint: [0.16, 0.45, 1.0], amt: 0.85, glow: [0.15, 0.5, 1.0] },
  hakugin: { tint: [0.95, 0.97, 1.0], amt: 0.9, glow: [0.75, 0.85, 1.0] },
  jade: { tint: [0.1, 0.85, 0.4], amt: 0.85, glow: [0.15, 1.0, 0.45] },
  gold: { tint: [1.0, 0.75, 0.2], amt: 0.8, glow: [1.0, 0.7, 0.2] },
};
const VS = "varying vec2 vUv; attribute float f; varying float vF; void main(){ vUv=uv; vF=f; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }";
const FS = `uniform sampler2D map; uniform vec3 tint; uniform float amt, time, alpha, dark; varying vec2 vUv; varying float vF;
void main(){ vec4 c=texture2D(map,vUv); float l=dot(c.rgb,vec3(.3,.59,.11)); float gold=smoothstep(.12,.4,c.r-c.b);
 vec3 col=mix(c.rgb, tint*(l*1.7+.05)+c.rgb*.12, amt*(1.-gold*.45));
 float s=pow(max(0.,sin(vF*16.-time*7.)),18.); col+=vec3(1.,.78,.36)*s*(.10+gold*.55);
 col*=dark; gl_FragColor=vec4(col, c.a*alpha); if(gl_FragColor.a<.01) discard;
 #include <colorspace_fragment>
}`;
const GF = "uniform vec3 glow; uniform float alpha; varying vec2 vUv; varying float vF; void main(){ float d=abs(vUv.y-.5)*2.; float a=pow(max(0.,1.-d),2.2)*alpha*(1.-vF*.7); gl_FragColor=vec4(glow*a,a); }";
const mat = (map, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: map }, tint: { value: new THREE.Vector3() }, amt: { value: 0 }, time: { value: 0 }, alpha: { value: 1 }, dark: { value: 1 }, ...extra } });

/** 長さではかる道。pts: [{x,y,z}]（画面の座標・z は手前がプラス） */
export function makePath(pts, n = 260) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, -p.y, p.z || 0)), false, "centripetal"), a = c.getSpacedPoints(n), len = c.getLength(), st = len / n;
  return { len, at(s, o) { const q = s / st; if (q <= 0) { const d = a[0], e = a[1]; o.set(d.x + (d.x - e.x) * -q, d.y + (d.y - e.y) * -q, d.z); return o; } if (q >= n) { const d = a[n], e = a[n - 1], r = q - n; o.set(d.x + (d.x - e.x) * r, d.y + (d.y - e.y) * r, d.z); return o; } const i = q | 0; return o.lerpVectors(a[i], a[i + 1], q - i); } };
}
/** 卓の下をぐるぐる泳ぐ、終わりのない道（角の丸い四角） */
export function loopPath(cx, cy, r, phase = 0, sq = 0.35) { return { len: Infinity, at(s, o) { const a = s / r + phase, c = Math.cos(a), n = Math.sin(a), k = 1 + sq * Math.pow(Math.abs(Math.sin(2 * a)), 2) * 0.5; o.set(cx + c * r * k, -(cy + n * r * k), 0); return o; } }; }

const SEG = 84, TAIL = 16, P = Array.from({ length: SEG + 1 }, () => new THREE.Vector3()), T = new THREE.Vector3();
export class Dragon {
  constructor(st, { who = "kuro", size = 40, path, speed = 900, up = 1, alpha = 1, dark = 1, long = 15, glow = 0.5, wave = 0.5, order = 0 }) {
    Object.assign(this, { st, size, path, speed, up, alpha, long, wave, glowA: glow, s: 0, t: 0, dead: false });
    const g = (this.g = new THREE.Group()), C = COLORS[who] || COLORS.kuro; this.C = C;
    const strip = (from, to, material) => { const n = to - from, b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); b.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((n + 1) * 4), 2)); b.setAttribute("f", new THREE.BufferAttribute(new Float32Array((n + 1) * 2), 1)); const ix = []; for (let i = n - 1; i >= 0; i--) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } b.setIndex(ix); const m = new THREE.Mesh(b, material); m.frustumCulled = false; m.from = from; m.n = n; return m; };
    const quad = (map) => { const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)); b.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); b.setAttribute("f", new THREE.BufferAttribute(new Float32Array(4), 1)); b.setIndex([0, 1, 2, 1, 3, 2]); const m = new THREE.Mesh(b, mat(map)); m.frustumCulled = false; return m; };
    this.glow = strip(0, SEG, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: GF, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...LIGHT, uniforms: { glow: { value: new THREE.Vector3(...C.glow) }, alpha: { value: glow } } }));
    this.far = [quad(tex["dragon-leg"]), quad(tex["dragon-leg"])]; this.near = [quad(tex["dragon-leg"]), quad(tex["dragon-leg"])];
    this.tail = strip(SEG - TAIL, SEG, mat(tex["dragon-tail"])); this.body = strip(0, SEG - TAIL + 1, mat(tex["dragon-body"])); this.head = quad(tex["dragon-head"]);
    this.parts = [this.glow, ...this.far, this.tail, this.body, ...this.near, this.head];
    this.parts.forEach((m, i) => { m.renderOrder = order * 20 + i; g.add(m); if (m !== this.glow) { m.material.uniforms.tint.value.set(...C.tint); m.material.uniforms.amt.value = C.amt; m.material.uniforms.dark.value = dark * (this.far.includes(m) ? 0.45 : 1); } });
    st.scene.add(g); st.items.add(this); this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(1, 0, 0);
  }
  width(f) { const a = f < 0.25 ? 0.96 + f * 0.7 : 1.135 - Math.pow((f - 0.25) / 0.75, 1.5) * 0.78; return this.size * a; }
  step(dt) {
    this.t += dt; this.s += this.speed * dt; const L = this.size * this.long, h = L / SEG;
    for (let i = 0; i <= SEG; i++) { this.path.at(this.s - i * h, P[i]); }
    // くねり（道に直角にゆれる。頭の近くは小さく）
    const base = P.map((p) => [p.x, p.y]);
    for (let i = 0; i <= SEG; i++) { const a = base[Math.max(0, i - 1)], b = base[Math.min(SEG, i + 1)], dx = a[0] - b[0], dy = a[1] - b[1], q = Math.hypot(dx, dy) || 1, w = Math.sin(i * 0.2 - this.t * 7) * this.size * this.wave * Math.min(1, i / 14); P[i].x += (-dy / q) * w; P[i].y += (dx / q) * w; }
    const fill = (m, wf, uvf, e = 1) => { const p = m.geometry.attributes.position.array, u = m.geometry.attributes.uv.array, fa = m.geometry.attributes.f.array; for (let j = 0; j <= m.n; j++) { const i = m.from + j, a = P[Math.max(0, i - e)], b = P[Math.min(SEG, i + e)], c = P[Math.min(SEG, i)]; const dx = a.x - b.x, dy = a.y - b.y, q = Math.hypot(dx, dy) || 1, w = (wf(i / SEG, i) / 2) * this.up, nx = (-dy / q) * w, ny = (dx / q) * w; p.set([c.x - nx, c.y - ny, c.z, c.x + nx, c.y + ny, c.z], j * 6); const x = uvf(i, j); u.set([x, 0, x, 1], j * 4); fa[j * 2] = fa[j * 2 + 1] = i / SEG; } for (const k of ["position", "uv", "f"]) m.geometry.attributes[k].needsUpdate = true; };
    const tl = this.size * 1.146 * 3.4, end = this.width((SEG - TAIL) / SEG);
    fill(this.body, (f) => this.width(f) * 1.146, (i) => (i * h) / tl);
    fill(this.tail, () => end * 1.46, (i, j) => 1 - j / TAIL);
    fill(this.glow, (f) => this.width(f) * 2.7, () => 0, 6);
    // 頭: 首の切り口（絵の中の 40/1024, 460/683）を胴の先に合わせる
    const at = (m, i, ax, ay, w, hh, rot, sh = 0) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(SEG, i + 3)], c = P[i], an = Math.atan2(a.y - b.y, a.x - b.x) + rot * this.up, cs = Math.cos(an), sn = Math.sin(an), o = m.geometry.attributes.position.array, U = this.up; let k = 0; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = (u - ax) * w, y = ((v - ay) * hh + sh) * U; o[k++] = c.x + x * cs - y * sn; o[k++] = c.y + x * sn + y * cs; o[k++] = c.z; } m.geometry.attributes.position.needsUpdate = true; return an; };
    const hw = this.size * 3.45; this.headAng = at(this.head, 1, 0.075, 1 - 0.675, hw, hw * 0.667, Math.sin(this.t * 5) * 0.05 - 0.02);
    const lg = this.size * 1.7, sw = Math.sin(this.t * 6);
    [[this.near[0], 13, sw], [this.near[1], 44, -sw], [this.far[0], 16, -sw], [this.far[1], 47, sw]].forEach(([m, i, r]) => at(m, i, 0.12, 0.93, lg, lg, r * 0.22 + 0.1, -this.size * 0.12));
    this.pos.copy(P[0]); this.mouth = { x: P[0].x + Math.cos(this.headAng) * hw * 0.62, y: P[0].y + Math.sin(this.headAng) * hw * 0.62 }; this.dir.set(Math.cos(this.headAng), Math.sin(this.headAng), 0);
    for (const m of this.parts) { const u = m.material.uniforms; if (u.time) u.time.value = this.t; u.alpha.value = m === this.glow ? this.glowA * this.alpha : this.alpha; }
    if (this.each) this.each(dt);
    if (this.path.len !== Infinity && this.s - L > this.path.len * 1.02) this.remove();
  }
  remove() { if (this.dead) return; this.dead = true; this.st.scene.remove(this.g); this.st.items.delete(this); for (const m of this.parts) { m.geometry.dispose(); m.material.dispose(); } this.done && this.done(); }
}

const MAXP = 1400;
export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.items = new Set(); this.rings = []; this.ok = false;
    try { this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" }); } catch { return; }
    this.ok = true; this.r.setClearColor(0, 0); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, 10, 6000);
    const g = new THREE.BufferGeometry(); this.pp = new Float32Array(MAXP * 3); this.pc = new Float32Array(MAXP * 3); this.ps = new Float32Array(MAXP); this.q = []; for (const [k, a, n] of [["position", this.pp, 3], ["color", this.pc, 3], ["size", this.ps, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, ...LIGHT, uniforms: { px: { value: 1 } }, vertexShader: "attribute float size; attribute vec3 color; varying vec3 c; uniform float px; void main(){ c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size*px; }", fragmentShader: "varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),1.8); gl_FragColor=vec4(c*a,a); }" }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 900; this.scene.add(this.pts); this.resize(); this.last = 0; this.running = false; this.rate = 1;
    this.tick = this.tick.bind(this);
  }
  resize() { if (!this.ok) return; const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1); this.w = w; this.h = h; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; const z = h / 2 / Math.tan((20 * Math.PI) / 180); this.cam.position.set(w / 2, -h / 2, z); this.cam.far = z * 3; this.cam.lookAt(w / 2, -h / 2, 0); this.cam.updateProjectionMatrix(); this.pts.material.uniforms.px.value = d; }
  wake() { if (this.ok && !this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.tick); } }
  tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000) * this.rate; this.last = now;
    for (const d of [...this.items]) d.step(dt);
    if (this.every) this.every(dt);
    this.stepP(dt); this.stepR(dt); this.r.render(this.scene, this.cam);
    if (this.items.size || this.q.length || this.rings.length || this.every) requestAnimationFrame(this.tick); else { this.running = false; this.r.clear(); }
  }
  spark(x, y, vx, vy, life, size, col, g = 0, drag = 1.5) { if (this.q.length < MAXP) this.q.push({ x, y, vx, vy, l: life, m: life, s: size, c: col, g, d: drag }); }
  /** 火花（x,y は画面の座標） */
  burst(x, y, { n = 90, col = [1, 0.65, 0.2], power = 520, size = 16, up = 0 } = {}) { this.wake(); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = power * (0.15 + Math.random() ** 1.6); const w = Math.random() < 0.25 ? [1, 0.95, 0.8] : col; this.spark(x, -y, Math.cos(a) * v, Math.sin(a) * v + up, 0.4 + Math.random() * 0.8, size * (0.4 + Math.random()), w, 320, 2.4); } }
  ring(x, y, { r = 260, col = [1, 0.75, 0.3], life = 0.55 } = {}) {
    if (!this.ok) return; this.wake();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, ...LIGHT, uniforms: { k: { value: 0 }, c: { value: new THREE.Vector3(...col) } }, vertexShader: "varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform float k; uniform vec3 c; varying vec2 v; void main(){ float d=length(v), a=(smoothstep(k-.13,k,d)*(1.-smoothstep(k,k+.025,d))*.55+pow(max(0.,1.-d*1.3),3.)*(1.-k)*1.1)*(1.-k); gl_FragColor=vec4(c*a,a); }" }));
    m.position.set(x, -y, 0); m.scale.setScalar(r); m.renderOrder = 800; this.scene.add(m); this.rings.push({ m, t: 0, life });
  }
  stepR(dt) { this.rings = this.rings.filter((q) => { q.t += dt / q.life; if (q.t >= 1) { this.scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); return false; } q.m.material.uniforms.k.value = 1 - (1 - q.t) ** 2.4; return true; }); }
  stepP(dt) {
    const Q = this.q; let n = 0;
    for (let i = 0; i < Q.length; i++) { const p = Q[i]; p.l -= dt; if (p.l <= 0) continue; const k = Math.exp(-p.d * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const a = Math.min(1, (p.l / p.m) * 1.6); this.pp[n * 3] = p.x; this.pp[n * 3 + 1] = p.y; this.pp[n * 3 + 2] = 0; this.pc[n * 3] = p.c[0] * a; this.pc[n * 3 + 1] = p.c[1] * a * a; this.pc[n * 3 + 2] = p.c[2] * a * a; this.ps[n] = p.s * (0.5 + a * 0.5); Q[n++] = p; }
    Q.length = n; const g = this.pts.geometry; g.setDrawRange(0, n); for (const k of ["position", "color", "size"]) g.attributes[k].needsUpdate = true;
  }
  /** 口から火を吐く（dragon.each の中で呼ぶ） */
  breath(d, dt, col, power = 1) { const n = Math.round(260 * dt * power); for (let i = 0; i < n; i++) { const a = Math.atan2(d.dir.y, d.dir.x) + (Math.random() - 0.5) * 0.5, v = d.speed + 500 + Math.random() * 500; this.spark(d.mouth.x, d.mouth.y, Math.cos(a) * v, Math.sin(a) * v, 0.25 + Math.random() * 0.4, d.size * (0.5 + Math.random() * 0.9), Math.random() < 0.3 ? [1, 0.9, 0.55] : col, -120, 3); } }
  trail(d, dt, col, k = 1) { const n = Math.random() < 90 * dt * k ? 2 : 0; for (let i = 0; i < n; i++) { const j = (Math.random() * SEG) | 0; T.copy(d.pos); d.path.at(d.s - (j / SEG) * d.size * d.long, T); this.spark(T.x + (Math.random() - 0.5) * d.size, T.y + (Math.random() - 0.5) * d.size, (Math.random() - 0.5) * 60, 20 + Math.random() * 60, 0.6 + Math.random() * 0.9, 5 + Math.random() * 7, col, -40, 0.8); } }
}
