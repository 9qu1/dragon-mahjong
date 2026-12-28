// ランクの見せ方（紋章・帯・結果の増減）。区切りの点は engine/rank.js
import { RANKS, rankAt, standing, START } from "../engine/rank.js?v=73f041e";
const yen = (n) => n.toLocaleString("ja-JP");
export const emblem = (pts, cls = "rk") => { const r = RANKS[rankAt(pts)]; return `<img class="${cls}" src="img/rank-${r.k}.webp" alt="${r.n}">`; };
/** 題名の画面・部屋の入口に出す、自分の札 */
export function plate(me) { const s = standing(me.pts); return `${emblem(me.pts)}<span><b style="color:${s.r.c}">${s.r.n}</b><strong>${yen(me.pts)}<small>点</small></strong></span>`; }
/** いまの点と、次のランクまで */
export function gauge(pts) { const s = standing(pts); return `<div class="bar"><i style="width:${(s.k * 100).toFixed(1)}%;background:${s.r.c}"></i></div><small class="need">${s.next ? (pts === START ? `${START / 10000}万点をこえると ${s.next.n} です` : `${s.next.n} まで あと ${yen(s.need)}点`) : "いちばん上のランクです"}</small>`; }
/** 結果: 点棒の増減とランクの上がり下がり */
export function change(from, to) {
  const d = to - from, a = rankAt(from), b = rankAt(to), up = b > a, s = standing(to), n = RANKS[b].n;
  return `<div class="rankbox${up ? " up" : ""}">${emblem(to, "big")}<div><p><b style="color:${s.r.c}">${n}</b>${up ? "<em>ランクアップ</em>" : b < a ? `<em class="down">${n} にもどりました</em>` : ""}</p><strong>${yen(to)}<small>点</small><i class="${d < 0 ? "minus" : ""}">${d < 0 ? "−" : "+"}${yen(Math.abs(d))}</i></strong>${gauge(to)}</div>${to <= 0 ? `<p class="zero">点棒がなくなりました。次の対局は、また${START / 10000}万点から始まります。</p>` : ""}</div>`;
}
/** 遊び方に出す、ランクの一覧 */
export const table = () => RANKS.map((r, i) => `<i class="rkrow"><img src="img/rank-${r.k}.webp" alt=""><b style="color:${r.c}">${r.n}</b>${i ? (i === 1 ? "50万点をこえたら" : `${r.at / 10000}万点から`) : "50万点まで"}</i>`).join("");
