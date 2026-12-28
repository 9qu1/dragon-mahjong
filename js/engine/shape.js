// 形の計算: 「あと何枚で目当ての形になるか」。龍牌（オールマイティ）は足りない1枚の代わりになる。
import { isYaochu, GREEN, YAOCHU, DRAGON, inPlay } from "./tiles.js?v=e76fa69";
const INF = 99;

// 1色ぶん（9枚）の表: 面子 m 個・雀頭 p 個を作るのに足りない枚数。allow は使ってよい数字、runs は順子を使ってよいか
function suitDP(c, off, n, allow, runs) {
  // 状態: [m][p][r1][r2]（r1=1つ前から始まる順子の数, r2=2つ前）
  let cur = new Map([[0, 0]]); // key = m + p*5 + r1*10 + r2*50
  for (let i = 0; i < n; i++) {
    const nxt = new Map(), have = c[off + i], ok = allow(off + i);
    for (const [key, cost] of cur) {
      const m = key % 5, p = ((key / 5) | 0) % 2, r1 = ((key / 10) | 0) % 5, r2 = (key / 50) | 0;
      const maxR = runs && i < n - 2 && ok ? 4 - m : 0;
      for (let r = 0; r <= maxR; r++) for (let t = 0; t <= 1 && m + r + t <= 4; t++) for (let q = 0; q + p <= 1; q++) {
        const need = r + r1 + r2 + 3 * t + 2 * q;
        if (need && !ok) continue;
        const v = cost + Math.max(0, need - have), k2 = m + r + t + (p + q) * 5 + r * 10 + r1 * 50;
        const o = nxt.get(k2); if (o === undefined || o > v) nxt.set(k2, v);
      }
    }
    cur = nxt;
  }
  const out = new Uint8Array(10).fill(INF);
  for (const [key, cost] of cur) { if (key >= 10) continue; if (cost < out[key]) out[key] = cost; }
  return out;
}

const all = () => true, simple = (k) => !isYaochu(k), green = (k) => GREEN.has(k);
/** 目当ての形の種類。suits=使ってよい色, honors=字牌, runs=順子 */
export const FILTERS = {
  any: { allow: all, runs: true },
  trip: { allow: all, runs: false },
  tanyao: { allow: simple, runs: true },
  yao: { allow: isYaochu, runs: false },
  green: { allow: green, runs: true },
};
const memo = {};
for (const f in FILTERS) memo[f] = [new Map(), new Map()];
const NONE = new Uint8Array(10).fill(INF); NONE[0] = 0;

export function suitCost(c, s, f) {
  const off = s * 9, n = s === 3 ? 7 : 9; let key = 0;
  for (let i = 0; i < n; i++) key = key * 5 + Math.min(4, c[off + i]);
  // 色ごとに使える牌がちがうのは green だけ
  const F = FILTERS[f], mm = memo[f][s === 3 ? 1 : 0], k2 = f === "green" ? key * 4 + s : key;
  let v = mm.get(k2);
  if (!v) { v = suitDP(c, off, n, F.allow, F.runs && s < 3); if (mm.size > 60000) mm.clear(); mm.set(k2, v); }
  return v;
}
function conv(a, b) {
  const o = new Uint8Array(10).fill(INF);
  for (let i = 0; i < 10; i++) { if (a[i] >= INF) continue; for (let j = 0; j < 10; j++) { if (b[j] >= INF) continue; const m = (i % 5) + (j % 5), p = ((i / 5) | 0) + ((j / 5) | 0); if (m > 4 || p > 1) continue; const v = a[i] + b[j], k = m + p * 5; if (v < o[k]) o[k] = v; } }
  return o;
}
/** 4面子1雀頭まで、足りない枚数（龍牌は数えない）。use は使う色の並び（0萬 1筒 2索 3字） */
export function need(c, melds, f = "any", use = [0, 1, 2, 3]) {
  let a = NONE;
  for (const s of use) a = conv(a, suitCost(c, s, f));
  return a[4 - melds + 5];
}
/** 七対子まで足りない枚数 */
export function needPairs(c) { let q = 0, s = 0; for (let i = 0; i < 34; i++) { if (c[i] >= 2) q++; else if (c[i] === 1) s++; } return 14 - 2 * Math.min(7, q) - Math.min(s, 7 - Math.min(7, q)); }
/** 国士無双まで足りない枚数 */
export function needKokushi(c) { let d = 0, pair = 0; for (const k of YAOCHU) if (c[k]) { d++; if (c[k] > 1) pair = 1; } return 14 - d - pair; }
/** 決まった刻子（kinds）を必ずふくむ形まで足りない枚数（大三元・四喜和） */
export function needWith(c, melds, meldKinds, kinds, pairOf = null) {
  const r = Int8Array.from(c); let miss = 0, fixed = 0;
  for (const k of kinds) { if (meldKinds.includes(k)) continue; const u = Math.min(3, r[k]); miss += 3 - u; r[k] -= u; fixed++; }
  if (melds + fixed > 4) return INF;
  if (pairOf === null) return miss + need(r, melds + fixed);
  let best = INF; // 残りの雀頭が pairOf のどれか（小四喜）
  for (const k of pairOf) { const u = Math.min(2, r[k]); r[k] -= u; let a = NONE; for (const s of [0, 1, 2, 3]) a = conv(a, suitCost(r, s, "any")); best = Math.min(best, miss + 2 - u + a[4 - melds - fixed]); r[k] += u; }
  return best;
}
/** 九蓮宝燈まで足りない枚数（色 s） */
export function needChuuren(c, s) { let miss = 0, over = 0; for (let i = 0; i < 9; i++) { const b = i === 0 || i === 8 ? 3 : 1, v = c[s * 9 + i]; if (v < b) miss += b - v; else over += v - b; } return miss + (over ? 0 : 1); }

/** 14枚（鳴きをふくめて）がアガりの形か */
export function complete(c, w, melds) {
  if (need(c, melds) <= w) return true;
  if (melds) return false;
  if (needPairs(c) <= w && !c.some((x) => x > 2)) return true;
  return needKokushi(c) <= w;
}
/** 13枚の待ち（種類の並び）。龍牌が来たときはテンパイなら必ずアガりの形 */
export function waits(c, w, melds, seats = 4) {
  const out = [], r = Int8Array.from(c);
  // まだ2枚以上足りなければ、どの牌でもアガれない
  let d = need(c, melds); if (!melds) d = Math.min(d, needPairs(c), needKokushi(c));
  if (d - w > 1) return out;
  for (let k = 0; k < 34; k++) { if (!inPlay(k, seats)) continue; r[k]++; if (complete(r, w, melds)) out.push(k); r[k]--; }
  return out;
}
export { DRAGON };
