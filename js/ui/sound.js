// 音。最初に画面を押したときに用意する（スマホは押すまで音を出せない）。
// 音の種類ごとに大きさを変えられる（MIX）。つまみは 0〜100 で、50 がはじめの大きさ（tools/loud.mjs で測って決めた）
const N = ["tile", "tile2", "draw", "call", "riichi", "ron", "tsumo", "chain", "yakuman", "out", "start", "tap"];
const V = []; for (const w of ["kuro", "guren", "soukai", "hakugin"]) for (const k of ["ron", "tsumo", "riichi", "pon", "chi", "kan", "kita"]) V.push(`v/${w}-${k}`);
const Y = ["suuankou", "kokushi", "sangen", "tsuuiisou", "ryuuiisou", "chinroutou", "chuuren", "suushi", "suukantsu", "tenhou", "kazoe", "yakuman"].map((k) => `v/y-${k}`);
/** k: 種類 / t: 画面の名前 / base: 50 のときの大きさ / on: この種類の音 / try: 試し聞き */
export const MIX = [
  { k: "tile", t: "牌を引く・捨てる", base: 0.4, on: ["tile", "tile2", "draw"], try: "tile" },
  { k: "call", t: "ポン・チー・カン", base: 0.26, on: ["call"], try: "call" },
  { k: "riichi", t: "リーチ・龍牌", base: 0.26, on: ["riichi"], try: "riichi" },
  { k: "win", t: "ロン・ツモ", base: 0.26, on: ["ron", "tsumo", "chain"], try: "ron" },
  { k: "ym", t: "役満", base: 0.3, on: ["yakuman"], try: "yakuman" },
  { k: "voice", t: "声", base: 0.25, on: [], try: "v/kuro-ron" },
  { k: "etc", t: "開始・ボタンなど", base: 0.24, on: ["start", "out", "tap"], try: "start" },
];
const KIND = {}; for (const m of MIX) for (const n of m.on) KIND[n] = m.k; const kindOf = (n) => (n.startsWith("v/") ? "voice" : KIND[n]);
/** つまみ → 倍率。50 で1倍・100 で約3倍（+10dB）・0 で無音 */
export const curve = (v) => Math.pow(v / 50, 1.66);
const START = { all: 50, ...Object.fromEntries(MIX.map((m) => [m.k, 50])) }; let set = { ...START }, mute = false;
try { const s = JSON.parse(localStorage.getItem("dm.mix") || "null"); if (s) { for (const k in START) if (Number.isFinite(s[k])) set[k] = Math.min(100, Math.max(0, s[k])); mute = !!s.mute; } else mute = localStorage.getItem("dm.vol") === "0"; } catch {}
const save = () => { try { localStorage.setItem("dm.mix", JSON.stringify({ ...set, mute })); } catch {} };

/** 音の通り道: 種類ごとのつまみ → 全体のつまみ → 音割れ止め。音割れ止めは大きい所だけに効かせ、ついてくる自動の持ち上げ（約3.4dB）は打ち消す */
export function wire(ctx) {
  const all = ctx.createGain(), lim = ctx.createDynamicsCompressor(), post = ctx.createGain(), bus = {}; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; post.gain.value = Math.pow(10, -3.42 / 20);
  all.connect(lim); lim.connect(post); post.connect(ctx.destination); for (const m of MIX) (bus[m.k] = ctx.createGain()).connect(all); return { all, bus };
}
let ctx = null, W = null; const buf = {};
export function apply(w = W, s = set, m = mute) { if (!w) return; w.all.gain.value = m ? 0 : curve(s.all); for (const x of MIX) w.bus[x.k].gain.value = x.base * curve(s[x.k]); }
export const mix = () => ({ ...set, mute });
export function setMix(k, v) { set[k] = v; if (v > 0 && mute) mute = false; save(); apply(); }
export function setMute(v) { mute = v; save(); apply(); }
export function resetMix() { set = { ...START }; mute = false; save(); apply(); }
export function unlock() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ctx = new A(); W = wire(ctx); apply();
  for (const n of [...N, ...V, ...Y]) fetch(`audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => (buf[n] = b)).catch(() => {});
}
export const ready = () => Object.keys(buf).length;
/** 1つ鳴らす部品（測る道具からも使う） */
export function voice(c, w, b, n, { gain = 1, rate = 1, delay = 0 } = {}) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(w.bus[kindOf(n)]); s.start(c.currentTime + delay); return s; }
export function play(n, o = {}) {
  if (!ctx || ctx.state !== "running" || !buf[n] || mute || !set.all || !set[kindOf(n)] || document.hidden) return null;
  (play.log ??= {})[n] = (play.log[n] || 0) + 1; return voice(ctx, W, buf[n], n, o);
}
let last = null;
/** 試し聞き（前の試し聞きは止める） */
export function tryOut(k) { try { last?.stop(); } catch {} last = play(k === "all" ? "ron" : MIX.find((m) => m.k === k).try, { gain: 0.9 }); }
