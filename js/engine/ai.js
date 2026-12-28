// コンピュータの打ち方と、人へのおすすめ。「どの役まであと何枚か」×「その役の点」で手のよさを測る。
import { DRAGON, kindOf, tally, isYaochu, isHonor, isRed, inPlay } from "./tiles.js?v=c7f18ad";
import { need, needPairs, needKokushi, needWith, needChuuren, waits } from "./shape.js?v=c7f18ad";
import { evaluate, pointsOf } from "./score.js?v=c7f18ad";

/** 手の目ざせる役。[{name, dist: あと何枚でアガりか, value: だいたいの点}]。o: { min: 翻数しばり, tan, seats } */
export const ruleOf = (g, p) => ({ min: g.minOf(p), tan: g.opt.tan, seats: g.opt.seats });
const PLAIN = { min: 1, tan: 1, seats: 4 }, YM = 99;
export function plans(c, w, melds, p, o = PLAIN) {
  const n = melds.length, mk = melds.map((m) => m.k), closed = melds.every((m) => m.t === "ankan"), out = [];
  const add = (name, d, value, han) => { d -= w; if (han < o.min) value *= Math.pow(0.25, o.min - han); if (d < 12) out.push({ name, dist: Math.max(0, d), value, short: han < o.min }); }; // しばりにとどかない役は、値打ちを大きく下げる
  const suitsOf = new Set(mk.filter((k) => k < 27).map((k) => (k / 9) | 0)), hon = mk.some(isHonor), any = need(c, n), runs = melds.filter((m) => m.t === "chi"), y = melds.filter((m) => m.k >= 31 || m.k === p.round || m.k === p.wind).length;
  const yakuMeld = y > 0;
  if (closed || yakuMeld) add(closed ? "立直" : "役牌", any, closed ? 2600 : 2000, closed ? 1 : y);
  if ((closed || o.tan) && !melds.some((m) => (m.t === "chi" ? m.k % 9 === 0 || m.k % 9 === 6 : isYaochu(m.k)))) add("断么九", need(c, n, "tanyao", [0, 1, 2]), closed ? 4000 : 2000, closed ? 2 : 1);
  const trip = need(c, n, "trip");
  if (closed) add("四暗刻", trip, 34000, YM); else if (!runs.length) add("対々和", trip, 7000, 2 + y);
  if (!n) { add("七対子", needPairs(c), 4000, 3); add("国士無双", needKokushi(c), 36000, YM); }
  for (let s = 0; s < 3; s++) if (!suitsOf.size || (suitsOf.size === 1 && suitsOf.has(s))) {
    add("混一色", need(c, n, "any", [s, 3]), closed ? 8000 : 6000, closed ? 4 : 2 + y);
    if (!hon && !(o.seats === 3 && !s)) { add("清一色", need(c, n, "any", [s]), closed ? 16000 : 12000, closed ? 7 : 5); if (!n) add("九蓮宝燈", needChuuren(c, s), 36000, YM); }
  }
  for (const k of [31, 32, 33, p.round, p.wind]) if (!closed && !yakuMeld && c[k] >= 2) add("役牌", needWith(c, n, mk, [k]), 2500, 1);
  if (c[31] + c[32] + c[33] + mk.filter((k) => k >= 31).length * 3 >= 4) add("大三元", needWith(c, n, mk, [31, 32, 33]), 34000, YM);
  let wd = 0; for (let k = 27; k < 31; k++) wd += c[k]; wd += mk.filter((k) => k >= 27 && k < 31).length * 3;
  if (wd >= 5) { add("大四喜", needWith(c, n, mk, [27, 28, 29, 30]), 66000, YM); for (let k = 27; k < 31; k++) if (!mk.includes(k)) add("小四喜", needWith(c, n, mk, [27, 28, 29, 30].filter((x) => x !== k), [k]), 33000, YM); }
  if (mk.every(isHonor)) add("字一色", Math.min(need(c, n, "trip", [3]), n ? 99 : needPairs(c.map((v, i) => (i < 27 ? 0 : v)))), 40000, YM);
  if (!runs.length && mk.every((k) => k < 27 && isYaochu(k))) add("清老頭", need(c, n, "yao", [0, 1, 2]), 36000, YM);
  if (melds.every((m) => (m.t === "chi" ? m.k === 19 : [19, 20, 21, 23, 25, 32].includes(m.k)))) add("緑一色", need(c, n, "green", [2, 3]), 34000, YM);
  return out;
}
const RISK = 0.6; // 危険牌をどれだけいやがるか（tools/risk.mjs で測った）
const KEEP = 0.94; // ドラ・赤ドラを捨てるのをどれだけいやがるか
const R = 0.3; // 1枚足りないごとに、かなう見込みがどれだけ下がるか
function potential(c, w, melds, p, greed, o) { let sum = 0, best = null, bv = 0; for (const q of plans(c, w, melds, p, o)) { const v = Math.pow(q.value / 1000, greed) * Math.pow(R, q.dist); sum += v * 0.35; if (v > bv) { bv = v; best = q; } } return { v: sum + bv, best }; }

/** 見えていない牌の数 */
export function unseen(g, p) {
  const u = new Int8Array(35).fill(4), seen = new Set(p.hand); u[DRAGON] = g.opt.wild; if (g.opt.seats === 3) for (let k = 0; k < 34; k++) if (!inPlay(k, 3)) u[k] = 0;
  if (p.drawn !== null) seen.add(p.drawn);
  for (const q of g.p) { for (const r of q.river) seen.add(r.id); for (const m of q.melds) for (const id of m.ids) seen.add(id); for (const id of q.kita) seen.add(id); for (const v of q.wins) seen.add(v.id); }
  for (const id of seen) u[kindOf(id)]--;
  return u;
}
/** テンパイの形の、1牌あたりの見込み点と待ち。{ kinds:[{k,n,points,result}], total, avg } */
export function tenpaiInfo(g, p, hand, melds = p.melds, u = unseen(g, p)) {
  const { c, w } = tally(hand), ks = waits(c, w, melds.length, g.opt.seats), kinds = [], x = g.ctx(p, { last: false, ippatsu: false, tsumo: false, red: g.redIn(hand, melds) }); let total = 0, sum = 0;
  for (const k of ks) { c[k]++; const r = evaluate(c, w, melds, k, x); c[k]--; const n = Math.max(0, u[k]); kinds.push({ k, n, points: r ? r.points : 0, result: r }); if (r) { total += n; sum += n * r.points; } }
  return { kinds, total, avg: total ? sum / total : 0, sum };
}
// 残りの山でこの先とれる見込みの点（手が固定してから、何度もアガって育つ分もふくむ）
function future(g, info, u) {
  let all = 0; for (let k = 0; k < 35; k++) all += Math.max(0, u[k]);
  const n = ((info.total + u[DRAGON]) / Math.max(1, all)) * g.wall.length * 0.85, r = info.kinds.find((x) => x.result && x.n)?.result;
  if (!r || !info.total) return 0;
  return n * (r.yakuman ? info.avg : pointsOf(Math.min(13, Math.round(r.han + 1 + n / 2))));
}

export const STYLES = {
  guren: { greed: 0.75, patience: 0.75, name: "紅蓮" }, // 早アガり
  soukai: { greed: 0.95, patience: 1.0, name: "蒼海" }, // つりあい
  hakugin: { greed: 1.15, patience: 1.45, name: "白銀" }, // 役満ねらい
};

/** ときどきまちがえる。p の割合で、いちばん良い牌でない牌を捨てる（相手の強さを決めるつまみ） */
export function slip(g, seat, act, p, rnd = Math.random) {
  if (act.t !== "discard" || act.riichi || g.p[seat].locked || rnd() >= p) return act;
  const o = g.legal(seat).filter((a) => a.t === "discard" && !a.riichi); return o[(rnd() * o.length) | 0] || act;
}
/** 危険牌: 龍化したほかの人が、もうアガった牌（同じ待ちがつづくので、また当たる）。種類→前にアガったときの点の合計。
 *  手牌は見えない決まりなので、アガった牌のほかの待ちは、だれにもわからない（コンピュータも見ていない） */
export function hotTiles(g, seat) {
  const m = new Map();
  for (const q of g.p) if (q.seat !== seat && !q.out) { const own = new Map(); for (const v of q.wins) { const k = kindOf(v.id); if (k !== DRAGON) own.set(k, Math.max(own.get(k) || 0, v.pt)); } for (const [k, pt] of own) m.set(k, (m.get(k) || 0) + pt); }
  return m;
}
/** コンピュータの1手。style: STYLES のどれか */
export function choose(g, seat, style = STYLES.soukai) {
  const p = g.p[seat], o = g.legal(seat); if (!o.length) return null;
  const forced = g.auto(seat); if (forced) return forced;
  const u = unseen(g, p), rule = ruleOf(g, p);
  if (g.phase === "react") {
    const ron = o.find((a) => a.t === "ron");
    if (ron) { const t = tenpaiInfo(g, p, p.hand, p.melds, u); return keep(g, p, p.hand, p.melds, ron.result.points, future(g, t, u), style) ? ron : { t: "pass" }; }
    const { c, w } = tally(p.hand), now = potential(c, w, p.melds, p, style.greed, rule).v; let pick = { t: "pass" }, bv = now * 1.12;
    for (const a of o) if (a.t === "pon" || a.t === "kan" || a.t === "chi") {
      const m = [...p.melds, { t: a.t, k: a.k }], got = kindOf(g.pending.id), rest = p.hand.slice();
      for (const k of a.t === "chi" ? [a.k, a.k + 1, a.k + 2].filter((x) => x !== got) : Array(a.t === "pon" ? 2 : 3).fill(a.k)) rest.splice(rest.findIndex((x) => kindOf(x) === k), 1);
      const v = a.t !== "kan" ? bestDiscard(g, p, rest, m, style, u).v : (() => { const t = tally(rest); return potential(t.c, t.w, m, p, style.greed, rule).v * 1.1; })();
      if (v > bv) { bv = v; pick = a; }
    }
    return pick;
  }
  const all = [...p.hand, p.drawn], can = p.ban?.length ? new Set(o.map((a) => a.id)) : null, best = bestDiscard(g, p, all, p.melds, style, u, can);
  const ts = o.find((a) => a.t === "tsumo");
  if (ts) { const t = tenpaiInfo(g, p, p.hand, p.melds, u); if (keep(g, p, all, p.melds, ts.result.points * 1.5, future(g, t, u), style)) return ts; }
  for (const a of o) if (a.t === "ankan" || a.t === "kakan") { const rest = all.filter((x) => kindOf(x) !== a.k), m = a.t === "ankan" ? [...p.melds, { t: "ankan", k: a.k }] : p.melds.map((x) => (x.k === a.k ? { t: "kan", k: a.k } : x)), t = tally(rest); if (potential(t.c, t.w, m, p, style.greed, rule).v * 1.15 >= best.v) return a; }
  const kt = o.find((a) => a.t === "kita"); // 北抜き: 1翻ふえてもう1枚引けるので、字の役をねらう手でなければ抜く
  if (kt) { const t = tally(all.filter((x) => x !== kt.id)), q = potential(t.c, t.w, p.melds, p, style.greed, rule); if (q.v * 1.5 >= best.v) return kt; }
  const id = best.id, ri = o.find((a) => a.riichi && a.id === id);
  if (ri) { const t = tenpaiInfo(g, p, all.filter((x) => x !== id), p.melds, u); if (t.total >= 3 && (t.avg >= 12000 * style.patience || g.wall.length < 50 / style.patience || !t.avg)) return ri; if (!t.sum && g.wall.length < 60) return ri; }
  return { t: "discard", id };
}
/** いまアガるか、見送ってもっと大きな手にするか。どちらも「この局の残りでとれる見込みの点」でくらべる */
function keep(g, p, hand, melds, now, fut, style) {
  const left = g.wall.length; if (now >= 32000 || left < 20) return true;
  const { c, w } = tally(hand); let up = 0;
  for (const q of plans(c, w, melds, p, ruleOf(g, p))) if (q.value > now * 1.5) { const steps = Math.max(1, q.dist), rest = left - 11 * steps; if (rest > 0) up = Math.max(up, q.value * Math.pow(0.8, steps) * rest * 0.085); }
  return now + fut >= up * style.patience;
}
export function bestDiscard(g, p, all, melds, style, u = unseen(g, p), can = null) {
  const { c, w } = tally(all), seen = new Set(), list = [], bad = hotTiles(g, p.seat), rule = ruleOf(g, p), red = (id) => (isRed(id, g.opt.red) ? 1 : 0);
  for (const id of all.slice().sort((a, b) => red(a) - red(b))) { const k = kindOf(id); if (k === DRAGON || seen.has(k) || (can && !can.has(id))) continue; // 同じ牌なら、赤くないほうから捨てる
    seen.add(k); c[k]--;  const q = potential(c, w, melds, p, style.greed, rule); c[k]++; list.push({ id, k, v: q.v * Math.pow(KEEP, red(id) + (g.dora.includes(k) ? 1 : 0)), best: q.best }); }
  list.sort((a, b) => b.v - a.v);
  // 上位だけ、待ちの広さ（いくつの牌で前に進むか）もくらべる
  for (const x of list.slice(0, 3)) {
    c[x.k]--; let gain = 0, tot = 0;
    for (let k = 0; k < 34; k++) if (u[k] > 0) { c[k]++; gain += u[k] * potential(c, w, melds, p, style.greed, rule).v; c[k]--; tot += u[k]; }
    c[x.k]++; x.v = x.v * 0.4 + (gain / Math.max(1, tot)) * 0.6 * Math.pow(KEEP, red(x.id) + (g.dora.includes(x.k) ? 1 : 0));
    if (u[x.k] === 0) x.v *= 1.02;
  }
  // 危険牌: 点の分だけ引く。残りのツモで間に合わない手なら、アガりより安全を先にする
  const hopeless = Math.min(...list.map((x) => x.best?.dist ?? 9)) > (g.wall.length / g.n) * 0.6;
  for (const x of list) { const d = bad.get(x.k); if (d) x.v -= hopeless ? 1000 + d : Math.pow(d / 1000, style.greed) * RISK; }
  const top = list.slice(0, bad.size ? 14 : 3).sort((a, b) => b.v - a.v)[0];
  return top || { id: all.find((x) => kindOf(x) !== DRAGON && (!can || can.has(x))) ?? p.drawn, v: 0 };
}
