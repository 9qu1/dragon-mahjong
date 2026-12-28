// 演出の進行。できごとに合わせて、龍・文字・絵・音を順に出す。
import { Stage, Dragon, makePath, loopPath, loadTextures, COLORS } from "../fx/stage.js?v=e76fa69";
import { rankOf } from "../engine/score.js?v=e76fa69";
import { play } from "./sound.js?v=e76fa69";
import { sleep, yen, mini } from "./view.js?v=e76fa69";
const $ = (s) => document.querySelector(s);
const ART = [["四暗刻", "suuankou"], ["国士", "kokushi"], ["大三元", "sangen"], ["字一色", "tsuuiisou"], ["緑一色", "ryuuiisou"], ["清老頭", "chinroutou"], ["九蓮", "chuuren"], ["四喜", "suushi"], ["四槓子", "suukantsu"], ["天和", "tenhou"], ["地和", "tenhou"]];
const artOf = (n) => ART.find(([k]) => n.includes(k))?.[1];
const WORD = { ron: "ロン", tsumo: "ツモ", riichi: "リーチ" }, CALL = { pon: "ポン", chi: "チー", kan: "カン", kita: "北" };

export class Director {
  constructor(view, who) { this.v = view; this.who = who; this.under = new Stage($("#fx0")); this.over = new Stage($("#fx1")); this.pets = [null, null, null, null]; this.pace = 1; this.skip = false; this.seen = new Set(); }
  async load() { await loadTextures(); this.ready = this.over.ok; }
  resize() { this.under.resize(); this.over.resize(); this.pets.forEach((d, s) => d && this.pet(s, d.n)); }
  clear() { for (const st of [this.under, this.over]) for (const d of [...st.items]) d.remove(); this.pets = [null, null, null, null]; $("#cut").className = ""; $("#over").innerHTML = ""; }
  wait(ms) { return sleep(ms * this.pace); }
  col(seat) { return COLORS[this.who[seat].id].glow; }
  /** 龍化した人の龍が、卓の中を泳ぎつづける。アガるほど大きくなる */
  pet(seat, n) {
    if (!this.ready) return; const L = this.v.L, old = this.pets[seat], size = L.T * (0.026 + Math.min(12, n) * 0.0022), r = L.T * (0.2 + 0.068 * this.v.rel(seat));
    const d = new Dragon(this.under, { who: this.who[seat].id, size, path: loopPath(L.cx, L.cy, r), speed: L.T * (0.13 + Math.min(12, n) * 0.012), up: 1, alpha: 0.85, dark: 0.8, long: 15, glow: 0.5, wave: 0.35, order: seat });
    d.s = old ? old.s : this.v.rel(seat) * r * 1.6; d.n = n; if (old) old.remove(); this.pets[seat] = d; this.under.wake();
  }
  petGone(seat) { this.pets[seat]?.remove(); this.pets[seat] = null; }
  shake(k = 1) { const t = $("#app"); t.style.setProperty("--k", k); t.classList.remove("shake"); void t.offsetWidth; t.classList.add("shake"); }
  flash(c = "255,200,90", a = 0.7) { const f = $("#flash"); f.style.background = `rgba(${c},${a})`; f.classList.remove("go"); void f.offsetWidth; f.classList.add("go"); }
  /** 龍が from の席から出て、target（席の並び）へ飛びかかる。当たった瞬間に終わる Promise */
  strike(from, target, { power = 1, dur = 1 } = {}) {
    const L = this.v.L, C = { x: L.cx, y: L.cy }, M = Math.min(L.W, L.H), size = M * (0.05 + 0.03 * power), who = this.who[from].id, col = this.col(from), A = this.v.seatAt(from, 0.45), out = (p, k) => ({ x: C.x + (p.x - C.x) * k, y: C.y + (p.y - C.y) * k });
    if (!this.ready) return this.wait(300);
    const hits = target.map((s) => this.v.plateAt(s)); let pts, B, up;
    if (target.length === 1) {
      B = hits[0]; const dx = B.x - A.x, dy = B.y - A.y, q = Math.hypot(dx, dy) || 1, bend = M * 0.2, nx = -dy / q, ny = dx / q, far = Math.max(L.W, L.H) * 0.9 + size * 16;
      pts = [out(A, 2.6), out(A, 1.25), { x: A.x + dx * 0.4 + nx * bend, y: A.y + dy * 0.4 + ny * bend, z: M * 0.32 }, { ...B, z: M * 0.12 }, { x: B.x + (dx / q) * far * 0.35 - nx * bend, y: B.y + (dy / q) * far * 0.35 - ny * bend }, { x: B.x + (dx / q) * far, y: B.y + (dy / q) * far }]; up = dx < 0 ? -1 : 1;
    } else {
      const a0 = Math.atan2(A.y - C.y, A.x - C.x), R = L.T * 0.36; pts = [out(A, 2.8), out(A, 1.3)]; for (let i = 1; i <= 9; i++) { const a = a0 + i * 0.75; pts.push({ x: C.x + Math.cos(a) * R, y: C.y + Math.sin(a) * R, z: M * 0.05 * i * 0.6 }); }
      B = pts.at(-1); pts.push({ x: C.x, y: C.y - L.H * 0.35, z: M * 0.5 }, { x: C.x + L.W * 0.2, y: -L.H * 1.4, z: M * 0.6 }); up = 1;
    }
    const path = makePath(pts), t = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, lerpVectors(a, b, k) { return this.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 0); } };
    let hit = 0, bd = 1e9; for (let s = 0; s < path.len; s += path.len / 200) { path.at(s, t); const d = Math.hypot(t.x - B.x, -t.y - B.y); if (d < bd - 0.5) { bd = d; hit = s; } }
    const d = new Dragon(this.over, { who, size, path, speed: hit / (0.75 * dur * this.pace), up, glow: 0.75, long: 15 }); this.over.wake();
    return new Promise((ok) => {
      let done = false; const fin = () => { if (done) return; done = true; hits.forEach((h, i) => { this.over.burst(h.x, h.y, { n: 70 + 60 * power, col, power: 380 + 260 * power, size: 12 + 8 * power }); this.over.ring(h.x, h.y, { r: M * (0.28 + 0.12 * power), col }); }); this.shake(0.5 + power * 0.6); ok(); };
      d.each = (dt) => { this.over.trail(d, dt, col, power); if (power > 0.6 && d.s > hit * 0.45 && d.s < hit * 1.05) this.over.breath(d, dt, col, power); if (d.s >= hit) fin(); if (d.s > hit) d.speed = Math.max(d.speed, path.len / 1.3); };
      d.done = fin; setTimeout(fin, 2600);
    });
  }
  word(seat, key, cls = "") { const q = this.v.seatAt(seat, 0.25), e = document.createElement("div"); e.className = "word " + cls + " c-" + this.who[seat].id; e.style.left = q.x + "px"; e.style.top = q.y + "px"; e.innerHTML = WORD[key] ? `<img src="img/w-${key}.webp" alt="${WORD[key]}">` : `<b>${CALL[key]}</b>`; $("#over").append(e); setTimeout(() => e.remove(), 1200); }
  say(seat, k, o) { play(`v/${this.who[seat].id}-${k}`, { gain: 1.1, ...o }); }
  async call(seat, k) { play("call", { gain: 0.8 }); this.say(seat, k); this.word(seat, k, "small"); await this.wait(420); }
  async riichi(seat, dbl) { play("riichi", { gain: 0.8 }); this.say(seat, "riichi", { delay: 0.15 }); this.word(seat, "riichi"); const q = this.v.seatAt(seat, 0.3), c = COLORS.soukai.glow; this.over.ok && (this.over.ring(q.x, q.y, { r: 220, col: [0.5, 0.75, 1] }), this.over.burst(q.x, q.y, { n: 60, col: c, power: 360 })); await this.wait(850); }

  /** アガり。長さは、はじめて・役満・自分のときほど長い */
  async win(e, me) {
    const r = e.result, ym = r.yakuman || (r.han >= 13 ? 1 : 0), first = e.first, mine = e.seat === me, tsumo = e.from === null, k = tsumo ? "tsumo" : "ron", key = this.artKey(r);
    const fresh = ym && !this.seen.has(e.seat + key), big = ym ? 1 + Math.min(1.2, (r.yakuman - 1) * 0.5) : r.han >= 8 ? 0.65 : r.han >= 6 ? 0.45 : 0.25;
    this.word(e.seat, k, first || ym ? "" : "mid"); this.say(e.seat, k);
    if (first || ym) play(k, { gain: 0.95 }); else play("chain", { gain: 0.8, rate: Math.min(1.5, 0.9 + e.count * 0.04) });
    await this.wait(first || fresh ? 420 : 160);
    if (fresh) { this.seen.add(e.seat + key); await this.cut(e, key, mine || first ? 1 : 0.62); }
    const alive = e.pay.map((p, s) => (p < 0 ? s : -1)).filter((s) => s >= 0);
    await this.strike(e.seat, tsumo ? (alive.length ? alive : this.who.map((_, s) => s).filter((s) => s !== e.seat)) : [e.from], { power: big + Math.min(0.4, e.count * 0.03), dur: first || fresh ? 1 : ym ? 0.72 : 0.6 });
    if (ym) this.flash(this.col(e.seat).map((x) => (x * 255) | 0).join(), 0.5);
    if (e.ura) this.v.setUra(e.ura); this.v.setPoints(e.points, e.pay); this.v.setCount(e.seat, e.count, ""); this.pet(e.seat, e.count);
    if (!fresh) this.card(e); await this.wait(first ? 1150 : fresh ? 700 : 560);
  }
  artKey(r) { const ys = r.list.filter((y) => y.ym); if (ys.length > 1 && r.yakuman > 1) return "ryuou"; if (r.yakuman) return artOf(ys[0].name) || "ryuou"; return "kazoe"; }
  /** 役と点の札 */
  card(e) {
    const q = this.v.seatAt(e.seat, 0.2), r = e.result, d = document.createElement("div"); d.className = "card" + (e.first ? " first" : "") + (r.yakuman || r.han >= 13 ? " ym" : ""); d.style.left = Math.max(120, Math.min(this.v.L.W - 120, q.x)) + "px"; d.style.top = q.y + "px";
    const ys = r.list.map((y) => `${y.name}${y.han > 1 && /ドラ|龍/.test(y.name) ? y.han : ""}`);
    d.innerHTML = `${e.first ? '<img src="img/w-ryuka.webp" alt="龍化">' : `<em>${e.count}連龍</em>`}<p>${ys.slice(0, 7).join("・")}${ys.length > 7 ? " ほか" : ""}</p>${e.ura ? `<p class="ura">裏ドラ ${e.ura.map((k) => mini(k)).join("")}</p>` : ""}<strong>${rankOf(r)} <b>${yen(r.points)}</b></strong>`; $("#over").append(d); setTimeout(() => d.remove(), (e.first ? 1700 : 1000) * this.pace);
  }
  /** 役満の絵。押すと先へ進む */
  async cut(e, key, len) {
    $("#over").querySelectorAll(".word").forEach((x) => x.remove()); const r = e.result, c = $("#cut"), ys = r.list.filter((y) => y.ym).map((y) => y.name), name = r.yakuman ? (ys.length > 1 ? rankOf(r) : ys[0]) : "数え役満", sub = r.yakuman ? (ys.length > 1 ? ys.join("・") : rankOf(r)) : `${r.han}翻`;
    c.style.setProperty("--art", `url(../img/y-${key}.webp)`); c.style.setProperty("--g", this.col(e.seat).map((x) => (x * 255) | 0).join());
    c.innerHTML = `<div class="art"></div><div class="band"></div><img class="face" src="img/face-${this.who[e.seat].id}.webp" alt=""><h2 class="n${[...name].length}">${[...name].map((x, i) => `<span style="--i:${i}">${x}</span>`).join("")}</h2><p>${sub}</p><strong>${yen(r.points)}<small>点</small></strong>`;
    play("yakuman", { gain: 1 }); play(`v/y-${key === "ryuou" ? "yakuman" : key}`, { delay: 0.75, gain: 1.15 });
    c.className = "on"; this.skip = false; const all = 2900 * len * this.pace, t0 = performance.now(), end = () => (this.skip = true); c.onclick = end;
    const L = this.v.L; setTimeout(() => { if (c.classList.contains("on") && this.over.ok) { this.shake(1.3); this.over.burst(L.W / 2, L.H * 0.5, { n: 240, power: 1100, size: 22, col: this.col(e.seat) }); this.over.ring(L.W / 2, L.H * 0.5, { r: Math.max(L.W, L.H) * 0.7, life: 0.8, col: [0.45, 0.3, 0.1] }); } }, 900 * Math.min(1, this.pace * len * 1.2));
    while (performance.now() - t0 < all && !this.skip) await sleep(40);
    c.classList.add("bye"); await sleep(220); c.className = ""; c.onclick = null;
  }
  async out(seat) { const q = this.v.plateAt(seat); play("out"); this.petGone(seat); this.over.ok && (this.over.burst(q.x, q.y, { n: 160, col: [1, 0.25, 0.1], power: 620, size: 18 }), this.over.ring(q.x, q.y, { r: 300, col: [1, 0.3, 0.1] })); this.v.pop(seat, "撃沈", "sunk"); this.shake(1); await this.wait(900); }
  /** 東風戦・半荘戦の、局の名前 */
  round(name) { if (!name) return this.wait(0); const e = document.createElement("div"); e.className = "round"; e.innerHTML = `<b>${name}</b>`; $("#over").append(e); setTimeout(() => e.remove(), 1500); play("riichi", { gain: 0.35 }); return this.wait(1300); }
  /** 対局のはじめ: 龍が卓を横切る */
  async opening() { play("start", { gain: 0.9 }); if (!this.ready) return this.wait(500); const L = this.v.L, M = Math.min(L.W, L.H), y = L.cy, d = new Dragon(this.over, { who: "kuro", size: M * 0.085, up: 1, glow: 0.7, long: 15, speed: (L.W + M * 1.4) / (0.95 * this.pace), path: makePath([{ x: -M * 0.7, y: y + M * 0.3 }, { x: L.W * 0.15, y: y + M * 0.12, z: 60 }, { x: L.W * 0.5, y: y - M * 0.12, z: 160 }, { x: L.W * 0.85, y: y + M * 0.06, z: 100 }, { x: L.W + M * 0.5, y: y - M * 0.3 }, { x: L.W + M * 1.6, y: y - M * 0.5 }]) }); d.each = (dt) => this.over.trail(d, dt, COLORS.kuro.glow, 1.5); this.over.wake(); await this.wait(1250); }
  /** タイトルの火の粉 */
  embers(on) { this.over.every = on ? () => { if (Math.random() < 0.35) this.over.spark(Math.random() * innerWidth, -innerHeight - 10, (Math.random() - 0.5) * 30, 50 + Math.random() * 80, 4 + Math.random() * 4, 4 + Math.random() * 7, [1, 0.55, 0.15], -10, 0.1); } : null; if (on) this.over.wake(); }
}
