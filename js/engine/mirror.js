// オンライン用: サーバーから届いた「自分に見える分」だけで作る対局の写し。
// Game と同じ legal() や choose() がそのまま使える（自分の席の分だけ正しい）。ほかの人の手は裏向き＝マイナスの番号。
import { Game } from "./game.js?v=c7f18ad";
import { norm } from "./options.js?v=c7f18ad";

/** サーバー側: 席 i の様子を、席 to の人に見える分だけにする */
export function seatFor(g, i, to) {
  const p = g.p[i], open = i === to; // 手牌は、アガったあとも対局が終わっても、本人にしか送らない
  return { h: open ? p.hand : p.hand.length, d: p.drawn === null ? null : open ? p.drawn : -1, m: p.melds.map((m) => ({ t: m.t, k: m.k, ids: m.ids, from: m.from })), r: p.river.map((o) => [o.id, o.riichi ? 1 : 0, o.gone || 0]), pt: p.points, w: p.wins.map((w) => [w.from, w.id, w.points, w.pt]), f: [p.locked, p.riichi, p.double, p.ippatsu, p.out, p.acted, p.rinshan].map(Number), wind: p.wind, n: p.kita, b: p.ban };
}
/** サーバー側: 卓の様子（席のほか）。順番待ちの選択肢は本人にだけ */
export function tableFor(g, to) {
  const q = g.pending, mine = q && q.opts[to] && !(to in q.ans) ? { from: q.from, id: q.id, chankan: q.chankan, o: q.opts[to] } : null;
  return { phase: g.phase, rd: g.round, turn: g.turn, left: g.wall.length, dora: g.dora, ura: g.uraOpen ? g.ura : null, calls: g.calls, ask: mine, result: g.result || null };
}
/** サーバー側: できごとを、席 to の人に見える分だけにする（引いた牌・ロンの待ちがあることは伏せる） */
export function eventFor(g, e, to) {
  if (e.t === "offer") return { t: "offer" };
  if (e.t === "draw" && e.seat !== to) return { ...e, id: -1 };
  return e;
}
/** 画面側 */
export function makeMirror(me, opt) { const g = Object.create(Game.prototype); return Object.assign(g, { me, opt: norm(opt, true), p: Array.from({ length: norm(opt).seats }, (_, seat) => ({ seat })), events: [], dora: [], ura: [], uraOpen: false, wall: [], phase: "start", round: 27, turn: 0, calls: 0, pending: null, result: null }); }
export function applyState(g, st) {
  for (const [i, s] of Object.entries(st.p || {})) {
    const seat = +i, f = s.f.map(Boolean);
    Object.assign(g.p[seat], { hand: Array.isArray(s.h) ? s.h.slice() : Array.from({ length: s.h }, (_, j) => -(seat * 100 + j + 1)), drawn: s.d === -1 ? -(seat * 100 + 99) : s.d, melds: s.m, river: s.r.map(([id, riichi, gone]) => ({ id, riichi: !!riichi, gone: gone || null })), points: s.pt, wins: s.w.map(([from, id, points, pt]) => ({ from, id, points, pt })), locked: f[0], riichi: f[1], double: f[2], ippatsu: f[3], out: f[4], acted: f[5], rinshan: f[6], wind: s.wind, kita: s.n, ban: s.b });
  }
  const t = st.t; g.round = t.rd || 27; for (const p of g.p) p.round = g.round; g.phase = t.phase; g.turn = t.turn; g.wall = Array(t.left); g.dora = t.dora; g.ura = t.ura || []; g.uraOpen = !!t.ura; g.calls = t.calls; g.result = t.result;
  g.pending = t.phase !== "react" ? null : { from: t.ask?.from, id: t.ask?.id, chankan: t.ask?.chankan, opts: t.ask ? { [g.me]: t.ask.o } : {}, ans: {} }; // 自分に選ぶものがなければ空
  return g;
}
