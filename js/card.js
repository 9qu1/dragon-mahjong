// 名刺: 名前・ランク・点棒・戦績を1枚の絵（1200×630）にする。絵はこの画面の中で描き、「名刺を作る」でサーバーに置いて、X に貼るリンクをもらう
//  ・X は、リンクを貼ると名刺の絵が大きく出る（リンク先の og:image）。リンクは押す前に用意しておく（押したあとに作ると、スマホで開けない）
//  ・スマホの「ほかで共有」は、絵のファイルそのものを渡す（共有シート）
import { $, note, store, esc, DRAGONS } from "./desk.js?v=c7f18ad";
import { me, API } from "./me.js?v=c7f18ad";
import { RANKS, rankAt } from "./engine/rank.js?v=c7f18ad";
import { yen } from "./ui/view.js?v=c7f18ad";
const W = 1200, H = 630, NAME = { kuro: "黒曜", guren: "紅蓮", soukai: "蒼海", hakugin: "白銀" }, RING = { kuro: "#e7a03c", guren: "#ff4628", soukai: "#3c8cff", hakugin: "#d2e1ff" };
const SITE = "https://9qu1.com/dragon-mahjong/", IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), PHONE = matchMedia("(pointer:coarse)").matches;
const cache = {}, img = (src) => (cache[src] ??= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete cache[src]; ok(null); }; i.src = src; }));
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f\u2028\u2029<>&"]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

/** 名刺を描く。c: canvas・o: { name, say, dragon, d: 戦績 } */
export async function paint(c, { name, say, dragon, d }) {
  const r = RANKS[rankAt(d.pts)], B = '"Yuji Boku"', M = '"Shippori Mincho B1"', Z = '"Zen Kaku Gothic New"', rate = d.games ? Math.round((d.p1 / d.games) * 100) + "%" : "—", N = name || "なまえ";
  const cells = [["対局", yen(d.games), "回"], ["1位", rate, ""], ["アガり", yen(d.wins), "回"], ["役満", yen(d.ym), "回"], ["最高の連龍", yen(d.combo), "連"], ["最高の点棒", yen(d.peak), "点"]];
  const text = N + say + "「」点棒" + cells.flat().join("") + NAME[dragon] + "ドラゴン麻雀アガっても、終わらない。"; const [bg, em, face, logo] = await Promise.all([img("img/card-bg.webp"), img(`img/rank-${r.k}.webp`), img(`img/face-${dragon}.webp`), img("img/logo.webp"), ...[[`400 90px ${B}`, text], [`800 90px ${M}`, text + "0123456789,RANKBEGIOZSLVDUMTPX"], [`700 26px ${Z}`, text + "0123456789"]].map(([f, t]) => document.fonts.load(f, t).catch(() => {}))]);
  c.width = W; c.height = H; const x = c.getContext("2d"), put = (t, px, py, font, fill, align = "left", max = 0, sp = 0) => { let size = +/(\d+)px/.exec(font)[1]; x.textAlign = align; x.fillStyle = fill; x.letterSpacing = sp + "px"; for (;;) { x.font = font.replace(/\d+px/, size + "px"); if (!max || size < 14 || x.measureText(t).width <= max) break; size -= 2; } x.fillText(t, px, py); const w = x.measureText(t).width; x.letterSpacing = "0px"; return w; };
  const g0 = x.createLinearGradient(0, 0, W, H); g0.addColorStop(0, "#2a1712"); g0.addColorStop(1, "#070506"); x.fillStyle = g0; x.fillRect(0, 0, W, H); if (bg) x.drawImage(bg, 0, 0, W, H);
    const gold = (y0, y1) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, "#fff6cf"); g.addColorStop(0.45, "#ffd257"); g.addColorStop(1, "#c9831c"); return g; };
  x.strokeStyle = "#d9a943"; x.lineWidth = 4; x.strokeRect(16, 16, W - 32, H - 32); x.lineWidth = 1.5; x.strokeRect(26, 26, W - 52, H - 52);
  // 左: ランク
  const gl = x.createRadialGradient(220, 240, 30, 220, 240, 230); gl.addColorStop(0, r.c + "66"); gl.addColorStop(1, r.c + "00"); x.fillStyle = gl; x.fillRect(0, 0, 450, 480); if (em) x.drawImage(em, 70, 82, 300, 300); x.save(); x.shadowColor = "#000"; x.shadowBlur = 14; put("RANK", 220, 424, `800 24px ${M}`, "#d8bd84", "center", 0, 8); put(r.n, 220, 484, `800 58px ${M}`, r.c, "center", 330, 2); x.restore();
  // 右: 名前・ひとこと・点棒・戦績
  x.save(); x.shadowColor = "#000"; x.shadowBlur = 16; put(N, 448, say ? 146 : 164, `400 96px ${B}`, "#fff4d6", "left", 400); if (say) put(`「${say}」`, 440, 204, `700 30px ${Z}`, "#f0dcae", "left", 420); x.restore();
  if (face) { x.save(); x.beginPath(); x.arc(1066, 452, 78, 0, 7); x.clip(); x.drawImage(face, 988, 374, 156, 156); x.restore(); x.strokeStyle = RING[dragon]; x.lineWidth = 6; x.beginPath(); x.arc(1066, 452, 78, 0, 7); x.stroke(); x.save(); x.shadowColor = "#000"; x.shadowBlur = 12; put(NAME[dragon], 1066, 566, `400 30px ${B}`, "#ffe6b0", "center"); x.restore(); }
  put("点棒", 448, 258, `700 24px ${Z}`, "#d8bd84"); x.save(); x.shadowColor = "#000"; x.shadowBlur = 18; const w = put(yen(d.pts), 446, 344, `800 92px ${M}`, gold(270, 350), "left", 520); put("点", 456 + w, 344, `800 40px ${M}`, "#ffd257"); x.restore();
  cells.forEach(([t, v, u], i) => { const cx = 448 + (i % 3) * 176, cy = 376 + ((i / 3) | 0) * 88; x.fillStyle = "rgba(6,4,5,.78)"; x.strokeStyle = "rgba(217,169,67,.55)"; x.lineWidth = 1.5; x.beginPath(); x.roundRect(cx, cy, 166, 78, 8); x.fill(); x.stroke(); put(t, cx + 14, cy + 27, `700 18px ${Z}`, "#d8bd84"); const uw = u ? 26 : 0; put(v, cx + 154 - uw, cy + 66, `800 38px ${M}`, "#fff0c8", "right", 142 - uw); if (u) put(u, cx + 154, cy + 65, `700 20px ${Z}`, "#d8bd84", "right"); });
  if (logo) { const lh = 62, lw = (logo.width / logo.height) * lh; x.drawImage(logo, 118 - 30, 522, lw, lh); } x.save(); x.shadowColor = "#000"; x.shadowBlur = 8; put("アガっても、終わらない。", 448, 584, `800 21px ${M}`, "#ffe6b0", "left", 0, 1); put("9qu1.com/dragon-mahjong", 966, 584, `700 19px ${Z}`, "#e6cf9a", "right"); x.restore(); return r;
}
/** 300KB に収まる JPEG にする */
async function jpeg(c) { for (let q = 0.92; ; q -= 0.08) { const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", q)); if (!b || b.size < 300000 || q < 0.4) return b; } }
const b64 = (b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1]); f.readAsDataURL(b); });

export function initCard() {
  const box = $("#card .box"); let n = 0, made = null, blob = null, urlObj = "", busy = false, fresh = null; // busy: 作っている途中／fresh: 開いたときの点棒の読み直し
  const val = () => ({ name: clean($("#cname").value, 8), say: clean($("#csay").value, 20), dragon: store.get("face", "kuro"), d: me.data });
  function open() {
    if (!DRAGONS.includes(store.get("face", "kuro"))) store.del("face"); $("#card").classList.add("on"); made = null;
    box.innerHTML = `<h2>名刺</h2><div class="cardview"><canvas width="${W}" height="${H}"></canvas><img alt="できあがった名刺" hidden></div>
    <div class="cform"><label>名前<input id="cname" maxlength="8" autocomplete="nickname" placeholder="8文字まで"></label><label>ひとこと<input id="csay" maxlength="20" placeholder="20文字まで・なくてもよい"></label></div>
    <div class="faces" role="group" aria-label="龍">${DRAGONS.map((d) => `<button data-d="${d}"><img src="img/face-${d}.webp" alt="">${NAME[d]}</button>`).join("")}</div>
    <div class="btns" id="cbtns"></div><p class="tiny" id="cnote"></p>
    <details><summary>引き継ぎコード（機種変更・ほかの端末で続ける）</summary><p>この端末の点棒と戦績のかぎです。知っている人はあなたの点棒で打ててしまうので、人に見せないでください。ブラウザの記録を消すと、この端末からは消えます。控えておくと安心です。</p><div class="keyrow"><code>${me.key.match(/.{4}/g).join("-")}</code><button id="keycopy">コピー</button></div><div class="keyrow"><input id="keyin" maxlength="40" placeholder="ほかの端末のコード" autocomplete="off" autocapitalize="characters" aria-label="ほかの端末の引き継ぎコード"><button id="keyuse">切りかえる</button></div></details>
    <button class="tohome" id="cardclose">とじる</button>`;
    $("#cname").value = store.get("name", ""); $("#csay").value = store.get("say", ""); const edit = () => { store.set("name", clean($("#cname").value, 8)); store.set("say", clean($("#csay").value, 20)); draft(); };
    $("#cname").oninput = $("#csay").oninput = edit; box.querySelector(".faces").onclick = (e) => { const b = e.target.closest("button"); if (b) { store.set("face", b.dataset.d); draft(); } }; $("#cardclose").onclick = close;
    $("#keycopy").onclick = async () => { try { await navigator.clipboard.writeText(me.key.match(/.{4}/g).join("-")); note("引き継ぎコードをコピーしました"); } catch { note("コピーできませんでした。書き写してください"); } };
    $("#keyuse").onclick = async () => { const b = $("#keyuse"); b.disabled = true; const r = await me.use($("#keyin").value); b.disabled = false; note({ ok: "引き継ぎました。この端末でも同じ点棒で打てます", none: "このコードの点棒は見つかりませんでした", net: "📡 つながりませんでした。もう一度押してね", bad: "引き継ぎコードは16文字です。もう一度確かめてね" }[r], 4500); if (r === "ok") open(); };
    draft(); fresh = me.data.known ? me.refresh().then((r) => { if (r?.me && $("#card").classList.contains("on") && !busy && made === null) draft(); }) : null; // 作っている途中と、作ったあとは、描き直さない（作るのが取り消されてしまう）
  }
  const close = () => { $("#card").classList.remove("on"); n++; };
  /** 直している間の見本。「作る」を押すまで、サーバーには何も送らない */
  async function draft() {
    const id = ++n; made = null; blob = null; busy = false; for (const b of box.querySelectorAll(".faces button")) b.setAttribute("aria-pressed", b.dataset.d === store.get("face", "kuro")); box.querySelector(".cardview img").hidden = true; box.querySelector("canvas").hidden = false;
    $("#cbtns").innerHTML = `<button class="gold" id="cmake">名刺を作る</button>`; $("#cnote").textContent = "作ると、名刺の画像がサーバーに置かれ、X に貼れるリンクができます"; $("#cmake").onclick = make; const c = document.createElement("canvas"); await paint(c, val()); if (id !== n) return; const v = box.querySelector("canvas"); v.getContext("2d").drawImage(c, 0, 0);
  }
  async function make() {
    const v = val(), b = $("#cmake"), id = ++n; if (!v.name) { note("名前を入れてね"); $("#cname").focus(); return; } busy = true; b.disabled = true; b.textContent = "作っています…"; await Promise.race([fresh, new Promise((ok) => setTimeout(ok, 4000))]); if (id !== n) return; v.d = me.data; // 読み直しの返事を待って、いちばん新しい点棒で作る
    const c = document.createElement("canvas"); await paint(c, v); blob = await jpeg(c); if (id !== n) return; if (!blob) { busy = false; b.disabled = false; b.textContent = "名刺を作る"; return note("画像を作れませんでした。もう一度押してね"); }
    let r = null; try { const a = new AbortController(), t = setTimeout(() => a.abort(), 15000); const q = await fetch(API + "/api/card", { method: "POST", body: JSON.stringify({ key: me.key, name: v.name, img: await b64(blob) }), signal: a.signal }); clearTimeout(t); r = await q.json(); } catch {} if (id !== n) return;
    busy = false; made = r?.ok ? r.url : ""; URL.revokeObjectURL(urlObj); urlObj = URL.createObjectURL(blob); const im = box.querySelector(".cardview img"); im.src = urlObj; im.hidden = false; box.querySelector("canvas").hidden = true; buttons(v); if (!made) note(r?.error || "📡 X 用のリンクを作れませんでした。画像の保存はできます", 5000);
  }
  function buttons(v) {
    const rank = RANKS[rankAt(v.d.pts)].n, text = `ドラゴン麻雀の名刺を作りました。\n${rank}／点棒 ${yen(v.d.pts)}点\n#ドラゴン麻雀`, file = new File([blob], "dragon-mahjong-card.jpg", { type: "image/jpeg" }), can = !!navigator.canShare?.({ files: [file] }), q = `text=${encodeURIComponent(text)}&url=${encodeURIComponent(made || SITE)}`;
    $("#cbtns").innerHTML = `${made ? `<a class="gold" id="xpost" href="${esc(`https://x.com/intent/post?${q}`)}" ${PHONE ? "" : `target="_blank" rel="noopener"`}>Xでポスト</a>` : `<button class="gold" id="cagain">もう一度作る</button>`}${IOS && can ? "" : `<a id="csave" href="${urlObj}" download="dragon-mahjong-card.jpg">画像を保存</a>`}${PHONE && can ? `<button id="cshare">${IOS ? "画像を保存・共有" : "ほかで共有"}</button>` : ""}`;
    $("#cnote").textContent = made ? "X では、リンクのところに名刺の画像が大きく出ます。名前や点棒が変わったら、作り直してください" : "リンクは作れませんでしたが、画像は使えます"; const a = $("#cagain"), s = $("#cshare"); if (a) a.onclick = draft; if (s) s.onclick = async () => { try { await navigator.share({ files: [file], text: `${text}\n${made || SITE}` }); } catch {} };
  }
  $("#card").onclick = (e) => { if (e.target.id === "card") close(); }; // 「&&」で書くと false が返り、中のリンクや開閉がぜんぶ止まる（2026-12-28「X でポスト」が押せなかった）
  return { open, close, get made() { return made; } };
}
