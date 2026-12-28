// 対局の設定の画面。ひとり用（はじめる前）と、友達との部屋（ホストが変える・ほかの人は見るだけ）で同じものを使う。
// 項目は engine/options.js の一覧から作る
import { OPTIONS, listOf, change, defaults } from "../engine/options.js?v=c7f18ad";
const $ = (s) => document.querySelector(s), same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);
/** o: { online, get(): 設定, set(次の設定, 項目, 値), edit(): 変えてよいか, go: はじめる（ひとり用だけ） } */
let now = null;
export function openSetup(o) { now = o; const b = $("#setup .rows"); b.scrollTop = 0; draw(); $("#setup").classList.add("on"); }
export const closeSetup = () => { now = null; $("#setup").classList.remove("on"); };
/** 部屋の設定が変わったとき（ほかの人の画面にも、すぐ出す） */
export const refreshSetup = () => { if (now) draw(); };
function draw() {
  const v = now.get(), edit = now.edit(), on = now.online; let g = "", h = "";
  for (const o of OPTIONS) {
    if ((o.three && v.seats !== 3) || ((o.k === "speed" || o.on) && !on) || (o.k === "points" && v.carry)) continue; if (o.g !== g) { h += `${g ? "</div>" : ""}<h3>${o.g}</h3><div class="grp">`; g = o.g; }
    const l = listOf(o, on); h += `<div class="opt${l.length < 3 ? " two" : ""}"><div class="nm">${o.t}${o.note ? `<small>${o.note}</small>` : ""}</div><div class="vs" role="group" aria-label="${o.t}">${l.map(([x, t]) => `<button data-k="${o.k}" data-v="${x}" aria-pressed="${v[o.k] === x}" ${edit ? "" : "disabled"}>${t}</button>`).join("")}</div></div>`;
  }
  $("#setup .rows").innerHTML = h + "</div>"; $("#setup h2").textContent = on ? "部屋の設定" : "対局の設定"; $("#setup").classList.toggle("look", !edit); $("#setgo").textContent = now.go ? "はじめる" : "とじる"; $("#setback").hidden = !now.go; $("#setreset").hidden = !edit || same(v, defaults(v.seats, on));
}
export function initSetup() {
  $("#setup .rows").onclick = (e) => { const b = e.target.closest("button"); if (!b || b.disabled || !now) return; const k = b.dataset.k, v = +b.dataset.v, n = change(now.get(), k, v, now.online); if (n) { now.set(n, k, v); draw(); } };
  $("#setreset").onclick = () => { if (now?.edit()) { now.set(defaults(now.get().seats, now.online)); draw(); } };
  $("#setgo").onclick = () => { const f = now?.go; closeSetup(); f?.(); }; $("#setback").onclick = closeSetup; $("#setup").onclick = (e) => { if (e.target.id === "setup") closeSetup(); };
}
