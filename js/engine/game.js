// 1局の進行。画面もコンピュータも、ここの legal(席) を見て act(席, 手) を呼ぶだけ。
// 決まり: フリテンなし・親の区別なし。アガっても続く（アガった人は手が固定＝龍化）。人数・チー・ドラ・しばりなどは options.js の設定しだい。
// 山がなくなるか、残り1人になったら終わり。
import { DRAGON, PEI, kindOf, tally, sortIds, rng, isRed, inPlay } from "./tiles.js?v=e76fa69";
import { waits, complete } from "./shape.js?v=e76fa69";
import { evaluate, pointsOf } from "./score.js?v=e76fa69";
import { deal } from "./deal.js?v=e76fa69";
import { norm } from "./options.js?v=e76fa69";

export class Game {
  constructor({ seed = (Math.random() * 2 ** 32) >>> 0, points, dealer = 0, round = 27, opt } = {}) { // points: 全員同じ数か、席ごとのならび / round: 場の風（27東・28南）
    this.opt = norm(opt); points ??= this.opt.points; const n = this.opt.seats, have = (i) => (Array.isArray(points) ? points[i] : points);
    this.seed = seed; this.rnd = rng(seed); this.dealer = dealer %= n; this.events = []; this.round = round;
    const { hands, wall } = deal(this.rnd, this.opt);
    this.wall = wall; this.dora = []; this.ura = []; this.uraOpen = false; while (this.dora.length < this.opt.dora) this.addDora();
    this.p = hands.map((h, i) => ({ seat: i, hand: sortIds(h), melds: [], river: [], kita: [], drawn: null, points: have(i), wins: [], winTiles: [], locked: false, riichi: false, double: false, ippatsu: false, out: false, wind: 27 + ((i - dealer + n) % n), round, acted: false, rinshan: false, ban: null }));
    this.phase = "start"; this.turn = dealer; this.calls = 0; this.last = null; this.pending = null; this.combo = 0;
  }
  get n() { return this.p.length; }
  /** ドラを1種類ふやす（裏も1つ）。ドラは「次の牌」ではなく、見えている牌そのもの */
  addDora() { const pick = (not) => { let k; do k = (this.rnd() * 34) | 0; while (not.includes(k) || !inPlay(k, this.opt.seats) || (this.opt.kita && k === PEI)); return k; }; const k = pick(this.dora); this.dora.push(k); if (this.opt.ura) this.ura.push(pick(this.ura)); return k; }
  emit(t, o = {}) { const e = { t, ...o }; this.events.push(e); return e; }
  get alive() { return this.p.filter((p) => !p.out); }
  start() { this.emit("start", { dora: this.dora.slice() }); this.draw(this.turn); return this; }
  nextSeat(s) { for (let i = 1; i <= this.n; i++) { const q = this.p[(s + i) % this.n]; if (!q.out) return q.seat; } return s; }

  draw(seat, rinshan = false) {
    if (this.alive.length < 2) return this.end("last");
    if (!this.wall.length) return this.end("wall");
    const p = this.p[seat], id = rinshan ? this.wall.shift() : this.wall.pop();
    p.drawn = id; p.rinshan = rinshan; this.turn = seat; this.phase = "act";
    this.emit("draw", { seat, id, rinshan, left: this.wall.length });
  }
  end(why) { this.phase = "end"; this.pending = null; const rank = this.p.slice().sort((a, b) => b.points - a.points || a.wind - b.wind).map((p) => p.seat); this.result = { why, rank }; this.emit("end", this.result); }

  ctx(p, x) { return { seat: p.wind, round: this.round, dora: this.dora, riichi: p.riichi, double: p.double, ippatsu: p.ippatsu, last: !this.wall.length, ren: p.wins.length, kita: p.kita.length, tan: this.opt.tan, min: this.minOf(p), ...x }; }
  /** 翻数しばりは、はじめのアガりだけ（龍化したあとは何翻でもよい） */
  minOf(p) { return p.wins.length ? 1 : this.opt.min; }
  redIn(ids, melds) { let n = 0; for (const id of ids) if (isRed(id, this.opt.red)) n++; for (const m of melds) for (const id of m.ids || []) if (isRed(id, this.opt.red)) n++; return n; }
  /** 席 p が牌 id でアガったときの点（アガれなければ null） */
  score(p, id, x) { x = { ...x, red: this.redIn([...p.hand, id], p.melds) }; const { c, w } = tally(p.hand), k = kindOf(id); if (k === DRAGON) return evaluate(c, w + 1, p.melds, DRAGON, this.ctx(p, x)); c[k]++; return evaluate(c, w, p.melds, k, this.ctx(p, x)); }
  tsumoResult(p) { return p.drawn === null ? null : this.score(p, p.drawn, { tsumo: true, rinshan: p.rinshan, first: !p.acted && !this.calls && !p.wins.length ? (p.wind === 27 ? "ten" : "chi") : null }); }
  /** 手の中の待ち（引いた牌は入れない）。[種類…] */
  waitsOf(p, hand = p.hand, melds = p.melds.length) { const { c, w } = tally(hand); return waits(c, w, melds, this.opt.seats); }

  legal(seat) {
    const p = this.p[seat], o = [];
    if (this.phase === "act" && this.turn === seat && !p.out) {
      const win = p.ban ? null : this.tsumoResult(p); if (win) o.push({ t: "tsumo", result: win }); // ポン・チーのすぐあと（ban がある）は捨てるだけ
      const all = [...p.hand, p.drawn];
      if (this.wall.length && !p.ban) {
        for (const a of this.kans(p, all)) o.push(a);
        if (this.opt.kita) { const id = p.locked ? (kindOf(p.drawn) === PEI ? p.drawn : undefined) : all.find((x) => kindOf(x) === PEI); if (id !== undefined) o.push({ t: "kita", id }); }
      }
      if (p.locked) { if (kindOf(p.drawn) !== DRAGON || !o.length) o.push({ t: "discard", id: p.drawn }); } // 龍牌は捨てられない（手が固定した人が引けば、かならずツモ）
      else {
        const real = all.filter((id) => kindOf(id) !== DRAGON), free = p.ban ? real.filter((id) => !p.ban.includes(kindOf(id))) : real;
        for (const id of free.length ? free : real) o.push({ t: "discard", id });
        if (!p.ban && p.melds.every((m) => m.t === "ankan") && this.wall.length) for (const id of this.riichiIds(p, all)) o.push({ t: "discard", id, riichi: true });
        if (!o.length) o.push({ t: "discard", id: p.drawn }); // 龍牌しか残っていないのにアガれないとき（めったにない）
      }
      return o;
    }
    if (this.phase === "react" && this.pending.opts[seat] && !(seat in this.pending.ans)) return [...this.pending.opts[seat], { t: "pass" }];
    return o;
  }
  /** リーチできる捨て牌。しばりがあるときは、とどく待ちが1つはあること（だから固定したあとに龍牌を引けば、かならずアガれる） */
  riichiIds(p, all) { const min = this.minOf(p), can = (rest) => { const ks = this.waitsOf(p, rest); if (min < 2 || !ks.length) return ks.length > 0; const { c, w } = tally(rest), x = this.ctx(p, { riichi: true, ippatsu: false, last: false, tsumo: false }); return ks.some((k) => { c[k]++; const r = evaluate(c, w, p.melds, k, x); c[k]--; return !!r; }); }; const seen = new Set(), out = []; for (const id of all) { const k = kindOf(id); if (k === DRAGON) continue; if (!seen.has(k)) { if (can(all.filter((x) => x !== id))) seen.add(k); else seen.add(-1 - k); } if (seen.has(k)) out.push(id); } return out; }
  kans(p, all) {
    const { c } = tally(all), out = [];
    for (let k = 0; k < 34; k++) {
      if (c[k] === 4) {
        if (p.locked) { if (kindOf(p.drawn) !== k) continue; const a = this.waitsOf(p).join(), b = this.waitsOf(p, p.hand.filter((x) => kindOf(x) !== k), p.melds.length + 1).join(); if (a !== b) continue; }
        out.push({ t: "ankan", k });
      }
      if (c[k] && p.melds.some((m) => m.t === "pon" && m.k === k) && (!p.locked || kindOf(p.drawn) === k)) out.push({ t: "kakan", k, id: all.find((x) => kindOf(x) === k) });
    }
    return out;
  }

  act(seat, a) {
    const ok = this.legal(seat).find((o) => o.t === a.t && (o.id === undefined || o.id === a.id) && (o.k === undefined || o.k === a.k) && !!o.riichi === !!a.riichi);
    if (!ok) throw new Error(`できない手: 席${seat} ${JSON.stringify(a)}`);
    if (this.phase === "react") { this.pending.ans[seat] = { t: ok.t, k: ok.k }; if (Object.keys(this.pending.opts).every((s) => s in this.pending.ans)) this.resolve(); return; }
    const p = this.p[seat];
    if (a.t === "tsumo") return this.win(seat, null, p.drawn, ok.result);
    if (a.t === "discard") return this.discard(p, a.id, !!a.riichi);
    if (a.t === "ankan") return this.kanSelf(p, a.k, "ankan");
    if (a.t === "kakan") return this.kanSelf(p, a.k, "kakan");
    if (a.t === "kita") return this.nuku(p, a.id);
  }
  take(p, id) { if (p.drawn === id) p.drawn = null; else { p.hand.splice(p.hand.indexOf(id), 1); if (p.drawn !== null) { p.hand = sortIds([...p.hand, p.drawn]); p.drawn = null; } } }
  discard(p, id, riichi) {
    const tsumogiri = p.drawn === id, first = !p.acted && !this.calls;
    this.take(p, id); p.hand = sortIds(p.hand);
    if (p.ippatsu) p.ippatsu = false; p.ban = null;
    if (riichi) { p.riichi = p.locked = p.ippatsu = true; p.double = first; }
    p.acted = true; p.river.push({ id, riichi, gone: null });
    this.last = { seat: p.seat, id };
    this.emit("discard", { seat: p.seat, id, riichi, tsumogiri, double: riichi && first });
    this.offer(p.seat, id, false);
  }
  /** k をふくむ順子を、手の2枚と作れるときの先頭の種類（チー） */
  chis(q, k) { if (k >= 27) return []; const has = (x) => q.hand.some((id) => kindOf(id) === x), out = []; for (let s = k - 2; s <= k; s++) if (s >= 0 && ((s / 9) | 0) === ((k / 9) | 0) && s % 9 <= 6 && [s, s + 1, s + 2].every((x) => x === k || has(x))) out.push(s); return out; }
  /** 捨て牌に、ロン・ポン・チー・カンできる人を集める。how: false=捨て牌 / true=加カンの牌 / "kita"=抜いた北（この2つはロンだけ） */
  offer(from, id, how) {
    const opts = {}, k = kindOf(id), next = this.nextSeat(from);
    if (k !== DRAGON) for (let i = 1; i < this.n; i++) {
      const q = this.p[(from + i) % this.n]; if (q.out) continue; const o = [];
      const r = this.score(q, id, { tsumo: false, chankan: how === true }); if (r) o.push({ t: "ron", result: r });
      if (!how && !q.locked && this.wall.length) { const n = q.hand.filter((x) => kindOf(x) === k).length; if (n >= 2) o.push({ t: "pon", k }); if (n >= 3) o.push({ t: "kan", k }); if (this.opt.chi && q.seat === next) for (const s of this.chis(q, k)) o.push({ t: "chi", k: s }); }
      if (o.length) opts[q.seat] = o;
    }
    if (!Object.keys(opts).length) return this.pass(from, how);
    this.phase = "react"; this.pending = { from, id, chankan: how, opts, ans: {} };
    this.emit("offer", { from, id });
  }
  /** だれも取らなかった */
  pass(from, how) { return how === "kita" ? this.draw(from, true) : how ? this.afterKakan(from) : this.draw(this.nextSeat(from)); }
  resolve() {
    const { from, id, chankan: how, opts, ans } = this.pending; this.pending = null;
    const by = (t) => this.p.map((_, i) => (from + i) % this.n).filter((s) => ans[s]?.t === t), rons = by("ron");
    if (rons.length) {
      if (how === "kita") this.p[from].kita.pop();
      else if (how) { const p = this.p[from], m = p.melds.find((m) => m.t === "kakan" && m.k === kindOf(id)); m.t = "pon"; m.ids.pop(); }
      else this.p[from].river.at(-1).gone = "ron";
      rons.forEach((s, i) => this.win(s, from, id, opts[s].find((o) => o.t === "ron").result, { multi: rons.length, nth: i, more: i < rons.length - 1 }));
      return;
    }
    const c = by("kan")[0] ?? by("pon")[0] ?? by("chi")[0];
    if (c === undefined) return this.pass(from, how);
    const p = this.p[c], t = ans[c].t, got = kindOf(id), k = ans[c].k; // 赤い五は番号が先なので、鳴くときは赤から使う
    const use = t === "chi" ? [k, k + 1, k + 2].filter((x) => x !== got).map((x) => p.hand.find((y) => kindOf(y) === x)) : p.hand.filter((x) => kindOf(x) === k).slice(0, t === "kan" ? 3 : 2);
    p.hand = p.hand.filter((x) => !use.includes(x)); p.melds.push({ t, k, ids: t === "chi" ? sortIds([...use, id]) : [...use, id], from }); this.p[from].river.at(-1).gone = t;
    this.calls++; for (const q of this.p) q.ippatsu = false;
    this.emit(t, { seat: c, from, k, id, use });
    if (t === "kan") { this.newDora(); return this.draw(c, true); }
    this.turn = c; this.phase = "act"; p.rinshan = false; // ポン・チーのあとは1枚捨てる（引いた牌はない）
    p.ban = t !== "chi" ? [] : [got, got === k && k % 9 < 6 ? k + 3 : got === k + 2 && k % 9 > 0 ? k - 1 : got]; // 喰い替え（取った牌と入れかえになる牌）は捨てられない
    p.drawn = p.hand.pop(); // 14枚目の置き場所にそろえる
    this.emit("ponturn", { seat: c });
  }
  newDora() { if (this.opt.dora && this.dora.length < this.opt.dora + 3) { const k = this.addDora(); this.emit("dora", { k, dora: this.dora.slice(), ura: this.uraOpen ? this.ura.slice() : null }); } }
  /** 北を抜く（3人）。抜いた北でロンされることもある */
  nuku(p, id) { this.calls++; this.take(p, id); if (p.drawn !== null) { p.hand = sortIds([...p.hand, p.drawn]); p.drawn = null; } p.kita.push(id); this.emit("kita", { seat: p.seat, id, n: p.kita.length }); this.offer(p.seat, id, "kita"); }
  kanSelf(p, k, t) {
    const all = [...p.hand, p.drawn]; this.calls++; for (const q of this.p) q.ippatsu = false;
    if (t === "ankan") { const ids = all.filter((x) => kindOf(x) === k); p.hand = sortIds(all.filter((x) => !ids.includes(x))); p.drawn = null; p.melds.push({ t: "ankan", k, ids, from: p.seat }); this.emit("ankan", { seat: p.seat, k, ids }); this.newDora(); return this.draw(p.seat, true); }
    const id = all.find((x) => kindOf(x) === k), m = p.melds.find((m) => m.t === "pon" && m.k === k);
    this.take(p, id); if (p.drawn !== null) { p.hand = sortIds([...p.hand, p.drawn]); p.drawn = null; }
    m.t = "kakan"; m.ids.push(id); this.emit("kakan", { seat: p.seat, k, id });
    this.offer(p.seat, id, true);
  }
  afterKakan(seat) { const p = this.p[seat]; for (const m of p.melds) if (m.t === "kakan") m.t = "kan"; this.newDora(); this.draw(seat, true); }

  win(seat, from, id, result, { multi = 1, nth = 0, more = false } = {}) {
    const p = this.p[seat], pay = this.p.map(() => 0); let ura = null;
    if (p.riichi && this.ura.length) { ura = this.ura.slice(); this.uraOpen = true; result = this.withUra(p, id, result); }
    const charge = (q, v) => { const x = this.opt.tobi ? Math.min(q.points, v) : v; q.points -= x; p.points += x; pay[q.seat] -= x; pay[seat] += x; };
    if (from === null) { for (const q of this.p) if (q.seat !== seat && !q.out) charge(q, Math.ceil(result.points / 200) * 100); p.drawn = null; }
    else charge(this.p[from], result.points);
    p.wins.push({ from, id, points: pay[seat], pt: result.points, result }); p.winTiles.push(id);
    const first = !p.locked || p.wins.length === 1; p.locked = true; p.ippatsu = false; p.acted = true;
    this.emit("win", { seat, from, id, result, pay, first, count: p.wins.length, multi, nth, points: this.p.map((q) => q.points), ura });
    if (more) return;
    if (this.opt.tobi) for (const q of this.p) if (!q.out && q.points <= 0) { q.out = true; q.drawn = null; this.emit("out", { seat: q.seat, by: seat }); }
    this.draw(this.nextSeat(from === null ? seat : from));
  }
  /** 裏ドラの分をたす（リーチした人だけ）。アガるまではだれにも見えないので、アガったあとに計算する */
  withUra(p, id, r) { if (r.yakuman) return r; let n = 0; for (const x of [...p.hand, id, ...p.melds.flatMap((m) => m.ids)]) for (const k of this.ura) if (kindOf(x) === k) n++; if (!n) return r; const han = r.han + n; return { ...r, han, points: pointsOf(han), list: [...r.list, { name: "裏ドラ", han: n }] }; }
  /** 龍化（手が固定）した席の、決まりきった手。画面は待たずにこれを出してよい */
  auto(seat) {
    const p = this.p[seat]; if (!p.locked) return null; const o = this.legal(seat); if (!o.length) return null;
    return o.find((a) => a.t === "tsumo" || a.t === "ron") || o.find((a) => a.t === "ankan" || a.t === "kakan") || o.find((a) => a.t === "kita") || o.find((a) => a.t === "discard" || a.t === "pass");
  }
}
export { complete };
