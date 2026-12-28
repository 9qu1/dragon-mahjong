// 部屋の通信（画面側）。形は囚人番号X（koreomae/public/js/net.js）と同じ。★同期ズレ対策（メモ realtime-sync-always-required）
//  ・切れたら早めにつなぎ直し、つながったら席に入り直す（room:rejoin は何度呼んでも安全。どこまで受け取ったかも送り、抜けた分だけもらう）
//  ・画面に戻ったとき・12秒ごとにも入り直す。画面に戻ったときだけ、5秒なにも届かなければ接続を張り直す
//  ・つなぎ始めて返事がないまま止まった接続は、部品（socket.io/socket.io.js）が4秒→8秒→16秒で見切って張り直す
//  ・マッチングに並んでいる間（queue）も同じ: つなぎ直したら並び直す（卓ができていれば、その席が返ってくる）
//  ・別の画面に席を取られたら、待機の画面で手で選んでもらう ・切れて1.5秒で帯 ・切れている間の操作は送らずに知らせる
import { $, note, store } from "./desk.js?v=73f041e";
import { me } from "./me.js?v=73f041e";
const BUILD = document.querySelector('meta[name="build"]')?.content || "", OFF = "📡 つながってから、もう一度押してね";
const ss = { get: (k) => { try { return sessionStorage.getItem("dm." + k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem("dm." + k, v); } catch {} }, del: (k) => { try { sessionStorage.removeItem("dm." + k); } catch {} } };

export function createClient({ onState, onLeft, onBoard, onPart, onWait, where }) {
  let seat = store.get("seat", null), queue = null, socket = null, superseded = false, lastRx = Date.now(), recycled = 0, boot = "", raw = null; if (!(seat && /^[A-Z0-9]{4}$/.test(seat.code) && seat.token)) seat = null;
  const setSeat = (s) => { seat = s ? { code: s.code, token: s.token, id: s.id, kind: s.kind } : null; seat ? store.set("seat", seat) : store.del("seat"); if (seat && raw?.code === seat.code) { up(); onState(raw); } };
  function ensure() {
    if (socket) { if (!socket.connected) socket.connect(); return socket; }
    if (typeof io !== "function") { note("通信の部品を読めませんでした。ページを開き直してね"); return null; }
    socket = io({ autoConnect: false, reconnectionDelay: 500, reconnectionDelayMax: 2000 }); for (const k of ["packet", "ping"]) socket.io.on(k, () => (lastRx = Date.now()));
    socket.on("connect", () => { up(); resync(); }); socket.on("connect_error", () => down());
    socket.on("disconnect", (why) => { if (why === "io server disconnect" && (seat || queue)) { superseded = true; up(); $("#takeover").classList.add("on"); } else down(); });
    socket.on("hello", ({ build, boot: b } = {}) => { if (b && boot && b !== boot) ss.set("restarted", "1"); boot = b || boot; if (!build || !BUILD || BUILD === "__BUILD__" || build === BUILD || ss.get("reloaded") === build) return; ss.set("reloaded", build); location.reload(); });
    socket.on("state", (v) => { if (!v || typeof v !== "object") return; raw = v; if (seat && v.code === seat.code) { up(); onState(v); } });
    socket.on("board", (b) => seat && onBoard(b)); socket.on("g", (m) => seat && onPart(m));
    socket.on("me", (d) => me.set(d)); socket.on("match:wait", (x) => { if (queue) { up(); onWait(x); } }); socket.on("match:found", (s) => found(s));
    socket.on("kicked", () => { setSeat(null); onLeft("ホストに部屋から外されました"); }); socket.connect(); return socket;
  }
  function resync(watch = false) {
    if ((!seat && !queue) || superseded) return; if (!socket || !socket.connected) return void ensure(); if (!seat) return void socket.emit("match:join", queue, (r) => { if (r?.ok) up(); if (r?.seat) found(r.seat); }); const at = Date.now(); let ack = false;
    socket.emit("room:rejoin", { code: seat.code, token: seat.token, ...where() }, (r) => { ack = true; if (r && !r.ok && r.gone) gone(); });
    if (watch) setTimeout(() => { if (ack || lastRx > at || superseded || !seat || !socket.connected || document.hidden || Date.now() - recycled < 15000) return; recycled = Date.now(); socket.disconnect().connect(); }, 5000);
  }
  function found(s) { if (!queue) return; queue = null; setSeat({ ...s, kind: "match" }); resync(); }
  function gone() { const why = seat?.kind === "match" ? (me.refresh(), "前の対局は終わりました") : ss.get("restarted") ? "サーバーの更新で部屋が終わりました。お手数ですが作り直してください" : "部屋が終わっていました"; ss.del("restarted"); setSeat(null); onLeft(why); }
  let downAt = 0, shown = false, timer = null;
  function down() { if ((!seat && !queue) || superseded || downAt) return; downAt = Date.now(); timer = setTimeout(() => { if (downAt && (seat || queue) && !superseded) { shown = true; $("#netbar").classList.add("on"); } }, 1500); }
  function up() { clearTimeout(timer); const was = shown; downAt = 0; shown = false; $("#netbar").classList.remove("on"); if (was) note("つながりました！"); }
  /** 送って、受け取ったという返事を待つ。だめなら null */
  const emitAck = (ev, x = {}) => new Promise((ok) => {
    if (!socket || !socket.connected) { note(OFF); return ok(null); }
    socket.timeout(8000).emit(ev, x, (err, r) => { if (err) { note("📡 送れませんでした。もう一度押してね"); resync(true); return ok(null); } if (!r || !r.ok) { note(r?.error || "受け付けられませんでした。もう一度押してね"); if (r?.rejoin) resync(); return ok(null); } ok(r); });
  });
  const connected = (ms) => new Promise((ok) => { if (socket?.connected) return ok(true); const f = () => { clearTimeout(t); ok(true); }, t = setTimeout(() => { socket?.off("connect", f); ok(false); }, ms); socket.once("connect", f); });
  async function online() { if (!ensure()) return false; const slow = setTimeout(() => note("📡 つないでいます…"), 1200), up2 = await connected(13000); clearTimeout(slow); if (!up2) { note("📡 つながりませんでした。通信を確かめて、もう一度押してね"); } return up2; }
  async function enter(ev, x) { if (!(await online())) return null; const r = await emitAck(ev, { ...x, key: me.key }); if (r) { superseded = false; setSeat(r); } return r; }
  /** マッチングに並ぶ（x: { name, len, dragon }）。並べたら true */
  async function line(x) { if (!(await online())) return false; superseded = false; queue = { ...x, key: me.key }; const r = await emitAck("match:join", queue); if (!r) { queue = null; return false; } if (r.seat) found(r.seat); return true; }
  function unline() { queue = null; if (socket?.connected) socket.emit("match:leave", {}); up(); setTimeout(() => { if (!seat && !queue) socket?.disconnect(); }, 200); }
  function leave() { if (socket?.connected && seat) socket.emit("room:leave", {}); setSeat(null); raw = null; up(); setTimeout(() => { if (!seat && !queue) socket?.disconnect(); }, 200); }
  $("#retake").onclick = () => { superseded = false; $("#takeover").classList.remove("on"); ensure(); }; $("#giveup").onclick = () => { superseded = false; $("#takeover").classList.remove("on"); queue = null; setSeat(null); onLeft(null); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) resync(true); }); addEventListener("focus", () => resync(true)); addEventListener("online", () => resync(true)); setInterval(() => { if (!document.hidden) resync(); }, 12000);
  return { get seat() { return seat; }, get connected() { return !!socket?.connected; }, resume: () => seat && ensure(), resync, create: (name) => enter("room:create", { name, dragon: store.get("face", "") }), join: (code, name) => enter("room:join", { code, name, dragon: store.get("face", "") }), leave, line, unline, get queue() { return queue; }, emitAck, fast: (ev, x) => { if (socket?.connected) socket.emit(ev, x); } };
}
