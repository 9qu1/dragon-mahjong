// 牌の絵柄（自作の SVG）。最初に1回 <symbol> を入れて、牌は <use> で呼ぶ。大きさは 60×84。
import { DRAGON, kindOf, nameOf, isRed } from "../engine/tiles.js?v=e76fa69";
const B = "#1f4e9c", R = "#c0202b", G = "#13703c", K = "#16161c";
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.74}" fill="#fff8e6"/><circle cx="${x}" cy="${y}" r="${r * 0.56}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="#fff8e6"/>`;
const PIN = [
  () => `<circle cx="30" cy="42" r="23" fill="${G}"/><circle cx="30" cy="42" r="20" fill="#fff8e6"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${30 + 15.5 * Math.cos(i * 0.5236)}" cy="${42 + 15.5 * Math.sin(i * 0.5236)}" r="3" fill="${i % 2 ? B : G}"/>`).join("")}<circle cx="30" cy="42" r="10" fill="${R}"/><circle cx="30" cy="42" r="6.6" fill="#fff8e6"/><circle cx="30" cy="42" r="4" fill="${R}"/>`,
  () => dot(30, 22, 12.5, G) + dot(30, 62, 12.5, B),
  () => dot(15, 17, 10.5, B) + dot(30, 42, 10.5, R) + dot(45, 67, 10.5, G),
  () => dot(17, 22, 11, B) + dot(43, 22, 11, G) + dot(17, 62, 11, G) + dot(43, 62, 11, B),
  () => dot(15, 18, 10, B) + dot(45, 18, 10, G) + dot(30, 42, 10, R) + dot(15, 66, 10, G) + dot(45, 66, 10, B),
  () => dot(18, 18, 10, G) + dot(42, 18, 10, G) + [43, 66].map((y) => dot(18, y, 10, R) + dot(42, y, 10, R)).join(""),
  () => dot(13, 13, 8, G) + dot(30, 21, 8, G) + dot(47, 29, 8, G) + [50, 70].map((y) => dot(19, y, 8.6, R) + dot(41, y, 8.6, R)).join(""),
  () => [13, 32, 52, 71].map((y) => dot(19, y, 8.6, B) + dot(41, y, 8.6, B)).join(""),
  () => [[16, B], [42, R], [68, G]].map(([y, c]) => [12, 30, 48].map((x) => dot(x, y, 8.4, c)).join("")).join(""),
];
const bar = (x, y, h, c = G, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-4" y="${-h / 2}" width="8" height="${h}" rx="3.6" fill="${c}"/><rect x="-1.4" y="${-h / 2 + 3}" width="2" height="${h - 6}" rx="1" fill="#fff" opacity=".5"/><rect x="-5.4" y="-2" width="10.8" height="4" rx="2" fill="${c}"/><rect x="-5.4" y="${-h / 2 - 0.5}" width="10.8" height="3.6" rx="1.8" fill="${c}"/><rect x="-5.4" y="${h / 2 - 3}" width="10.8" height="3.6" rx="1.8" fill="${c}"/></g>`;
const SOU = [
  () => `<image href="img/tile-bird.webp" x="10" y="3" width="40" height="78" preserveAspectRatio="xMidYMid meet"/>`,
  () => bar(30, 23, 30, G) + bar(30, 61, 30, B),
  () => bar(30, 23, 30, B) + bar(17, 61, 30) + bar(43, 61, 30),
  () => bar(17, 23, 30) + bar(43, 23, 30, B) + bar(17, 61, 30, B) + bar(43, 61, 30),
  () => bar(13, 23, 30) + bar(47, 23, 30, B) + bar(30, 42, 32, R) + bar(13, 61, 30, B) + bar(47, 61, 30),
  () => [12, 30, 48].map((x) => bar(x, 23, 30, G) + bar(x, 61, 30, B)).join(""),
  () => bar(30, 15, 21, R) + [12, 30, 48].map((x) => bar(x, 42, 21, x === 30 ? B : G) + bar(x, 68, 21, x === 30 ? B : G)).join(""),
  () => bar(10, 23, 30) + bar(50, 23, 30) + bar(23, 23, 28, G, -28) + bar(37, 23, 28, G, 28) + bar(10, 61, 30, B) + bar(50, 61, 30, B) + bar(23, 61, 28, B, 28) + bar(37, 61, 28, B, -28),
  () => [[12, G], [30, R], [48, B]].map(([x, c]) => [16, 42, 68].map((y) => bar(x, y, 21, c)).join("")).join(""),
];
const txt = (s, y, size, c) => `<text x="30" y="${y}" text-anchor="middle" font-family="'Shippori Mincho B1','Yu Mincho','Hiragino Mincho ProN',serif" font-weight="800" font-size="${size}" fill="${c}">${s}</text>`;
const NUM = "一二三四伍六七八九";
/** 赤い五。ふつうの絵の色を、ぜんぶ赤にする */
const redArt = (k) => art(k).replace(/#1f4e9c|#13703c|#16161c/g, R);
function art(k) {
  if (k === DRAGON) return `<image href="img/tile-dragon.webp" x="3" y="13" width="54" height="58"/>`;
  if (k < 9) return txt(NUM[k], 38, 34, K) + txt("萬", 75, 34, R);
  if (k < 18) return PIN[k - 9]();
  if (k < 27) return SOU[k - 18]();
  if (k === 31) return `<rect x="10" y="12" width="40" height="60" rx="4" fill="none" stroke="${B}" stroke-width="4"/><rect x="16" y="18" width="28" height="48" rx="2" fill="none" stroke="${B}" stroke-width="1.6"/>`;
  return txt("東南西北 發中"[k - 27], 60, 50, k === 32 ? G : k === 33 ? R : K);
}
export function installTiles() {
  const s = document.createElement("div"); s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  s.innerHTML = `<svg width="0" height="0">${Array.from({ length: 35 }, (_, k) => `<symbol id="k${k}" viewBox="0 0 60 84">${art(k)}</symbol>`).join("")}${[4, 13, 22].map((k) => `<symbol id="r${k}" viewBox="0 0 60 84">${redArt(k)}</symbol>`).join("")}</svg>`;
  document.body.prepend(s);
}
export const face = (k, red) => `<svg viewBox="0 0 60 84"><use href="#${red ? "r" : "k"}${k}"/></svg>`;
/** 説明の文の中に置く小さな牌 */
export const mini = (k, cls = "", red = false) => `<span class="mini ${k === DRAGON ? "dragon" : ""}${red ? "red" : ""} ${cls}" role="img" aria-label="${red ? "赤" : ""}${nameOf(k)}">${face(k, red)}</span>`;
/** red: 赤い五の枚数（設定）/ dora: いまのドラの種類。印は表を向いた牌にだけ見える（CSS の :not(.back)） */
export function paint(e, id, red, dora) {
  const k = kindOf(id), r = isRed(id, red); if (e.dataset.id !== String(id)) { e.dataset.id = id; e.querySelector(".f").innerHTML = id < 0 ? "" : face(k, r); }
  e.classList.toggle("dragon", k === DRAGON); e.classList.toggle("red", r); e.classList.toggle("dora", r || (id >= 0 && dora.includes(k)));
}
export function makeTile(id, red, dora) { const e = document.createElement("div"); e.className = "t back"; e.innerHTML = `<div class="f"></div>`; paint(e, id, red, dora); return e; }
