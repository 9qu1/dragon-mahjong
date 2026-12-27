// 友達と対戦: 部屋の画面と、サーバーから届く対局を順に見せる係。点や手の計算はサーバー側
import { $, S, esc, store, view, dir, setSeats, pace, show, askMe, result, sure, note, clock, setCalls, DRAGONS, lockedHint } from "./desk.js?v=f3aac98";
import { brief } from "./engine/options.js?v=f3aac98";
import { openSetup, closeSetup, refreshSetup } from "./ui/setup.js?v=f3aac98";
import { makeMirror, applyState } from "./engine/mirror.js?v=f3aac98";
import { sleep } from "./ui/view.js?v=f3aac98";
import { createClient } from "./net.js?v=f3aac98";

const FAST = +new URLSearchParams(location.search).get("speed"); // 試験用の早送り（部屋に入ると住所が変わるので、はじめに読んでおく）
export function initOnline({ openDesk, home, loaded }) {
  const T = { gid: null, n: 0, rx: 0, q: [], epoch: 0, wake: null, ms: 30000, fin: null, busy: false }; let st = null, screen = "", invite = (new URLSearchParams(location.search).get("r") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  const page = location.origin + location.pathname.replace(/[^/]*$/, "");
  const net = createClient({ onState, onLeft, onBoard, onPart, where: () => ({ gid: T.gid, n: T.rx }) });
  const host = () => st && st.hostId === st.you, url = (c) => history.replaceState(null, "", c ? `?r=${c}` : location.pathname);

  // ---- 部屋の画面 ----
  function open() { screen = "lobby"; $("#title").classList.remove("on"); $("#lobby").classList.add("on"); draw(); }
  function draw() {
    const box = $("#lobby .box"), key = st ? "room" : "door";
    if (box.dataset.key !== key) { box.dataset.key = key; box.innerHTML = st ? `<h2>友達と対戦</h2><div class="code"><small>合言葉</small><b id="code"></b><button id="share">友達を招待</button></div><div id="slots"></div><div id="opts"></div><p id="wait"></p><div class="btns"><button class="gold" id="go">はじめる</button><button id="leave">部屋から出る</button></div>`
      : `<h2>友達と対戦</h2><label>あなたの名前<input id="name" maxlength="8" autocomplete="nickname" placeholder="8文字まで"></label><button class="gold" id="make">部屋を作る</button><div class="or">友達の部屋に入る</div><div class="joinrow"><input id="incode" maxlength="4" placeholder="合言葉 4文字" autocapitalize="characters" autocomplete="off" inputmode="latin"><button id="join">入る</button></div><button class="tohome" id="toback">もどる</button>`; st ? wireRoom() : wireDoor(); }
    if (!st) return; const inGame = st.table && !st.table.done, H = host();
    $("#code").textContent = st.code;
    const html = DRAGONS.map((d) => { const m = st.members.find((x) => x.dragon === d), mine = m?.id === st.you; return `<div class="slot ${m ? "" : "free"} ${mine ? "mine" : ""} ${m && !m.on ? "off" : ""}" data-d="${d}"><img src="img/face-${d}.webp" alt=""><div><b class="${m && m.name.length > 5 ? "long" : ""}">${m ? esc(m.name) : "空き"}</b><small>${m ? (m.id === st.hostId ? "ホスト " : "") + (m.away ? "離席中 " : "") + (m.first ? `1位${m.first}回` : "") : inGame ? "" : `押すと変更`}</small></div>${H && m && !mine && !inGame ? `<button class="kick" data-id="${m.id}" aria-label="外す">×</button>` : ""}</div>`; }).join(""); if ($("#slots").innerHTML !== html) $("#slots").innerHTML = html;
    const N = st.opt.seats, o = `<p>${brief(st.opt, true).map((x) => `<span>${x}</span>`).join("")}</p><button id="setopen">${H && !inGame ? "設定を変える" : "設定を見る"}</button>`; if ($("#opts").innerHTML !== o) $("#opts").innerHTML = o;
    const n = st.members.filter((m) => !m.away).length, go = $("#go"); go.hidden = !H || inGame; go.disabled = n < 2 || T.busy; go.textContent = "はじめる";
    $("#wait").textContent = inGame ? "いま対局中です。終わったら、次の局から入れます" : n < 2 ? "「友達を招待」でリンクを送ってください。2人から始められます" : H ? (n < N ? `${n}人と、コンピュータ${N - n}人で始めます` : `${N}人そろいました`) : "ホストが始めるのを待っています";
  }
  function wireDoor() {
    const nm = $("#name"), ic = $("#incode"), busy = async (b, f) => { if (b.disabled) return; const name = nm.value.trim(); if (!name) { note("名前を入れてね"); nm.focus(); return; } store.set("name", name); b.disabled = true; const r = await f(name); b.disabled = false; if (r) { invite = ""; url(r.code); if (b.id === "make" && store.get("ropt")) net.emitAck("room:opt", { all: store.get("ropt") }); } };
    nm.value = store.get("name", ""); ic.value = invite; $("#make").onclick = () => busy($("#make"), (n) => net.create(n)); $("#join").onclick = () => { if (ic.value.trim().length < 4) { note("合言葉を4文字入れてね"); ic.focus(); return; } busy($("#join"), (n) => net.join(ic.value.trim(), n)); };
    ic.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) $("#join").click(); }; $("#toback").onclick = () => { invite = ""; url(""); home(); };
    $("#lobby .box").classList.toggle("invited", !!invite); if (invite) { $("#lobby .or").textContent = `合言葉「${invite}」の部屋に招待されています`; }
  }
  function wireRoom() {
    $("#share").onclick = async () => { const link = `${page}?r=${st.code}`; if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ text: "ドラゴン麻雀で対戦しよう", url: link }); } catch {} return; } try { await navigator.clipboard.writeText(link); note("招待リンクをコピーしました"); } catch { note(link, 8000); } };
    $("#slots").onclick = (e) => { const k = e.target.closest(".kick"), s = e.target.closest(".slot.free"); if (k) return sure("この人を部屋から外しますか？", "外す").then((y) => y && net.emitAck("room:kick", { id: k.dataset.id })); if (s && !(st.table && !st.table.done)) net.emitAck("room:dragon", { dragon: s.dataset.d }); };
    // 設定は部屋（サーバー）が持つ。変えられるのはホストだけ。ホストの画面は、次の部屋のために覚えておく
    $("#opts").onclick = (e) => { if (e.target.closest("button")) openSetup({ online: true, get: () => st.opt, edit: () => !!host() && !(st.table && !st.table.done), set: async (n, k, v) => { const r = await net.emitAck("room:opt", k ? { k, v } : { all: n }); if (r?.ok) store.set("ropt", st.opt); refreshSetup(); } }); };
    $("#go").onclick = begin; $("#leave").onclick = quitRoom;
  }
  async function begin() { if (T.busy) return; T.busy = true; for (const b of document.querySelectorAll("#go,#again")) b.disabled = true; await net.emitAck("game:start"); T.busy = false; for (const b of document.querySelectorAll("#go,#again")) b.disabled = false; if (screen === "lobby") draw(); }
  function quitRoom() { closeSetup(); net.leave(); st = null; reset(); url(""); home(); }
  async function quit() { const mid = st?.table && !st.table.done; if (await sure(mid ? "部屋から出ますか？ あなたの代わりにコンピュータが打ちます" : "部屋から出ますか？", "出る", "つづける")) quitRoom(); }
  function reset() { T.epoch++; T.gid = null; T.n = T.rx = 0; T.q = []; T.fin = null; T.wake?.(); if (view.askNow) view.cancelAsk(); clock(0); screen = ""; $("#idle").classList.remove("on"); }

  function onState(v) {
    const first = !st; st = v; refreshSetup(); if (first && screen !== "desk") open(); else if (screen === "lobby") draw(); if (screen === "desk") marks(); if (first) url(v.code);
    if (screen === "result") foot();
  }
  function onLeft(why) { closeSetup(); st = null; reset(); url(""); home(); if (why) note(why, 5000); }
  const seatOf = () => st?.table?.gid === T.gid ? st.table.seats : null;
  function marks() { const s = seatOf(); if (!s) return; s.forEach((x, i) => { const m = x.mid && st.members.find((y) => y.id === x.mid); view.mark(i, i === S.me ? "" : x.cpu ? "CPU" : m?.away ? "離席" : x.idle ? "代打" : ""); }); $("#idle").classList.toggle("on", !!s[S.me]?.idle && !st.table.done); }

  // ---- 届いた対局を、順に見せる ----
  function onBoard(b) {
    if (b.fin && T.gid === b.gid && T.fin) return; // もう結果を見ている
    reset(); T.gid = b.gid; T.n = T.rx = b.n; T.ms = b.left; T.fin = b.fin; screen = "desk"; const id = T.epoch, g = applyState(makeMirror(b.me, b.opt), b.st);
    S.online = true; S.speed = FAST || b.opt.speed; S.rush = 1; document.body.classList.add("online"); setSeats(b.me, b.seats.map((s) => ({ id: s.dragon, name: s.name }))); S.game = g; openDesk(); view.reset(g); marks(); loop(id, g, b.n === 0);
  }
  function onPart(m) {
    if (m.gid !== T.gid) return T.gid || st?.table?.gid === m.gid ? net.resync() : undefined; if (m.n <= T.rx) return; if (m.n0 > T.rx) return net.resync();
    if (m.n0 < T.rx) m.ev = m.ev.slice(T.rx - m.n0); T.rx = m.n; T.q.push(m); if (view.askNow) view.cancelAsk(); T.wake?.();
  }
  async function loop(id, g, fresh) {
    const on = () => id === T.epoch; await loaded; if (!on()) return;
    if (fresh) { window.kazoe?.("play", T.gid); dir.pace = pace(); await dir.opening(); } else { g.p.forEach((p) => p.wins.length && !p.out && dir.pet(p.seat, p.wins.length)); if (g.p[g.me].locked) view.hint(lockedHint(g)); net.fast("game:ack", { gid: T.gid, n: T.n }); if (T.fin) return ending(id); if (!T.q.length) await turn(id, g); }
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
  async function ending(id) { await sleep(500 * pace()); if (id !== T.epoch) return; screen = "result"; clock(0); $("#idle").classList.remove("on"); result(T.fin, "", `<p id="next"></p>`); foot(); }
  function foot() { const b = $("#result .btns"); if (!b || !st) return; const H = host(), key = `${H}${st.members.filter((m) => !m.away).length > 1}`; if (b.dataset.key === key) return; b.dataset.key = key; b.innerHTML = `${H ? `<button class="gold" id="again">もう1局</button>` : ""}<button id="toroom">部屋へ</button>`; $("#next").textContent = H ? "" : "ホストが「もう1局」を押すと、次が始まります"; if (H) $("#again").onclick = begin; $("#toroom").onclick = () => { $("#result").classList.remove("on"); document.body.classList.remove("playing"); dir.clear(); dir.embers(true); open(); }; }
  $("#idle button").onclick = () => net.emitAck("game:back");
  return { open, quit, net, T, get state() { return st; }, get screen() { return screen; }, resume() { if (net.seat && (!invite || invite === net.seat.code)) { net.resume(); note("部屋にもどっています…"); } else if (invite) open(); } };
}
