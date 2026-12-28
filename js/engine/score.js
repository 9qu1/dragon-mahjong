// 役と点数。龍牌（オールマイティ）は、いちばん高くなるように読みかえる。役は一般的な日本の麻雀と同じ。
import { DRAGON, isYaochu, isHonor, GREEN, YAOCHU } from "./tiles.js?v=e76fa69";
import { complete } from "./shape.js?v=e76fa69";

export const YAKUMAN = 32000;
/** 翻 → 点（符の計算はしない） */
export function pointsOf(han) { return han >= 13 ? YAKUMAN : han >= 11 ? 24000 : han >= 8 ? 16000 : han >= 6 ? 12000 : han >= 4 ? 8000 : han === 3 ? 4000 : han === 2 ? 2000 : han === 1 ? 1000 : 0; }
export function rankOf(r) { if (r.yakuman > 1) return ["", "", "ダブル", "トリプル", "四倍", "五倍", "六倍", "七倍"][Math.min(7, r.yakuman)] + "役満"; if (r.yakuman === 1) return "役満"; const h = r.han; return h >= 13 ? "数え役満" : h >= 11 ? "三倍満" : h >= 8 ? "倍満" : h >= 6 ? "跳満" : h >= 4 ? "満貫" : `${h}翻`; }

// ---- 面子の分け方をぜんぶ試す ----
// group: { t: 'T' 刻子 | 'R' 順子 | 'P' 雀頭, k: 先頭の種類, m: 本物の牌がある場所（ビット） }
const FREE_T = [27, 28, 29, 30, 31, 32, 33, 0, 8, 9, 17, 18, 26, 19, 20, 21, 23, 25, 4, 13, 22];
function decompose(c, w, sets, leaf) {
  const g = [];
  (function dfs(from, w, n, p) {
    let i = from; while (i < 34 && !c[i]) i++;
    if (i === 34) {
      if (w !== 3 * n + 2 * p) return;
      return free(n, p, 0);
    }
    const have = c[i];
    if (p) for (let u = Math.min(2, have); u >= 1; u--) if (2 - u <= w) { c[i] -= u; g.push({ t: "P", k: i, m: u === 2 ? 3 : 1 }); dfs(i, w - 2 + u, n, 0); g.pop(); c[i] += u; }
    if (n) {
      for (let u = Math.min(3, have); u >= 1; u--) if (3 - u <= w) { c[i] -= u; g.push({ t: "T", k: i, m: (1 << u) - 1 }); dfs(i, w - 3 + u, n - 1, p); g.pop(); c[i] += u; }
      if (i < 27) {
        const pos = i % 9;
        for (let s = Math.max(0, pos - 2); s <= Math.min(6, pos); s++) {
          const st = i - pos + s, at = pos - s; // 自分より前は牌がない＝龍牌
          const later = []; for (let j = at + 1; j < 3; j++) later.push(j);
          for (let mask = 0; mask < 1 << later.length; mask++) {
            let m = 1 << at, ok = true, use = 1;
            later.forEach((j, x) => { if (mask >> x & 1) { if (!c[st + j]) ok = false; else { m |= 1 << j; use++; } } });
            if (!ok || 3 - use > w) continue;
            for (let j = 0; j < 3; j++) if (m >> j & 1) c[st + j]--;
            g.push({ t: "R", k: st, m }); dfs(i, w - 3 + use, n - 1, p); g.pop();
            for (let j = 0; j < 3; j++) if (m >> j & 1) c[st + j]++;
          }
        }
      }
    }
  })(0, w, sets, 1);
  // 龍牌だけでできる面子・雀頭
  function free(n, p, start) {
    if (n) {
      const list = n > 1 || p ? FREE_T : null;
      if (list) for (let x = start; x < list.length; x++) { g.push({ t: "T", k: list[x], m: 0 }); free(n - 1, p, x); g.pop(); }
      else { for (let k = 0; k < 34; k++) { g.push({ t: "T", k, m: 0 }); leaf(g); g.pop(); } for (let k = 0; k < 27; k++) if (k % 9 < 7) { g.push({ t: "R", k, m: 0 }); leaf(g); g.pop(); } }
      return;
    }
    if (p) { for (const k of g.length > 4 ? FREE_T : Array.from({ length: 34 }, (_, i) => i)) { g.push({ t: "P", k, m: 0 }); leaf(g); g.pop(); } return; }
    leaf(g);
  }
}

const better = (a, b) => !b || a.points > b.points || (a.points === b.points && a.han > b.han);

/**
 * アガりの点。アガれない（形でない・役がない）ときは null。
 * c: 手の中の枚数（アガり牌もふくむ）/ w: 龍牌の枚数（アガり牌が龍牌ならふくむ）/ melds: [{t:'pon'|'chi'|'kan'|'ankan',k（チーは先頭の種類）}]
 * win: アガり牌の種類（34=龍牌）/ x: { ren: それまでにアガった回数, tsumo, riichi, double, ippatsu, rinshan, chankan, last, first, seat, round, dora:[種類], red: 赤い五の枚数, kita: 抜いた北の枚数, min: 翻数しばり, tan: 0なら鳴いたタンヤオなし }
 */
export function evaluate(c, w, melds, win, x) {
  if (!complete(c, w, melds.length)) return null;
  const menzen = melds.every((m) => m.t === "ankan");
  let dora = 0;
  for (const d of x.dora || []) { dora += c[d]; for (const m of melds) if (m.t === "chi") dora += d >= m.k && d < m.k + 3 ? 1 : 0; else if (m.k === d) dora += m.t === "pon" ? 3 : 4; }
  const red = x.red || 0, kita = x.kita || 0, min = x.min || 1; // 翻数しばりは、役だけで数える（ドラと龍牌は入れない）
  const base = [];
  if (menzen && x.double) base.push(["ダブル立直", 2]); else if (menzen && x.riichi) base.push(["立直", 1]);
  if (x.riichi && x.ippatsu) base.push(["一発", 1]);
  if (menzen && x.tsumo) base.push(["門前清自摸和", 1]);
  if (x.rinshan) base.push(["嶺上開花", 1]);
  if (x.chankan) base.push(["槍槓", 1]);
  if (x.last && !x.rinshan) base.push([x.tsumo ? "海底摸月" : "河底撈魚", 1]);
  if (x.ren) base.push(["連龍", x.ren]); // アガるたびに育つ（役としても数える＝2回目からは役なしがない）
  const lucky = x.first && x.tsumo && !melds.length ? [[x.first === "ten" ? "天和" : "地和", 1]] : [];

  let best = null;
  const done = (ym, yk) => {
    let r;
    if (ym.length) { const n = ym.reduce((a, y) => a + y[1], 0); r = { yakuman: n, han: 0, list: ym.map(([name, n]) => ({ name, ym: n })), points: YAKUMAN * n }; }
    else {
      const own = yk.reduce((a, y) => a + y[1], 0); if (own < min) return;
      const han = own + dora + red + kita + w;
      r = { yakuman: 0, han, list: yk.map(([name, han]) => ({ name, han })), points: pointsOf(han) };
      if (dora) r.list.push({ name: "ドラ", han: dora });
      if (red) r.list.push({ name: "赤ドラ", han: red });
      if (kita) r.list.push({ name: "抜きドラ", han: kita });
      if (w) r.list.push({ name: "龍牌", han: w });
    }
    if (better(r, best)) best = r;
  };

  if (!melds.length) {
    // 国士無双
    let odd = 0, dup = 0; for (let k = 0; k < 34; k++) if (c[k]) { if (!isYaochu(k)) odd = 1; dup += c[k] - 1; }
    if (!odd && dup <= 1) { const before = win === DRAGON ? dup : dup - (c[win] > 1 ? 1 : 0); done([...lucky, before === 0 ? ["国士無双十三面", 2] : ["国士無双", 1]], []); }
    // 九蓮宝燈
    for (let s = 0; s < 3; s++) {
      let over = 0, other = 0, here = 0; for (let k = 0; k < 34; k++) if (c[k]) { if (((k / 9) | 0) !== s || k >= 27) other = 1; else { here++; over += Math.max(0, c[k] - (k % 9 === 0 || k % 9 === 8 ? 3 : 1)); } }
      if (!other && here && over <= 1) { const wasOver = win !== DRAGON && c[win] > (win % 9 === 0 || win % 9 === 8 ? 3 : 1); done([...lucky, over === 0 || wasOver ? ["純正九蓮宝燈", 2] : ["九蓮宝燈", 1]], []); }
    }
    // 七対子（足りない分は龍牌。残った龍牌の対子は、いちばん都合のよい牌とみなす）
    let single = 0, bad = 0; for (let k = 0; k < 34; k++) { if (c[k] > 2) bad = 1; else if (c[k] === 1) single++; }
    if (!bad && single <= w) {
      let hon = 0, yao = 1, tan = 1, suits = 0; for (let k = 0; k < 34; k++) if (c[k]) { if (isHonor(k)) hon = 1; else suits |= 1 << ((k / 9) | 0); if (isYaochu(k)) tan = 0; else yao = 0; }
      const yk = [...base, ["七対子", 2]], ym = lucky.slice(), one = suits === 1 || suits === 2 || suits === 4;
      if (!suits) ym.push(["字一色", 1]);
      if (tan) yk.push(["断么九", 1]);
      if (yao && suits) yk.push(["混老頭", 2]);
      if (one) yk.push(hon ? ["混一色", 3] : ["清一色", 6]);
      done(ym, yk);
    }
  }

  const seen = new Set(), ms = melds.map((m) => ({ t: m.t === "chi" ? "R" : "T", k: m.k, open: m.t !== "ankan", kan: m.t !== "pon" && m.t !== "chi" }));
  const kans = ms.filter((m) => m.kan).length;
  decompose(Int8Array.from(c), w, 4 - melds.length, (g) => {
    // アガり牌がどの組に入ったか（ロンの刻子は明刻になる・待ちの形も変わる）
    const cand = new Set();
    for (const q of g) {
      let ok = false, ry = false, tanki = q.t === "P";
      if (win === DRAGON) { ok = q.t === "R" ? q.m !== 7 : q.t === "T" ? q.m !== 7 : q.m !== 3; if (q.t === "R") ry = (!(q.m & 1) && q.k % 9 !== 6) || (!(q.m & 4) && q.k % 9 !== 0); }
      else if (q.t === "R") { const at = win - q.k; ok = at >= 0 && at < 3 && !!(q.m >> at & 1); ry = ok && ((at === 0 && q.k % 9 !== 6) || (at === 2 && q.k % 9 !== 0)); }
      else ok = q.k === win && q.m > 0;
      if (ok) cand.add(q.t === "T" ? "T" + q.k : tanki ? "P" : ry ? "Y" : "R");
    }
    if (!cand.size) return;
    const sig = g.map((q) => (q.t === "T" ? 0 : q.t === "R" ? 40 : 80) + q.k).sort((a, b) => a - b).join();
    for (const how of cand) { const key = sig + how; if (seen.has(key)) continue; seen.add(key); judge(g, how); }
  });

  function judge(g, how) {
    const T = [], R = []; let P = 0;
    for (const m of ms) if (m.t === "R") R.push(m.k); else T.push(m);
    let opened = false;
    for (const q of g) {
      if (q.t === "P") P = q.k;
      else if (q.t === "R") R.push(q.k);
      else { const ron = !x.tsumo && !opened && how === "T" + q.k; if (ron) opened = true; T.push({ k: q.k, open: ron, kan: false }); }
    }
    let hon = isHonor(P) ? 1 : 0, suits = isHonor(P) ? 0 : 1 << ((P / 9) | 0), tan = !isYaochu(P), yaoAll = isYaochu(P), ends = isYaochu(P), grn = GREEN.has(P);
    for (const { k } of T) { if (isHonor(k)) hon = 1; else suits |= 1 << ((k / 9) | 0); if (isYaochu(k)) tan = false; else { yaoAll = false; ends = false; } if (!GREEN.has(k)) grn = false; }
    for (const k of R) { suits |= 1 << ((k / 9) | 0); yaoAll = false; if (k % 9 === 0 || k % 9 === 6) tan = false; else ends = false; if (k !== 19) grn = false; }
    const one = suits === 1 || suits === 2 || suits === 4, has = (k) => T.some((t) => t.k === k), anko = T.filter((t) => !t.open).length;
    const ym = lucky.slice();
    const dr = [31, 32, 33].filter(has).length, wd = [27, 28, 29, 30].filter(has).length;
    if (anko === 4) ym.push(how === "P" ? ["四暗刻単騎", 2] : ["四暗刻", 1]);
    if (dr === 3) ym.push(["大三元", 1]);
    if (wd === 4) ym.push(["大四喜", 2]); else if (wd === 3 && P >= 27 && P <= 30) ym.push(["小四喜", 1]);
    if (!suits) ym.push(["字一色", 1]);
    if (yaoAll && !hon) ym.push(["清老頭", 1]);
    if (grn) ym.push(["緑一色", 1]);
    if (kans === 4) ym.push(["四槓子", 1]);
    if (ym.length) return done(ym, []);
    if (best && best.yakuman) return;
    const yk = base.slice(), op = menzen ? 0 : 1;
    if (tan && (menzen || x.tan !== 0)) yk.push(["断么九", 1]);
    for (const [k, n] of [[31, "白"], [32, "發"], [33, "中"]]) if (has(k)) yk.push([`役牌 ${n}`, 1]);
    if (has(x.round)) yk.push(["場風 " + "東南西北"[x.round - 27], 1]);
    if (has(x.seat)) yk.push(["自風 " + "東南西北"[x.seat - 27], 1]);
    if (menzen && R.length === 4 && how === "Y" && P !== x.round && P !== x.seat && P < 31) yk.push(["平和", 1]);
    if (menzen) { const m = {}; for (const k of R) m[k] = (m[k] || 0) + 1; const n = Object.values(m).reduce((a, v) => a + (v >> 1), 0); if (n === 2) yk.push(["二盃口", 3]); else if (n === 1) yk.push(["一盃口", 1]); }
    for (let i = 0; i < 9; i++) { if (i < 7 && R.includes(i) && R.includes(i + 9) && R.includes(i + 18)) yk.push(["三色同順", 2 - op]); if (has(i) && has(i + 9) && has(i + 18)) yk.push(["三色同刻", 2]); }
    for (const s of [0, 9, 18]) if (R.includes(s) && R.includes(s + 3) && R.includes(s + 6)) yk.push(["一気通貫", 2 - op]);
    if (T.length === 4) yk.push(["対々和", 2]);
    if (anko === 3) yk.push(["三暗刻", 2]);
    if (kans === 3) yk.push(["三槓子", 2]);
    if (dr === 2 && P >= 31) yk.push(["小三元", 2]);
    if (yaoAll) yk.push(["混老頭", 2]); else if (ends) yk.push(hon ? ["混全帯么九", 2 - op] : ["純全帯么九", 3 - op]);
    if (one) yk.push(hon ? ["混一色", 3 - op] : ["清一色", 6 - op]);
    done([], yk);
  }
  return best;
}
