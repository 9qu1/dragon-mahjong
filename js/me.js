// オンラインの自分: 引き継ぎコード（この端末で作って覚える）と、サーバーにある点棒・戦績。名前は端末の中だけ
import { store } from "./desk.js?v=73f041e";
import { START } from "./engine/rank.js?v=73f041e";
const ABC = "ABCDEFGHJKLMNPRSTUVWXYZ23456789", META = document.querySelector('meta[name="cfio-endpoint"]')?.content.replace(/\/$/, "") || "";
/** 通信の住所（手元では同じ場所） */
export const API = META && META !== location.origin && !/^(localhost|127\.|192\.168\.|10\.|\[)/.test(location.hostname) ? META : "";
export const tidy = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const good = (k) => typeof k === "string" && /^[A-HJ-NPR-Z2-9]{16}$/.test(k);
function make() { let s = ""; while (s.length < 16) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 248 && s.length < 16) s += ABC[b % 31]; return s; }
let key = store.get("key", null), data = null; if (!good(key)) { key = make(); store.set("key", key); store.del("me"); }
const fresh = () => ({ pts: START, games: 0, p1: 0, p2: 0, p3: 0, p4: 0, wins: 0, ym: 0, best: 0, combo: 0, peak: START, bust: 0, known: false }), subs = []; data = { ...fresh(), ...store.get("me", {}) };
const ask = async (k) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); try { const r = await fetch(API + "/api/me", { method: "POST", body: JSON.stringify({ key: k }), signal: c.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); } };
export const me = {
  get key() { return key; }, get data() { return data; }, on: (f) => subs.push(f),
  set(d) { if (!d || !Number.isFinite(d.pts)) return; data = { ...fresh(), ...d }; store.set("me", data); for (const f of subs) f(data); },
  /** サーバーの点棒を読む。返事には、マッチングに並んでいる人の数も入る */
  async refresh() { const r = await ask(key); if (r?.me) me.set(r.me); return r; },
  /** 別の端末の引き継ぎコードに切りかえる。返り値: "ok"・"none"（そのコードの点棒がない）・"net"・"bad" */
  async use(v) { const k = tidy(v); if (!good(k)) return "bad"; const r = await ask(k); if (!r) return "net"; if (!r.me?.known) return "none"; key = k; store.set("key", k); me.set(r.me); return "ok"; },
};
