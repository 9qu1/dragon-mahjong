// 入口: タイトル・コンピュータ戦の進行（1局・東風戦・半荘戦）・上のボタン。オンラインは online.js
import { Match } from "./engine/match.js?v=c7f18ad";
import { choose, slip, STYLES } from "./engine/ai.js?v=c7f18ad";
import { norm, MISS } from "./engine/options.js?v=c7f18ad";
import { $, Q, S, store, view, dir, setSeats, pace, wait, show, askMe, result, between, sure, clock, setCalls } from "./desk.js?v=c7f18ad";
import { unlock, play, ready } from "./ui/sound.js?v=c7f18ad";
import { initMixer } from "./ui/mixer.js?v=c7f18ad";
import { initSetup, openSetup, closeSetup } from "./ui/setup.js?v=c7f18ad";
import { initOnline } from "./online.js?v=c7f18ad";
import { me } from "./me.js?v=c7f18ad";
import { plate, table as rankTable } from "./ui/rank.js?v=c7f18ad";
import { initCard } from "./card.js?v=c7f18ad";

const ME = 0, ALL = S.who; let opt = norm(store.get("opt", null)); if (Q.has("opt")) try { opt = norm(JSON.parse(Q.get("opt"))); } catch {}
const ai = (g, s) => slip(g, s, choose(g, s, STYLES[S.who[s].id] || STYLES.soukai), MISS[g.opt.cpu]);
let run = 0; const loaded = dir.load(); loaded.then(() => { document.body.classList.add("ready"); if (!document.body.classList.contains("playing")) dir.embers(true); });

/** 卓を出す（タイトルや結果をしまう） */
function openDesk(name = "") { run++; unlock(); dir.embers(false); $("#round").textContent = name; dir.clear(); dir.seen.clear(); for (const s of ["#result", "#between", "#title", "#lobby", "#card"]) $(s).classList.remove("on"); document.body.classList.add("playing"); view.hint(""); $("#acts").innerHTML = ""; clock(0); setCalls(true); closeSetup(); return run; }
/** 自分の番。考える時間を決めていれば、時間切れのときはおすすめの手を代わりに打つ（鳴くかどうかを聞かれているときも同じ長さ） */
async function myTurn(g, id) {
  const ms = opt.limit * 1000; if (!ms || S.auto) return askMe(g); let t = null;
  const late = new Promise((ok) => (t = setTimeout(() => ok("late"), ms))); clock(performance.now() + ms, ms); const mine = askMe(g), r = await Promise.race([mine, late]); clearTimeout(t); clock(0);
  if (r !== "late") return r; if (view.askNow) view.cancelAsk(); return id === run ? choose(g, ME, STYLES.soukai) : null;
}
async function start() {
  const cpu = ALL.slice(1); if (opt.seats === 3) cpu.splice(Q.has("seed") ? 2 : (Math.random() * 3) | 0, 1); const WHO = [ALL[0], ...cpu];
  S.online = false; S.speed = +Q.get("speed") || store.get("speed", 1); S.rush = 1; setSeats(ME, WHO); document.body.classList.remove("online"); const m = new Match({ opt, seed: Q.has("seed") ? +Q.get("seed") : undefined, dealer: Q.has("seed") ? 0 : (Math.random() * opt.seats) | 0 });
  window.kazoe?.("play"); for (;;) { const fin = await hand(m); if (!fin) return; if (!fin.last) { const id = run, next = between(fin); $("#stophand").onclick = async () => { if (await sure("対局をやめて、タイトルにもどりますか？", "やめる", "つづける")) home(); }; await next; if (id !== run) return; continue; } result(fin, `<button class="gold" id="again">${m.hands > 1 ? "もう一度" : "もう1局"}</button><button id="reset">設定</button><button id="home">タイトルへ</button>`); $("#again").onclick = start; $("#reset").onclick = setup; $("#home").onclick = home; return; }
}
/** 1局打つ。途中でやめたら null */
async function hand(m) {
  const g = (S.game = m.next()), id = openDesk(m.name); view.reset(g); dir.pace = pace(); await loaded; if (!m.i) await dir.opening(); await dir.round(m.name); if (id !== run) return null; g.start(); let n = 0;
  while (id === run) {
    const from = n; n = g.events.length; await show(g, g.events.slice(from, n), () => id === run); if (id !== run) return null;
    if (g.phase === "end" || g.p[ME].out) break;
    if (g.phase === "act") { const s = g.turn, p = g.p[s]; const a = p.locked ? g.auto(s) : s === ME ? await myTurn(g, id) : (await wait(140), ai(g, s)); if (id !== run) return null; g.act(s, a); }
    else for (const s of Object.keys(g.pending.opts).map(Number).sort((a, b) => (a === ME) - (b === ME))) { if (g.phase !== "react") break; const a = g.p[s].locked ? g.auto(s) : s === ME ? await myTurn(g, id) : ai(g, s); if (id !== run) return null; g.act(s, a); }
  }
  let guard = 0; while (g.phase !== "end" && guard++ < 3000) { const s = g.phase === "act" ? g.turn : +Object.keys(g.pending.opts).find((x) => !(x in g.pending.ans)); g.act(s, ai(g, s)); }
  await wait(500); return id === run ? m.close() : null;
}
function home() { run++; if (view.askNow) view.cancelAsk(); S.game = null; S.online = false; dir.clear(); for (const s of ["#result", "#between", "#lobby", "#card"]) $(s).classList.remove("on"); document.body.classList.remove("playing", "online"); $("#title").classList.add("on"); $("#hint").innerHTML = ""; $("#acts").innerHTML = ""; clock(0); setCalls(true); closeSetup(); dir.embers(true); }
/** 対局の前の設定。前に選んだものを覚えている */
function setup() { unlock(); openSetup({ online: false, get: () => opt, set: (n) => { opt = n; store.set("opt", n); }, edit: () => true, go: start }); }
const card = initCard(), online = initOnline({ openDesk, home, loaded, card });
const mine = () => ($("#mine").innerHTML = plate(me.data)); me.on(mine); mine(); if (me.data.known) me.refresh();

// ---- ボタン ----
initSetup(); $("#ranklist").innerHTML = rankTable(); $("#play").onclick = setup; $("#nocall").onclick = () => setCalls(true); $("#friends").onclick = () => { unlock(); online.open(); }; $("#match").onclick = () => { unlock(); online.openMatch(); }; $("#mine").onclick = $("#tocard").onclick = () => { unlock(); card.open(); };
$("#quit").onclick = async () => { if (S.online) return online.quit(); if (await sure("対局をやめて、タイトルにもどりますか？", "やめる", "つづける")) home(); };
const sheet = (on) => $("#rules").classList.toggle("on", on); $("#how").onclick = $("#help").onclick = () => { unlock(); sheet(true); }; $("#close").onclick = () => sheet(false); $("#rules").onclick = (e) => { if (e.target.id === "rules") sheet(false); };
const who = (on) => $("#credits").classList.toggle("on", on); $("#who").onclick = () => who(true); $("#whoclose").onclick = () => who(false); $("#credits").onclick = (e) => { if (e.target.id === "credits") who(false); };
const ui = () => { $("#spd").textContent = `はやさ ${store.get("speed", 1)}`; $("#tip").textContent = S.tips ? "おすすめ あり" : "おすすめ なし"; };
$("#spd").onclick = () => { const v = store.get("speed", 1); S.speed = v >= 2 ? 1 : v + 0.5; store.set("speed", S.speed); ui(); }; initMixer(); $("#tip").onclick = () => { S.tips = !S.tips; store.set("tips", S.tips); ui(); };
addEventListener("pointerdown", unlock); // 読み込み直して卓にもどった人も、どこかを押せば音が出る
ui(); window.__dm = { S, get game() { return S.game; }, view, dir, start, setup, home, online, me, card, get opt() { return opt; }, set opt(v) { opt = norm(v); }, heard: () => ({ よみこみ: ready(), ...play.log }) };
if (Q.has("go")) start(); else online.resume();
