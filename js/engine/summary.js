// 1局のまとめ（結果の画面・オンラインの最後に配る）。終わったあとだけ使う
export function summary(g) {
  return { why: g.result.why, rank: g.result.rank, p: g.p.map((p) => {
    const w = p.wins, best = w.slice().sort((a, b) => b.result.points - a.result.points)[0]?.result, hits = g.events.filter((e) => e.t === "win" && e.from === p.seat);
    return { points: p.points, out: p.out, wins: w.length, ym: w.filter((x) => x.result.yakuman || x.result.han >= 13).length, best: best ? { list: best.list, han: best.han, yakuman: best.yakuman, points: best.points } : null, first: w[0]?.result.points ?? 0, lost: hits.reduce((a, e) => a - e.pay[p.seat], 0) };
  }) };
}
