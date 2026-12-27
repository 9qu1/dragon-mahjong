// 配牌と山。ふつうの牌（4人136枚・3人108枚）をよくまぜて13枚ずつ配るだけ（同じ牌や同じ色が集まりやすい細工はしない＝2026-12-27 ユーザーの決定）。
// 龍牌（はじめの設定は人数−1枚）は配牌には入らず、配ったあとの山にまぜる。
import { inPlay, shuffle } from "./tiles.js?v=f3aac98";

export function deal(rnd, { seats, wild }) {
  const pool = shuffle(Array.from({ length: 136 }, (_, i) => i).filter((id) => inPlay(id >> 2, seats)), rnd), hands = Array.from({ length: seats }, () => pool.splice(0, 13));
  return { hands, wall: shuffle([...pool, ...Array.from({ length: wild }, (_, i) => 136 + i)], rnd) };
}
