// 牌の番号と名前。種類(kind) 0-8 萬子 / 9-17 筒子 / 18-26 索子 / 27-30 東南西北 / 31-33 白發中 / 34 龍牌（オールマイティ）
export const DRAGON = 34;
export const PEI = 30; // 北（3人のときは抜きドラ）
/** 赤い五か。red は1種類あたりの枚数（設定） */
export const isRed = (id, red) => id >= 0 && id < 136 && (id & 3) < red && (id >> 2 === 4 || id >> 2 === 13 || id >> 2 === 22);
/** 使う牌の種類。3人のときは萬子の二〜八（1〜7番）がない */
export const inPlay = (k, seats) => seats !== 3 || k < 1 || k > 7;
export const kindOf = (id) => (id < 136 ? id >> 2 : DRAGON);
const HONOR = ["東", "南", "西", "北", "白", "發", "中"];
const NUM = "一二三四五六七八九";
export const nameOf = (k) => (k === DRAGON ? "龍" : k >= 27 ? HONOR[k - 27] : (k < 9 ? NUM[k] : String((k % 9) + 1)) + "萬筒索"[(k / 9) | 0]);
export const isHonor = (k) => k >= 27 && k < 34;
export const isYaochu = (k) => k >= 27 || k % 9 === 0 || k % 9 === 8;
export const GREEN = new Set([19, 20, 21, 23, 25, 32]);
export const YAOCHU = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
export const WIND = ["東", "南", "西", "北"];

/** 手牌（牌の番号の並び）→ 種類ごとの枚数と龍牌の枚数 */
export function tally(ids) {
  const c = new Int8Array(34); let w = 0;
  for (const id of ids) { const k = kindOf(id); if (k === DRAGON) w++; else c[k]++; }
  return { c, w };
}
export const sortIds = (ids) => ids.slice().sort((a, b) => kindOf(a) - kindOf(b) || a - b);

/** 種（seed）つきの乱数。同じ種なら同じ山になる（試験とオンラインの確かめ用） */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
