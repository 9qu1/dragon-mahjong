// オンラインの点棒とランク。区切りの点は、ここの1か所だけ（画面もサーバーも名刺もここを見る）
export const START = 500000; // はじめての対局と、点棒がなくなったあとの対局は、この点から
export const RANKS = [
  { k: "beginner", n: "BEGINNER", at: 0, c: "#ffd94d" }, // 50万点ちょうど（はじめの点）までは BEGINNER
  { k: "bronze", n: "BRONZE", at: START + 100, c: "#d98a4e" },
  { k: "silver", n: "SILVER", at: 800000, c: "#cfd9e6" },
  { k: "gold", n: "GOLD", at: 1200000, c: "#ffc83a" },
  { k: "platinum", n: "PLATINUM", at: 1800000, c: "#a9e8ee" },
  { k: "diamond", n: "DIAMOND", at: 2500000, c: "#5cc4ff" },
  { k: "master", n: "MASTER", at: 3500000, c: "#c07bff" },
  { k: "god", n: "GOD", at: 5000000, c: "#fff1b8" },
];
export const rankAt = (pts) => RANKS.reduce((a, r, i) => (pts >= r.at ? i : a), 0);
/** いまのランクと、次のランクまで。k: 0〜1（帯の長さ） */
export function standing(pts) { const i = rankAt(pts), r = RANKS[i], next = RANKS[i + 1] || null, from = i ? r.at : 0; return { i, r, next, need: next ? next.at - pts : 0, k: next ? Math.max(0, Math.min(1, (pts - from) / (next.at - from))) : 1 }; }
/** 次の対局に持っていく点 */
export const carryOf = (pts) => (pts > 0 ? pts : START);
