// オンライン: 友達の部屋・マッチング（知らない人と）の画面と、サーバーから届く対局を順に見せる係。点や手の計算はサーバー側
import { $, S, esc, store, view, dir, setSeats, pace, show, askMe, result, between, sure, note, clock, setCalls, DRAGONS, lockedHint } from "./desk.js?v=e76fa69";
import { brief, listOf, OPTIONS } from "./engine/options.js?v=e76fa69";
import { RANKS, rankAt } from "./engine/rank.js?v=e76fa69";
import { me } from "./me.js?v=e76fa69";
import { plate, gauge, emblem } from "./ui/rank.js?v=e76fa69";
import { openSetup, closeSetup, refreshSetup } from "./ui/setup.js?v=e76fa69";
import { makeMirror, applyState } from "./engine/mirror.js?v=e76fa69";
import { sleep, yen } from "./ui/view.js?v=e76fa69";
import { createClient } from "./net.js?v=e76fa69";

const FAST = +new URLSearchParams(location.search).get("speed"); // 試験用の早送り（部屋に入ると住所が変わるので、はじめに読んでおく）
const LENS = listOf(OPTIONS.find((o) => o.k === "len"), true);
/** 部屋コードを読み取る。コードだけでも、招待リンクや、リンクの入った文をそのまま貼っても通る */
export function codeOf(v) { const s = String(v || "").normalize("NFKC"), m = /[?&]r=([a-z0-9]{4})(?![a-z0-9])/i.exec(s); return m ? m[1].toUpperCase() : /https?:|[?&=]/i.test(s) ? "" : s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); }
export function initOnline({ openDesk, home, loaded, card }) {
  const T = { gid: null, n: 0, rx: 0, q: [], epoch: 0, wake: null, ms: 30000, fin: null, busy: false, rest: 0, tick: null, len: 1 }; let st = null, screen = "", mode = "door", line = null, counts = [0, 0, 0], invite = codeOf(new URLSearchParams(location.search).get("r"));
  const page = location.origin + location.pathname.replace(/[^/]*$/, "");
  const net = createClient({ onState, onLeft, onBoard, onPart, onWait, where: () => ({ gid: T.gid, n: T.rx }) });
  const host = () => st && st.hostId === st.you, url = (c) => history.replaceState(null, "", c ? `?r=${c}` : location.pathname);

  // ---- 部屋の画面 ----
  function open(m = "door") { mode = m; screen = "lobby"; $("#title").classList.remove("on"); $("#lobby").classList.add("on"); draw(); }
  function draw() {
    if (mode === "match" || st?.kind === "match") return drawMatch(); const box = $("#lobby .box"), key = st ? "room" : "door";
    if (box.dataset.key !== key) { box.dataset.key = key; box.className = "box"; box.innerHTML = st ? `<h2>友達と対戦</h2><div class="code"><small>部屋コード</small><b id="code"></b><button id="copycode">コードをコピー</button><button id="share">リンクを送る</button></div><div id="slots"></div><div id="opts"></div><p id="wait"></p><div class="btns"><button class="gold" id="go">はじめる</button><button id="leave">部屋から出る</button></div>`
      : `<h2>友達と対戦</h2><label>あなたの名前<input id="name" maxlength="8" autocomplete="nickname" placeholder="8文字まで"></label><button class="gold" id="make">部屋を作る</button><div class="or">友達の部屋に入る</div><div class="joinrow"><input id="incode" maxlength="300" placeholder="部屋コードかリンク" aria-label="部屋コード（4文字）か、招待リンク" autocapitalize="characters" autocomplete="off" inputmode="latin" enterkeyhint="go"><button id="join">入る</button></div><button class="tohome" id="toback">もどる</button>`; st ? wireRoom() : wireDoor(); }
    if (!st) return; const inGame = st.table && !st.table.done, H = host();
    $("#code").textContent = st.code;
    const html = DRAGONS.map((d) => { const m = st.members.find((x) => x.dragon === d), mine = m?.id === st.you; return `<div class="slot ${m ? "" : "free"} ${mine ? "mine" : ""} ${m && !m.on ? "off" : ""}" data-d="${d}"><img src="img/face-${d}.webp" alt="">${m && st.opt.carry ? emblem(m.pts, "emb") : ""}<div><b class="${m && m.name.length > 5 ? "long" : ""}">${m ? esc(m.name) : "空き"}</b><small>${m ? (m.id === st.hostId ? "ホスト " : "") + (m.away ? "離席中 " : "") + (st.opt.carry ? yen(m.pts) + "点" : m.first ? `1位${m.first}回` : "") : inGame ? "" : `押すと変更`}</small></div>${H && m && !mine && !inGame ? `<button class="kick" data-id="${m.id}" aria-label="外す">×</button>` : ""}</div>`; }).join(""); if ($("#slots").innerHTML !== html) $("#slots").innerHTML = html;
    const N = st.opt.seats, o = `<p>${brief(st.opt, true).map((x) => `<span>${x}</span>`).join("")}</p><button id="setopen">${H && !inGame ? "設定を変える" : "設定を見る"}</button>`; if ($("#opts").innerHTML !== o) $("#opts").innerHTML = o;
    const n = st.members.filter((m) => !m.away).length, go = $("#go"); go.hidden = !H || inGame; go.disabled = n < 2 || T.busy; go.textContent = "はじめる";
    $("#wait").textContent = inGame ? "いま対局中です。終わったら、次の対局から入れます" : n < 2 ? "部屋コードかリンクを友達に送ってください。2人から始められます" : H ? (n < N ? `${n}人と、コンピュータ${N - n}人で始めます` : `${N}人そろいました`) : "ホストが始めるのを待っています";
  }
  function wireDoor() {
    const nm = $("#name"), ic = $("#incode"), busy = async (b, f) => { if (b.disabled) return; const name = nm.value.trim(); if (!name) { note("名前を入れてね"); nm.focus(); return; } store.set("name", name); b.disabled = true; const r = await f(name); b.disabled = false; if (r) { invite = ""; url(r.code); if (b.id === "make" && store.get("ropt2")) net.emitAck("room:opt", { all: store.get("ropt2") }); } };
    nm.value = store.get("name", ""); ic.value = invite; $("#make").onclick = () => busy($("#make"), (n) => net.create(n)); ic.oninput = () => { if (/[?&]r=/i.test(ic.value)) { const c = codeOf(ic.value); if (c) { ic.value = c; note(`リンクから、部屋コード「${c}」を読み取りました`); } } }; $("#join").onclick = () => { const c = codeOf(ic.value); if (c.length < 4) { note(/https?:/i.test(ic.value) ? "このリンクには部屋コードがありません" : "部屋コード（4文字）か、招待リンクを入れてね"); ic.focus(); return; } ic.value = c; busy($("#join"), (n) => net.join(c, n)); };
    ic.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) $("#join").click(); }; $("#toback").onclick = () => { invite = ""; url(""); home(); };
    $("#lobby .box").classList.toggle("invited", !!invite); if (invite) { $("#lobby .or").textContent = `部屋「${invite}」に招待されています`; }
  }
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); note(ok); } catch { note(text, 8000); } };
  function wireRoom() {
    $("#copycode").onclick = () => copy(st.code, `部屋コード「${st.code}」をコピーしました`);
    $("#share").onclick = async () => { const link = `${page}?r=${st.code}`; if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ text: `ドラゴン麻雀で対戦しよう（部屋コード ${st.code}）`, url: link }); } catch {} return; } copy(link, "招待リンクをコピーしました"); };
    $("#slots").onclick = (e) => { const k = e.target.closest(".kick"), s = e.target.closest(".slot.free"); if (k) return sure("この人を部屋から外しますか？", "外す").then((y) => y && net.emitAck("room:kick", { id: k.dataset.id })); if (s && !(st.table && !st.table.done)) net.emitAck("room:dragon", { dragon: s.dataset.d }); };
    // 設定は部屋（サーバー）が持つ。変えられるのはホストだけ。ホストの画面は、次の部屋のために覚えておく
    $("#opts").onclick = (e) => { if (e.target.closest("button")) openSetup({ online: true, get: () => st.opt, edit: () => !!host() && !(st.table && !st.table.done), set: async (n, k, v) => { const r = await net.emitAck("room:opt", k ? { k, v } : { all: n }); if (r?.ok) store.set("ropt2", st.opt); refreshSetup(); } }); };
    $("#go").onclick = begin; $("#leave").onclick = quitRoom;
  }
  // ---- マッチング ----
  function openMatch() { line = null; T.len = store.get("mlen", 1); open("match"); polls(); }
  /** 待っている人の数を、並ぶ前の画面にも出す（6秒ごと） */
  async function polls() { clearTimeout(polls.t); if (screen !== "lobby" || mode !== "match" || net.queue || st) return; if (!document.hidden) { const r = await me.refresh(); if (r?.waiting) { counts = r.waiting; if (screen === "lobby" && mode === "match") draw(); } } polls.t = setTimeout(polls, 6000); }
  function drawMatch() {
    const box = $("#lobby .box"), key = net.queue || st ? "line" : "match";
    if (box.dataset.key !== key) {
      box.dataset.key = key; box.className = "box"; clearInterval(T.tick);
      if (key === "match") {
        box.className = "box seekbox"; box.innerHTML = `<h2>オンライン対戦</h2><div class="rankcard" id="mrank"></div><label>あなたの名前<input id="name" maxlength="8" autocomplete="nickname" placeholder="8文字まで"></label><div class="lens" role="group" aria-label="長さ">${LENS.map(([v, t]) => `<button data-len="${v}">${t}<small></small></button>`).join("")}</div><button class="gold" id="find">対局をさがす</button><p class="tiny">4人そろえばすぐ始まります。20秒待っても足りない席には、強いコンピュータが入ります</p><button class="tohome" id="toback">もどる</button>`;
        const nm = $("#name"); nm.value = store.get("name", ""); $(".lens").onclick = (e) => { const b = e.target.closest("button"); if (b) { T.len = +b.dataset.len; store.set("mlen", T.len); draw(); } }; $("#toback").onclick = home; $("#find").onclick = find;
      } else { box.innerHTML = `<h2>対局をさがしています</h2><p class="tiny" id="mlen"></p><div id="slots"></div><p id="wait"></p><button class="tohome" id="stop">やめる</button>`; $("#stop").onclick = () => { net.unline(); line = null; draw(); polls(); }; T.tick = setInterval(left, 250); }
    }
    if (key === "match") { $("#mrank").innerHTML = plate(me.data) + gauge(me.data.pts); for (const b of document.querySelectorAll(".lens button")) { b.setAttribute("aria-pressed", +b.dataset.len === T.len); b.querySelector("small").textContent = counts[b.dataset.len] ? `${counts[b.dataset.len]}人待ち` : "待ちなし"; } return; }
    $("#mlen").textContent = `${LENS[line?.len ?? T.len][1]}・4人打ち・自分の点棒`; const used = new Set(), who = (line?.who || []).map((w) => { const d = [w.dragon, ...DRAGONS].find((x) => DRAGONS.includes(x) && !used.has(x)); used.add(d); return { ...w, dragon: d }; }), rest = DRAGONS.filter((d) => !used.has(d));
    const html = [0, 1, 2, 3].map((i) => { const w = who[i]; return `<div class="slot ${w ? "" : "seek"} ${w && i === line.me ? "mine" : ""}"><img src="img/face-${w ? w.dragon : rest[i - who.length]}.webp" alt="">${w ? emblem(w.pts, "emb") : ""}<div><b class="${w && w.name.length > 5 ? "long" : ""}">${w ? esc(w.name) : "募集中"}</b><small>${w ? yen(w.pts) + "点" : ""}</small></div></div>`; }).join(""); if ($("#slots").innerHTML !== html) $("#slots").innerHTML = html; left();
  }
  function left() { const e = $("#wait"); if (!e || (!net.queue && !st)) return; const s = line ? Math.ceil((line.end - performance.now()) / 1000) : 0; const t = st ? "そろいました。始まります" : !line ? "つないでいます…" : s > 0 ? `あと${s}秒で、強いコンピュータが入ります` : "まもなく始まります"; if (e.textContent !== t) e.textContent = t; }
  async function find() { const b = $("#find"), nm = $("#name"), name = nm.value.trim(); if (b.disabled) return; if (!name) { note("名前を入れてね"); nm.focus(); return; } store.set("name", name); b.disabled = true; await net.line({ name, len: T.len, dragon: store.get("face", "") }); b.disabled = false; if (screen === "lobby") draw(); }
  function onWait(x) { counts = x.n; line = { ...x, end: performance.now() + x.left }; if (screen === "lobby") draw(); }

  async function begin() { if (T.busy) return; T.busy = true; for (const b of document.querySelectorAll("#go,#again")) b.disabled = true; await net.emitAck("game:start"); T.busy = false; for (const b of document.querySelectorAll("#go,#again")) b.disabled = false; if (screen === "lobby") draw(); }
  function quitRoom() { closeSetup(); net.leave(); st = null; reset(); url(""); home(); }
  async function quit() { const mid = st?.table && !st.table.done, own = mid && st.opt.carry; if (await sure((st?.kind === "match" ? "対局から出ますか？" : "部屋から出ますか？") + (mid ? ` あなたの代わりにコンピュータが${own ? "最後まで打ち、結果はあなたの点棒に入ります" : "打ちます"}` : ""), "出る", "つづける")) quitRoom(); }
  function reset() { T.epoch++; T.gid = null; T.n = T.rx = 0; T.q = []; T.fin = null; T.rest = 0; line = null; clearInterval(T.tick); clearTimeout(polls.t); T.wake?.(); if (view.askNow) view.cancelAsk(); clock(0); screen = ""; $("#lobby .box").dataset.key = ""; $("#idle").classList.remove("on"); }

  function onState(v) {
    const first = !st; st = v; refreshSetup();
    if (v.kind === "match") { if (v.table?.done && !T.gid) { quitRoom(); me.refresh(); return note("前の対局は終わりました。結果は点棒に入っています", 5000); } if (screen === "lobby") draw(); if (screen === "desk") marks(); if (screen === "between") resting(); return; }
    if (first && screen !== "desk") open(); else if (screen === "lobby") draw(); if (screen === "desk") marks(); if (first) url(v.code); if (screen === "between") resting();
    if (screen === "result") foot();
  }
  function onLeft(why) { closeSetup(); st = null; reset(); url(""); home(); if (why) note(why, 5000); }
  const seatOf = () => st?.table?.gid === T.gid ? st.table.seats : null;
  function marks() { const s = seatOf(); if (!s) return; s.forEach((x, i) => { const m = x.mid && st.members.find((y) => y.id === x.mid); view.mark(i, i === S.me ? "" : x.cpu ? "CPU" : m?.away ? "離席" : x.idle ? "代打" : ""); }); $("#idle").classList.toggle("on", !!s[S.me]?.idle && !st.table.done); }

  // ---- 届いた対局を、順に見せる ----
  function onBoard(b) {
    if (b.fin && T.gid === b.gid && T.fin) return; // もう結果を見ている
    reset(); T.gid = b.gid; T.n = T.rx = b.n; T.ms = b.left; T.fin = b.fin; T.rest = performance.now() + (b.rest || 0); screen = "desk"; const id = T.epoch, g = applyState(makeMirror(b.me, b.opt), b.st);
    S.online = true; S.speed = FAST || b.opt.speed; S.rush = 1; document.body.classList.add("online"); setSeats(b.me, b.seats.map((s, i) => ({ id: s.dragon, name: s.name, rank: b.opt.carry && !s.cpu ? RANKS[rankAt(b.start[i])].k : "" }))); S.game = g; openDesk(b.name); view.reset(g); marks(); loop(id, g, b.n === 0, b);
  }
  function onPart(m) {
    if (m.gid !== T.gid) return T.gid || st?.table?.gid === m.gid ? net.resync() : undefined; if (m.n <= T.rx) return; if (m.n0 > T.rx) return net.resync();
    if (m.n0 < T.rx) m.ev = m.ev.slice(T.rx - m.n0); T.rx = m.n; if (m.fin) T.rest = performance.now() + (m.rest || 0); T.q.push(m); if (view.askNow) view.cancelAsk(); T.wake?.();
  }
  async function loop(id, g, fresh, b) {
    const on = () => id === T.epoch; await loaded; if (!on()) return;
    if (fresh) { dir.pace = pace(); if (!b.hand) { window.kazoe?.("play", T.gid); await dir.opening(); } await dir.round(b.name); } else { g.p.forEach((p) => p.wins.length && !p.out && dir.pet(p.seat, p.wins.length)); if (g.p[g.me].locked) view.hint(lockedHint(g)); net.fast("game:ack", { gid: T.gid, n: T.n }); if (T.fin) return ending(id); if (!T.q.length) await turn(id, g); }
    while (on()) {
      if (!T.q.length) await new Promise((r) => (T.wake = r)); T.wake = null; if (!on()) return; const m = T.q.shift(); if (!m) continue; applyState(g, m.st);
      // 画面を見ていない・遅れているときは、動きを省いて追いつく
      const more = T.q.reduce((a, x) => a + x.ev.length, 0), cut = document.hidden ? m.ev.length : Math.min(m.ev.length, Math.max(0, m.ev.length + more - 8)); // 見せるのは最後の8つまで
      skim(m.ev.slice(0, cut)); if (cut < m.ev.length) { S.rush = more || cut ? 0.4 : 1; await show(g, m.ev.slice(cut), on); S.rush = 1; } if (!on()) return;
      T.n = m.n; T.ms = m.ms; if (m.fin) T.fin = m.fin; net.fast("game:ack", { gid: T.gid, n: T.n }); if (T.fin && !T.q.length) return ending(id); if (!T.q.length) await turn(id, g);
    }
  }
  function skim(ev) { for (const e of ev) { view.apply(e); if (e.t === "win") { if (e.ura) view.setUra(e.ura); view.setPoints(e.points); view.setCount(e.seat, e.count, ""); dir.pet(e.seat, e.count); } else if (e.t === "discard" && e.riichi) view.setCount(e.seat, 0, "リーチ"); else if (e.t === "out") dir.petGone(e.seat); } }
  async function turn(id, g) {
    const n = T.n, ms = Math.max(T.ms, g.opt.limit * 1000), end = performance.now() + T.ms, on = () => id === T.epoch && !T.q.length && T.n === n;
    while (on() && !g.p[g.me].locked && g.legal(g.me).length) {
      clock(end, ms); const a = await askMe(g); clock(0); if (!a || !on()) return;
      const r = await net.emitAck("game:act", { gid: T.gid, n, a: { t: a.t, id: a.id, k: a.k, riichi: !!a.riichi } }); if (r) { if (r.late) net.resync(); return; } if (!net.connected) await sleep(400);
    }
  }
  async function ending(id) { await sleep(500 * pace()); if (id !== T.epoch) return; clock(0); $("#idle").classList.remove("on");
    if (!T.fin.last) { screen = "between"; between(T.fin); const b = $("#nexthand"); b.onclick = async () => { b.disabled = true; if (!(await net.emitAck("game:next", { gid: T.gid }))) b.disabled = false; }; if (S.auto) b.click(); clearInterval(T.tick); T.tick = setInterval(resting, 250); return resting(); }
    screen = "result"; result(T.fin, "", `<p id="next"></p>`); foot(); if (st?.kind === "match") setTimeout(() => { if (id === T.epoch && screen === "result" && st) { net.leave(); st = null; me.refresh(); } }, 2500); // 結果が入ったら席を返す（開き直したときに、前の卓へもどらないように）
  }
  /** 局と局のあいだ: 残り秒と、「次へ」を押した人の数 */
  function resting() { const e = $("#restnote"), l = (seatOf() || []).filter((x) => x.mid && !st.members.find((m) => m.id === x.mid)?.away); if (!e) return; const s = Math.max(0, Math.ceil((T.rest - performance.now()) / 1000)), n = l.filter((x) => x.ready).length, t = `${l.length > 1 ? `準備できた人 ${n}/${l.length}・` : ""}${s ? `あと${s}秒で次の局へ` : "まもなく始まります"}`; if (e.textContent !== t) e.textContent = t; }
  const toCard = () => ($("#getcard").onclick = () => card.open());
  function foot() {
    const b = $("#result .btns"); if (!b || !st) return; if (st.kind === "match") { if (b.dataset.key === "m") return; b.dataset.key = "m"; b.innerHTML = `<button class="gold" id="more">もう一度さがす</button><button id="getcard">名刺を作る</button><button id="tohome2">タイトルへ</button>`; toCard(); $("#more").onclick = async () => { quitRoom(); openMatch(); await find(); }; $("#tohome2").onclick = quitRoom; return; }
    const H = host(), key = `${H}${st.members.filter((m) => !m.away).length > 1}`; if (b.dataset.key === key) return; b.dataset.key = key; b.innerHTML = `${H ? `<button class="gold" id="again">${st.opt.len ? "もう一度" : "もう1局"}</button>` : ""}${st.opt.carry ? `<button id="getcard">名刺を作る</button>` : ""}<button id="toroom">部屋へ</button>`; if (st.opt.carry) toCard(); $("#next").textContent = H ? "" : "ホストが次の対局を始めるのを待っています"; if (H) $("#again").onclick = begin; $("#toroom").onclick = () => { $("#result").classList.remove("on"); document.body.classList.remove("playing"); dir.clear(); dir.embers(true); open(); }; }
  $("#idle button").onclick = () => net.emitAck("game:back");
  return { open: () => open(), openMatch, quit, net, T, get state() { return st; }, get screen() { return screen; }, resume() { if (net.seat && (!invite || invite === net.seat.code)) { net.resume(); note(net.seat.kind === "match" ? "対局にもどっています…" : "部屋にもどっています…"); } else if (invite) open(); } };
}
