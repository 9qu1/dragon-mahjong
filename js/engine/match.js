// 1局・東風戦・半荘戦。局をつなげる係: 1局ごとに Game を作り、点を持ちこして、東家をとなりへ移す（連荘はなし）。
// 終わり: 決めた局数を打ち終えたとき／だれかの点がなくなった局の終わり（「つづける」の設定では、最後まで打つ）
import { Game } from "./game.js?v=73f041e";
import { summary } from "./summary.js?v=73f041e";
import { handsOf } from "./options.js?v=73f041e";

export const handName = (i, seats) => "東南"[(i / seats) | 0] + "一二三四"[i % seats] + "局";

export class Match {
  /** points: 全員同じ数か、席ごとのならび（オンラインの「自分の点棒」） */
  constructor({ opt, points = opt.points, dealer = 0, seed }) {
    const n = opt.seats; Object.assign(this, { opt, seed, first: dealer % n, n, hands: handsOf(opt), i: -1, g: null });
    this.start = Array.isArray(points) ? points.slice() : Array(n).fill(points); this.points = this.start.slice(); this.sum = Array.from({ length: n }, () => ({ wins: 0, ym: 0, best: null, first: 0, lost: 0, combo: 0 }));
  }
  get name() { return this.hands > 1 ? handName(this.i, this.n) : ""; }
  /** 次の局の卓 */
  next() { const i = ++this.i; return (this.g = new Game({ seed: this.seed === undefined ? undefined : (this.seed + i * 7919) >>> 0, opt: this.opt, points: this.points, dealer: (this.first + i) % this.n, round: 27 + ((i / this.n) | 0) })); }
  /** 1局のおわり。ここまでの合計と、この局の増減（got）。last が true なら、ぜんぶ終わり */
  close() {
    const g = this.g, one = summary(g), was = this.points; this.points = g.p.map((p) => p.points);
    const p = one.p.map((x, s) => { const t = this.sum[s]; t.wins += x.wins; t.ym += x.ym; t.lost += x.lost; t.first ||= x.first; t.combo = Math.max(t.combo, x.wins); if (x.best && x.best.points > (t.best?.points || 0)) t.best = x.best; return { ...t, points: x.points, out: x.out, got: x.points - was[s] }; });
    const rank = this.points.map((_, s) => s).sort((a, b) => this.points[b] - this.points[a] || ((a - this.first + this.n) % this.n) - ((b - this.first + this.n) % this.n));
    return { why: one.why, rank, p, start: this.start, i: this.i, hands: this.hands, name: this.name, next: this.i + 1 < this.hands ? handName(this.i + 1, this.n) : "", last: this.i + 1 >= this.hands || (!!this.opt.tobi && g.p.some((x) => x.out)) };
  }
}
