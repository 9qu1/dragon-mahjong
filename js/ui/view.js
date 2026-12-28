// 卓の見た目。できごと（events）を1つずつ受けて、牌の置き場所だけを持つ。点や役の計算はしない。
import { kindOf, DRAGON, sortIds, nameOf } from "../engine/tiles.js?v=73f041e";
import { makeTile, mini, paint } from "./tile-art.js?v=73f041e";
const $ = (s) => document.querySelector(s);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const yen = (n) => n.toLocaleString("ja-JP");
const ANG = [0, -90, 180, 90], long = (n) => { const l = yen(n).length; return "pt" + (l > 10 ? " l11" : l > 9 ? " l10" : l > 8 ? " l9" : ""); }; // 100万点をこえたら、字を小さくして札に収める

export class View {
  constructor(me, who) {
    this.me = me; this.who = who; this.el = new Map(); this.box = $("#tiles"); this.sel = null; this.askNow = null; this.fk = 0;
    addEventListener("resize", () => { this.layout(); this.sync(); this.onResize && this.onResize(); });
    this.box.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") this.hover(e.target.closest(".t")); });
    this.box.addEventListener("pointerup", (e) => this.tap(e.target.closest(".t"), e.pointerType === "mouse"));
    $("#acts").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && this.askNow) this.askNow.pick(b.dataset.k); });
    this.layout();
  }
  /** 席 → 画面の場所（0下・1右・2上・3左）。3人のときは上をあける */
  rel(s) { const n = this.who.length, r = (s - this.me + n) % n; return n === 3 && r === 2 ? 3 : r; }
  layout() {
    const W = innerWidth, H = innerHeight, por = W / H < 0.85, L = (this.L = { W, H, por });
    document.body.classList.toggle("por", por);
    if (por) {
      L.mw = Math.min((W - 10) / 14.8, 46); L.mh = L.mw * 1.4; const low = L.mh + 26, mid = 112;
      L.T = Math.min(W - 4, H - 46 - low - mid); L.cx = W / 2; L.cy = 46 + (H - 46 - low - mid) / 2; L.hy = H - 20 - L.mh / 2;
    } else {
      L.mw = Math.min((W * 0.66) / 14.8, H * 0.088, 64); L.mh = L.mw * 1.4; L.T = H - L.mh - 40; L.cx = W / 2; L.cy = L.T / 2 + 8; L.hy = H - 14 - L.mh / 2;
    }
    L.sw = L.T / 20.5; L.sh = L.sw * 1.4; L.c = 3 * L.sw + 4; L.hw = L.T / 28.5;
    const st = document.documentElement.style; for (const [k, v] of Object.entries({ T: L.T, cx: L.cx, cy: L.cy, c: L.c, sw: L.sw, mh: L.mh, mw: L.mw, hy: L.hy })) st.setProperty("--" + k, v + "px");
    document.querySelectorAll(".plate").forEach((p) => { const q = this.plateAt(+p.dataset.seat); p.style.left = q.x + "px"; p.style.top = q.y + "px"; const r = this.rel(+p.dataset.seat); p.classList.toggle("up", r > 1); p.classList.toggle("lt", r === 0 || r === 3); });
  }
  plateAt(seat) { const L = this.L, r = this.rel(seat), x = 6.75 * L.sw, y = 7.0 * L.sw, s = [[-1, 1], [1, 1], [1, -1], [-1, -1]][r]; return { x: L.cx + s[0] * x, y: L.cy + s[1] * y }; }
  /** 席の前（かけ声や龍の出どころ） */
  seatAt(seat, k = 0.36) { const L = this.L, a = (ANG[this.rel(seat)] * Math.PI) / 180, d = L.T * k; return { x: L.cx - Math.sin(a) * d, y: L.cy + Math.cos(a) * d }; }

  fake() { return -++this.fk; }
  /** 裏向きで持っていた牌が、本当は何だったかわかった（オンラインでは、相手の牌の番号は表になるまで届かない） */
  turnUp(v, id, drawnFirst) {
    if (id < 0 || v.drawn === id || v.hand.includes(id)) return; const hid = v.hand.filter((x) => x < 0); let old;
    if (v.drawn !== null && v.drawn < 0 && (drawnFirst || !hid.length)) { old = v.drawn; v.drawn = id; } else { if (!hid.length) return; old = hid[(Math.random() * hid.length) | 0]; v.hand[v.hand.indexOf(old)] = id; }
    const e = this.el.get(old); if (!e) return; this.el.delete(old); this.el.set(id, e); paint(e, id, this.red, this.dora);
  }
  /** 席のならびと人を決める（オンライン） */
  seatAs(me, who) { this.me = me; this.who = who; }
  /** 札の印（コンピュータ・離席） */
  mark(seat, text) { const e = document.querySelector(`.plate[data-seat="${seat}"] .who`); if (e && e.textContent !== text) e.textContent = text; }
  /** 卓をならべる。はじめだけでなく、途中からでもよい */
  reset(g) {
    const own = (id) => (id < 0 ? this.fake() : id); if (this.askNow) this.cancelAsk(); this.red = g.opt.red; this.dora = [];
    this.box.innerHTML = ""; this.el.clear(); this.sel = null; this.v = g.p.map((p) => ({ hand: p.hand.map(own), drawn: p.drawn === null || g.phase === "start" ? null : own(p.drawn), river: p.river.filter((o) => !o.gone).map((o) => ({ id: o.id, riichi: o.riichi, last: false })), melds: p.melds.map((m) => ({ t: m.t, k: m.k, ids: [...m.ids] })), kita: p.kita.slice(), hot: [], out: p.out, locked: p.locked })); this.left = g.wall.length;
    const names = g.p.map((p) => p); $("#plates").innerHTML = names.map((p) => `<div class="plate p-${this.who[p.seat].id}${p.seat === this.me ? " me" : ""}" data-seat="${p.seat}"><i class="fire"></i><img src="img/face-${this.who[p.seat].id}.webp" alt="">${this.who[p.seat].rank ? `<img class="emb" src="img/rank-${this.who[p.seat].rank}.webp" alt="">` : ""}<div><b class="${this.who[p.seat].name.length > 5 ? "long" : ""}">${this.who[p.seat].name}<small>${"東南西北"[p.wind - 27]}</small><small class="who"></small></b><span class="${long(p.points)}">${yen(p.points)}</span><span class="nuki"></span></div><em class="cnt"></em><span class="hot"></span><u class="tag"></u></div>`).join("");
    this.pts = g.p.map((p) => p.points); this.layout();
    for (const v of this.v) for (const id of [...v.hand, ...v.river.map((o) => o.id), ...v.melds.flatMap((m) => m.ids)]) this.tile(id);
    this.sync(true); this.setDora(g.dora); this.setUra(g.uraOpen ? g.ura : null); g.p.forEach((p) => this.setKita(p.seat)); this.setLeft(g.wall.length); g.p.forEach((p) => p.wins.forEach((w) => this.addHot(p.seat, w.id))); if (g.phase === "act") this.setTurn(g.turn);
    g.p.forEach((p) => { if (p.wins.length || p.riichi) this.setCount(p.seat, p.wins.length, p.riichi && !p.wins.length ? "リーチ" : ""); });
  }
  /** アガった牌を札に並べる（ほかの人の分は危険牌） */
  addHot(seat, id) {
    const v = this.v[seat], k = kindOf(id); if (k === DRAGON || v.hot.includes(k)) return; v.hot.push(k); v.hot.sort((a, b) => a - b);
    const e = document.querySelector(`.plate[data-seat="${seat}"] .hot`); e.innerHTML = `<i>${seat === this.me ? "アガり" : "危険"}</i>` + v.hot.slice(0, 10).map((k) => mini(k)).join("") + (v.hot.length > 10 ? `<i>ほか${v.hot.length - 10}</i>` : "");
  }
  tile(id) { let e = this.el.get(id); if (!e) { e = makeTile(id, this.red, this.dora); this.box.append(e); this.el.set(id, e); const L = this.L; this.put(e, L.cx, L.cy, 0, 0.2, "back"); e.style.opacity = 0; e.getBoundingClientRect(); } return e; }
  put(e, x, y, rot, w, face, z = 1) {
    const o = e._r ?? rot; let d = ((rot - o) % 360 + 540) % 360 - 180; e._r = o + d;
    e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${e._r}deg) scale(${(w / 60).toFixed(4)})`; e.style.zIndex = z; e.classList.toggle("back", face === "back"); e.style.opacity = 1;
  }
  sync(center) {
    if (!this.v) return; const L = this.L;
    this.v.forEach((v, seat) => {
      const r = this.rel(seat), a = (ANG[r] * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a), at = (x, y) => [L.cx + x * cs - y * sn, L.cy + x * sn + y * cs];
      const my = r === 0, w = my ? L.mw : L.hw, mw = my ? L.mw * 0.78 : L.hw, gap = w * 1.0;
      const meldW = v.melds.reduce((s, m) => s + (m.ids.length > 3 ? 3 : 3) * mw + mw * 0.35, 0), n = v.hand.length, total = n * gap + w * 1.25 + meldW;
      let x = -total / 2 + w / 2; const face = my ? "up" : "back";
      const place = (id, x, ww, f, lift = 0, z = 20) => { const e = this.tile(id); if (my) this.put(e, L.cx + x, L.hy - lift + (L.mh - ww * 1.4) / 2, 0, ww, f, z); else { const [px, py] = at(x, L.T / 2 - L.hw * 0.72); this.put(e, px, py, ANG[r], ww, f, z); } e.classList.toggle("mine", my && f === "up"); return e; };
      for (const id of v.hand) { const e = place(id, x, w, face, this.sel === id ? L.mh * 0.22 : 0); e.classList.toggle("sel", this.sel === id); x += gap; }
      if (v.drawn !== null) { const e = place(v.drawn, x + w * 0.25, w, face, this.sel === v.drawn ? L.mh * 0.22 : 0); e.classList.toggle("sel", this.sel === v.drawn); }
      x = total / 2 - meldW + mw / 2 + mw * 0.2;
      for (const m of v.melds) { m.ids.forEach((id, i) => { const top = i === 3; const e = place(id, top ? x - mw * 2 : x, mw, m.t === "ankan" && (i === 0 || i === 2) ? "back" : "up", top ? mw * 0.5 : 0, top ? 24 : 21); e.classList.remove("mine", "sel"); if (!top) x += mw; }); x += mw * 0.35; }
      const rows = 4; v.river.forEach((o, i) => { let row = Math.min(rows - 1, (i / 6) | 0), col = i - row * 6; const lastN = v.river.length - (rows - 1) * 6, stp = row === rows - 1 && lastN > 6 ? (6 * L.sw) / lastN : L.sw; const [px, py] = at((col + 0.5) * stp - 3 * L.sw, L.c + L.sh * (row + 0.5) + 3); const e = this.tile(o.id); this.put(e, px, py, ANG[r] + (o.riichi ? 90 : 0), L.sw * 0.97, "up", 5 + row); e.classList.remove("mine", "sel", "rec", "dang", "mild", "no", "can"); e.classList.toggle("last", !!o.last); });
      const p = document.querySelector(`.plate[data-seat="${seat}"]`); if (p) { p.classList.toggle("out", v.out); p.classList.toggle("lock", v.locked); }
    });
  }
  setDora(d) { this.dora = d; const e = $("#dora"); e.innerHTML = d.map((k) => mini(k)).join("") || "なし"; e.className = d.length > 5 ? "lots" : d.length > 4 ? "many" : ""; for (const [id, t] of this.el) paint(t, id, this.red, d); }
  /** 裏ドラ（めくれてから） */
  setUra(d) { $("#urabox").hidden = !d?.length; const e = $("#ura"); e.innerHTML = (d || []).map((k) => mini(k)).join(""); e.className = d?.length > 5 ? "lots" : d?.length > 4 ? "many" : ""; }
  /** 抜いた北の枚数を札に出す */
  setKita(s) { const n = this.v[s].kita.length, e = document.querySelector(`.plate[data-seat="${s}"] .nuki`); if (e) e.innerHTML = n ? `${mini(30)}×${n}` : ""; }
  /** 牌が札へ飛んで消える */
  gone(id, seat) { const q = this.plateAt(seat), t = this.tile(id); this.put(t, q.x, q.y, 0, 10, "up", 90); t.style.opacity = 0; setTimeout(() => t.remove(), 400); this.el.delete(id); }
  setLeft(n) { this.left = n; $("#left").textContent = n; $("#mid").classList.toggle("few", n <= 12); }
  setTurn(s) { document.querySelectorAll(".plate").forEach((p) => p.classList.toggle("turn", +p.dataset.seat === s)); }
  setPoints(points, pay) {
    points.forEach((v, s) => { const e = document.querySelector(`.plate[data-seat="${s}"] .pt`), from = this.pts[s]; if (v === from) return; e.className = long(Math.max(v, from)); const t0 = performance.now(), dur = 500; const f = (t) => { const k = Math.min(1, (t - t0) / dur); e.textContent = yen(Math.round((from + (v - from) * k) / 100) * 100); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    this.pts = points.slice(); if (pay) pay.forEach((v, s) => v && this.pop(s, (v > 0 ? "+" : "−") + yen(Math.abs(v)), v > 0 ? "gain" : "loss"));
  }
  pop(seat, text, cls) { const q = this.plateAt(seat), e = document.createElement("div"); e.className = "pop " + cls; e.textContent = text; e.style.left = q.x + "px"; e.style.top = q.y - 26 + "px"; $("#over").append(e); setTimeout(() => e.remove(), 1500); }
  setCount(seat, n, tag) { const p = document.querySelector(`.plate[data-seat="${seat}"]`); p.querySelector(".cnt").textContent = n ? `${n}連` : ""; p.style.setProperty("--lv", Math.min(1, n / 10)); if (n) p.classList.add("awake"); if (tag !== undefined) p.querySelector(".tag").textContent = tag; }

  /** できごとを置き場所に反映する */
  apply(e) {
    const v = this.v[e.seat], rm = (a, id) => { const i = a.indexOf(id); if (i >= 0) a.splice(i, 1); return i >= 0; };
    const last = () => this.v.forEach((q) => q.river.forEach((o) => (o.last = false)));
    if (e.t === "draw") { v.drawn = e.id < 0 ? this.fake() : e.id; this.setLeft(e.left); this.setTurn(e.seat); }
    else if (e.t === "discard") { last(); this.turnUp(v, e.id, e.tsumogiri); if (v.drawn === e.id) v.drawn = null; else { rm(v.hand, e.id); if (v.drawn !== null) { v.hand.push(v.drawn); v.drawn = null; } } v.hand = sortIds(v.hand); v.river.push({ id: e.id, riichi: e.riichi, last: true }); if (e.riichi) v.locked = true; }
    else if (e.t === "pon" || e.t === "kan" || e.t === "chi") { for (const id of e.use) { this.turnUp(v, id); rm(v.hand, id); } this.v[e.from].river.pop(); v.melds.push({ t: e.t, k: e.k, ids: e.t === "chi" ? sortIds([...e.use, e.id]) : [...e.use, e.id] }); this.setTurn(e.seat); }
    else if (e.t === "kita") { this.turnUp(v, e.id, v.locked); if (v.drawn === e.id) v.drawn = null; else rm(v.hand, e.id); if (v.drawn !== null) { v.hand.push(v.drawn); v.drawn = null; } v.hand = sortIds(v.hand); v.kita.push(e.id); this.setKita(e.seat); this.gone(e.id, e.seat); }
    else if (e.t === "ankan" || e.t === "kakan") { if (v.drawn !== null) { v.hand.push(v.drawn); v.drawn = null; } for (const id of e.t === "ankan" ? e.ids : [e.id]) this.turnUp(v, id); if (e.t === "ankan") { for (const id of e.ids) rm(v.hand, id); v.melds.push({ t: "ankan", k: e.k, ids: e.ids }); } else { rm(v.hand, e.id); v.melds.find((m) => m.t === "pon" && m.k === e.k).ids.push(e.id); } v.hand = sortIds(v.hand); }
    else if (e.t === "win") {
      v.locked = true; this.addHot(e.seat, e.id);
      if (!e.nth) { if (e.from === null) { this.turnUp(v, e.id, true); v.drawn = null; } else { const f = this.v[e.from], o = f.river.at(-1); if (o && o.id === e.id) f.river.pop(); else if (rm(f.kita, e.id)) this.setKita(e.from); else for (const m of f.melds) if (rm(m.ids, e.id)) break; }
        this.gone(e.id, e.seat); }
    } else if (e.t === "dora") { this.setDora(e.dora); if (e.ura) this.setUra(e.ura); }
    else if (e.t === "out") { v.out = true; }
    else if (e.t === "end") this.setTurn(-1);
    this.sync();
  }

  // ---- 自分の操作 ----
  /** o: { discards:Set, riichi:Set, acts:[{k,label,sub,cls}], rec:牌の番号, danger:Map(種類→点), info(id), base } → 選んだ手 */
  ask(o) {
    return new Promise((ok) => {
      let mode = null; const done = (a) => { this.askNow = null; this.sel = null; $("#acts").innerHTML = ""; $("#acts").classList.remove("on"); this.marks(null); this.sync(); ok(a); };
      const show = () => { $("#acts").innerHTML = o.acts.map((a) => `<button data-k="${a.k}" class="${a.cls || ""}${mode === a.k ? " on" : ""}">${a.rec ? "<i>おすすめ</i>" : ""}<b>${a.label}</b>${a.sub ? `<small>${a.sub}</small>` : ""}</button>`).join(""); $("#acts").classList.toggle("on", o.acts.length > 0); this.marks(o, mode); };
      this.cancelAsk = () => done(null);
      this.askNow = { o, ids: () => (mode === "riichi" ? o.riichi : o.discards), pick: (k) => { if (k === "riichi") { mode = mode === k ? null : k; this.sel = null; this.hint(mode ? "リーチで捨てる牌をえらんでください" : o.base); show(); this.sync(); } else done(o.acts.find((a) => a.k === k).act); }, drop: (id) => done({ t: "discard", id, riichi: mode === "riichi" }) };
      this.hint(o.base); show();
    });
  }
  marks(o, mode) { const top = o ? Math.max(0, ...o.danger.values()) : 0; this.v[this.me].hand.concat(this.v[this.me].drawn ?? []).forEach((id) => { const e = this.el.get(id); if (!e) return; const k = kindOf(id), can = o && (mode === "riichi" ? o.riichi : o.discards).has(id); e.classList.toggle("can", !!can); e.classList.toggle("no", !!o && !can && o.discards.size > 0); e.classList.toggle("rec", !!o && o.rec === id); const d = o && k !== DRAGON ? o.danger.get(k) || 0 : 0; e.classList.toggle("dang", d > 0); e.classList.toggle("mild", d > 0 && d < top * 0.6); }); }
  hover(t) { const a = this.askNow; if (!a || !t) return; const id = +t.dataset.id; if (!a.ids().has(id)) return; if (this.sel !== id) { this.sel = id; this.sync(); this.hint(a.o.info(id) || a.o.base); } }
  tap(t, mouse) { const a = this.askNow; if (!a || !t) return; const id = +t.dataset.id; if (!a.ids().has(id)) return; if (mouse || this.sel === id) return a.drop(id); this.sel = id; this.sync(); this.hint(a.o.info(id) || a.o.base); this.onTap && this.onTap(); }
  hint(html) { $("#hint").innerHTML = html || ""; }
}
export { mini, nameOf };
