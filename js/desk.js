// コンピュータ戦とオンラインで共通の部分: 卓・ヒント・できごとの見せ方・結果
import { choose, STYLES, plans, ruleOf, tenpaiInfo, unseen, hotTiles } from "./engine/ai.js?v=c7f18ad";
import { kindOf, tally, DRAGON, isRed } from "./engine/tiles.js?v=c7f18ad";
import { labelOf } from "./engine/options.js?v=c7f18ad";
import { change as rankChange } from "./ui/rank.js?v=c7f18ad";
import { rankAt } from "./engine/rank.js?v=c7f18ad";
import { rankOf } from "./engine/score.js?v=c7f18ad";
import { installTiles, mini } from "./ui/tile-art.js?v=c7f18ad";
import { View, sleep, yen } from "./ui/view.js?v=c7f18ad";
import { Director } from "./ui/director.js?v=c7f18ad";
import { play } from "./ui/sound.js?v=c7f18ad";

export const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search);
export const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem("dm." + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem("dm." + k, JSON.stringify(v)); } catch {} }, del: (k) => { try { localStorage.removeItem("dm." + k); } catch {} } };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const DRAGONS = ["kuro", "guren", "soukai", "hakugin"];
/** いまの卓のようす。online の間は、はやさは部屋の決まり・見るだけの早送りは全員が龍化したときだけ */
export const S = { me: 0, who: [{ id: "kuro", name: "あなた" }, { id: "guren", name: "紅蓮" }, { id: "soukai", name: "蒼海" }, { id: "hakugin", name: "白銀" }], speed: +Q.get("speed") || store.get("speed", 1), rush: 1, tips: store.get("tips", true), auto: Q.has("auto"), game: null, online: false, calls: true };
installTiles();
export const view = new View(S.me, S.who), dir = new Director(view, S.who); view.onResize = () => dir.resize(); view.onTap = () => play("tap", { gain: 0.5 });
export const setSeats = (me, who) => { S.me = me; S.who = who; view.seatAs(me, who); dir.who = who; };
const idle = (g) => (S.online ? g.p.every((p) => p.locked || p.out) : g.p[S.me].locked);
export const pace = () => ((S.game && idle(S.game) ? 0.72 : 1) / S.speed) * S.rush;
export const wait = (ms) => sleep(ms * pace());
export function note(text, ms = 2600) { const t = $("#toast"); t.textContent = text; t.classList.add("on"); clearTimeout(note.t); note.t = setTimeout(() => t.classList.remove("on"), ms); }
/** のこり時間（考える時間）。end: 終わる時刻 / ms: はじめの長さ。0 で消す。捨てるときも鳴くときも同じように出す */
let tick = null;
export function clock(end, ms = 0) {
  clearInterval(tick); const c = $("#clock"), b = $("#tbar"); c.textContent = ""; b.classList.remove("on"); if (!end) return;
  const f = () => { const left = Math.max(0, end - performance.now()), s = Math.ceil(left / 1000); c.textContent = `あと${s}秒`; c.classList.toggle("hurry", s <= 5); b.classList.toggle("hurry", s <= 5); b.style.setProperty("--p", Math.min(1, left / Math.max(1, ms))); }; b.classList.add("on"); f(); tick = setInterval(f, 200);
}
/** はい・いいえを聞く小窓（confirm は通信まで止めるので使わない） */
export const sure = (text, yes, no = "もどる") => new Promise((ok) => { const b = $("#sure"); b.innerHTML = `<div class="box"><p>${esc(text)}</p><div class="btns"><button class="gold" data-v="1">${yes}</button><button data-v="">${no}</button></div></div>`; b.classList.add("on"); b.onclick = (e) => { const x = e.target.closest("button"); if (!x && e.target !== b) return; b.classList.remove("on"); ok(!!x?.dataset.v); }; });

// ---- ヒント ----
const waitsHtml = (info, head, min = 1) => { const ks = info.kinds.filter((x) => x.points), any = ks.length >= 30, max = Math.max(0, ...ks.map((x) => x.points)), n = info.total + info.dragons; if (!info.kinds.length) return ""; if (!ks.length) return min > 1 ? `<b class="bad">${min === 13 ? "役満" : min + "翻"}しばり</b> この形では、まだ足りません` : `<b class="bad">役なし</b> この形だとリーチかツモでしかアガれません`; return `${head}<span class="ws">${any ? "<b>どの牌でも</b>" : ks.slice(0, 9).map((x) => mini(x.k, x.n ? "" : "none")).join("") + (ks.length > 9 ? `<b>ほか${ks.length - 9}</b>` : "")}${info.dragons ? mini(DRAGON) : ""}</span><span>のこり<b>${n}</b>枚・さいこう<b>${yen(max)}</b>点</span>`; };
function tenpai(g, hand) { const p = g.p[S.me], u = unseen(g, p), i = tenpaiInfo(g, p, hand, p.melds, u); i.dragons = Math.max(0, u[DRAGON]); return i; }
function aims(g) {
  const p = g.p[S.me], all = p.drawn === null ? p.hand : [...p.hand, p.drawn], { c, w } = tally(all);
  const L = plans(c, w, p.melds, p, ruleOf(g, p)).filter((q) => q.name !== "立直" && q.dist <= 4 && !q.short).map((q) => ({ ...q, v: q.value * 0.33 ** q.dist })).sort((a, b) => b.v - a.v), seen = new Set(), out = [];
  for (const q of L) if (!seen.has(q.name) && out.length < 3) { seen.add(q.name); out.push(`<span class="aim${q.value >= 32000 ? " y" : ""}">${q.name} <b>${q.dist <= 1 ? "テンパイ" : `あと${q.dist}枚`}</b></span>`); }
  return out.length ? `<i>ねらい</i>${out.join("")}` : "";
}
export const lockedHint = (g) => { const i = tenpai(g, g.p[S.me].hand); return waitsHtml(i, `<b class="gold">${g.p[S.me].wins.length ? "龍化中" : "リーチ中"}</b>`); };

/** 鳴きの画面を、この局はもう出さない */
export const setCalls = (v) => { S.calls = v; $("#nocall").classList.toggle("on", !v); };
export async function askMe(g) {
  const p = g.p[S.me], o = g.legal(S.me); if (S.auto) return choose(g, S.me, STYLES.soukai);
  if (!S.calls && g.phase === "react" && !o.some((a) => a.t === "ron")) return { t: "pass" };
  const rec = S.tips ? choose(g, S.me, STYLES.soukai) : null, acts = [], bad = hotTiles(g, S.me);
  const add = (k, label, sub, act, cls) => acts.push({ k, label, sub, act, cls, rec: !!rec && rec.t === act.t && !act.never && (act.t !== "discard") && (rec.k === undefined || rec.k === act.k) });
  for (const a of o) {
    if (a.t === "tsumo" || a.t === "ron") add(a.t, a.t === "tsumo" ? "ツモ" : "ロン", `${rankOf(a.result)} ${yen(a.result.points)}点`, a, "win");
    else if (a.t === "pon") add("pon", "ポン", mini(a.k), a); else if (a.t === "chi") { const got = kindOf(g.pending.id); add("chi" + a.k, "チー", [a.k, a.k + 1, a.k + 2].filter((k) => k !== got).map((k) => mini(k, "", isRed(p.hand.find((id) => kindOf(id) === k), g.opt.red))).join(""), a); }
    else if (a.t === "kita") add("kita", "北抜き", "1翻ふえて、もう1枚", a); else if (a.t === "kan" || a.t === "ankan" || a.t === "kakan") add("kan" + a.k, "カン", mini(a.k), a);
  }
  const riichi = new Set(o.filter((a) => a.riichi).map((a) => a.id)); if (riichi.size) { acts.push({ k: "riichi", label: "リーチ", sub: "手を固定して1翻", rec: !!rec && rec.riichi }); }
  if (g.phase === "react") { add("pass", "見送る", "", { t: "pass" }, "sub"); if (!o.some((a) => a.t === "ron")) add("never", "鳴かない", "この局はずっと", { t: "pass", never: true }, "sub"); }
  let base = S.tips ? aims(g) : "";
  const w = o.find((a) => a.t === "tsumo" || a.t === "ron");
  if (w) { const i = tenpai(g, p.hand); base = waitsHtml(i, p.wins.length ? "" : `<b class="gold">アガると手が固定</b>`); }
  const cache = new Map();
  const a = await view.ask({ discards: new Set(o.filter((a) => a.t === "discard" && !a.riichi).map((a) => a.id)), riichi, acts, base, danger: bad, rec: rec && rec.t === "discard" ? rec.id : null, info: (id) => { if (cache.has(id)) return cache.get(id); const all = [...p.hand, p.drawn].filter((x) => x !== id && x !== null), d = bad.get(kindOf(id)); let h = d ? `<b class="bad">きけん</b>前に<b>${yen(d)}</b>点でアガられた牌です ` : ""; const i = tenpai(g, all); if (i.kinds.length) h += waitsHtml(i, `<b class="gold">テンパイ</b>`, g.minOf(p)); cache.set(id, h); return h; } });
  if (a?.never) setCalls(false); return a;
}

/** できごとを順に見せる */
export async function show(g, events, alive = () => true) {
  for (const e of events) {
    if (!alive()) return; dir.pace = pace();
    if (e.t === "start" || e.t === "offer" || e.t === "ponturn") continue;
    if (e.t === "win") {
      view.apply(e); if (e.seat === S.me && e.first) view.hint(""); await dir.win(e, S.me);
      view.setCount(e.seat, e.count, ""); if (e.seat === S.me) view.hint(lockedHint(g));
    } else if (e.t === "out") { view.apply(e); await dir.out(e.seat); }
    else if (e.t === "end") { view.apply(e); await wait(700); }
    else {
      view.apply(e);
      if (e.t === "draw") { if (e.seat === S.me) { play("draw", { gain: 0.5 }); if (kindOf(e.id) === DRAGON) { view.pop(S.me, "龍牌！", "dragon"); play("riichi", { gain: 0.6 }); await wait(500); } await wait(g.p[S.me].locked ? 230 : 160); } else await wait(g.p[e.seat].locked ? 150 : 230); }
      else if (e.t === "discard") { play(Math.random() < 0.5 ? "tile" : "tile2", { gain: e.seat === S.me ? 0.9 : 0.55 }); if (e.riichi) { await dir.riichi(e.seat, e.double); view.setCount(e.seat, 0, "リーチ"); if (e.seat === S.me) view.hint(lockedHint(g)); } else await wait(g.p[e.seat].locked ? 210 : 300); }
      else if (e.t === "pon" || e.t === "chi" || e.t === "kita") await dir.call(e.seat, e.t); else if (e.t === "kan" || e.t === "ankan" || e.t === "kakan") await dir.call(e.seat, "kan");
      else if (e.t === "dora") { play("tap"); await wait(250); }
    }
  }
}
function advice(p, top) {
  if (!p.wins) return "アガれませんでした。おすすめの印（▼）の牌から捨てて、鳴きも使って早くテンパイするのがコツです。";
  if (p.lost > 60000) return `捨てた牌で合計${yen(p.lost)}点とられました。「危」の印は、龍化した相手がアガった牌です。同じ牌でまた当たるので、手に残しましょう。`;
  if (p.first <= 4000 && !top) return "最初のアガりが安いと、その手のまま固定されます。1回見送って、もっと高い手にするのも手です。";
  if (p.wins <= 2) return "待ちの牌が多い形でアガると、そのあと何度もアガれます。";
  return "アガるたびに1翻ずつ高くなります。早く龍化するか、役満まで待つか。次もどうぞ。";
}
const board = (sum, col) => `<ol>${sum.rank.map((s, i) => `<li class="${s === S.me ? "me" : ""}"><i>${i + 1}</i><img src="img/face-${S.who[s].id}.webp" alt=""><b class="${S.who[s].name.length > 5 ? "long" : ""}">${esc(S.who[s].name)}</b><div><strong>${yen(sum.p[s].points)}</strong><span class="${col ? (sum.p[s].got < 0 ? "minus" : "plus") : ""}">${col ? (sum.p[s].got < 0 ? "−" : "+") + yen(Math.abs(sum.p[s].got)) : `アガり${sum.p[s].wins}回`}</span></div></li>`).join("")}</ol>`;
/** 局と局のあいだ（東風戦・半荘戦）。sum: Match.close() の形。「次へ」を押すと終わる Promise */
export function between(sum) { const b = $("#between"); b.innerHTML = `<div class="box"><h2>${sum.name} おわり</h2>${board(sum, true)}<div class="btns"><button class="gold" id="nexthand">${sum.next}へ</button>${S.online ? "" : `<button id="stophand">やめる</button>`}</div><p id="restnote"></p></div>`; b.classList.add("on"); return new Promise((ok) => { $("#nexthand").onclick = ok; if (S.auto) setTimeout(ok, 400); }); }
/** 結果の画面。sum: Match.close() の形・btns: 下に置くボタンの HTML */
export function result(sum, btns, foot = "") {
  const O = S.game.opt, bk = `best.${O.seats}.${O.points}`, rank = sum.rank, me = S.me, my = rank.indexOf(me) + 1, p = sum.p[me], best = p.best, rec = store.get(bk, bk === "best.4.150000" ? store.get("best", 0) : 0), own = S.online && O.carry && sum.start, nb = !own && p.points > rec; if (nb) store.set(bk, p.points); store.set("games", store.get("games", 0) + 1);
  $("#result").innerHTML = `<div class="box"><h2 class="r${my}">${p.out ? "撃沈" : my + "<small>位</small>"}</h2>${own ? rankChange(sum.start[me], Math.max(0, p.points)) : ""}${board(sum)}
  <dl><div><dt>アガり</dt><dd>${p.wins}<small>回</small></dd></div><div><dt>役満</dt><dd>${p.ym}<small>回</small></dd></div>${own ? `<div><dt>最高の連龍</dt><dd>${p.combo}<small>連</small></dd></div>` : `<div><dt>自己ベスト<br><small>${O.seats}人・${labelOf("points", O.points)}</small></dt><dd>${yen(Math.max(rec, p.points))}${nb && rec ? "<em>更新</em>" : ""}</dd></div>`}</dl>
  ${best ? `<p class="bestw">いちばん高かったアガり<br><b>${best.list.map((y) => y.name + (y.han > 1 && /ドラ|龍/.test(y.name) ? y.han : "")).slice(0, 6).join("・")}</b> <span>${rankOf(best)} ${yen(best.points)}点</span></p>` : ""}<p class="adv">${advice(p, my === 1)}</p>${foot}<div class="btns">${btns}</div></div>`;
  if (own && rankAt(Math.max(0, p.points)) > rankAt(sum.start[me])) play("yakuman", { gain: 0.45 }); $("#result").classList.add("on"); window.__result = { my, sunk: p.out, wins: p.wins, ym: p.ym, points: p.points };
}
