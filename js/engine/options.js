// 対局の設定。ひとり用も友達との部屋も、画面もサーバーも、ここの一覧だけを見る。
const YN = [[1, "あり"], [0, "なし"]];
export const OPTIONS = [
  { g: "基本", k: "seats", t: "人数", list: [[4, "4人"], [3, "3人"]], note: "3人は、萬子の二〜八なし" },
  { g: "基本", k: "len", t: "長さ", list: [[0, "1局"], [1, "東風戦"], [2, "半荘戦"]], note: "東風戦は東場だけ、半荘戦（東南戦）は東場と南場。だれかの点がなくなったら、その局で終わりです" },
  { g: "基本", k: "carry", t: "点棒", list: [[1, "自分の点棒"], [0, "みんな同じ"]], on: true, note: "「自分の点棒」は、いま持っている点棒で打ち、結果がランクに入ります" },
  { g: "基本", k: "points", t: "持ち点", list: [[25000, "2.5万"], [50000, "5万"], [100000, "10万"], [150000, "15万"], [300000, "30万"]] },
  { g: "基本", k: "limit", t: "考える時間", list: [[0, "なし"], [10, "10秒"], [15, "15秒"], [30, "30秒"], [60, "60秒"]], note: "捨てるときも、ポン・チー・カンのときも同じ長さです" },
  { g: "基本", k: "speed", t: "はやさ", list: [[1, "1倍"], [1.5, "1.5倍"], [2, "2倍"]] },
  { g: "基本", k: "cpu", t: "コンピュータの強さ", list: [[1, "よわい"], [2, "ふつう"], [3, "つよい"]] },
  { g: "基本", k: "tobi", t: "点がなくなったら", list: [[1, "脱落"], [0, "つづける"]] },
  { g: "牌", k: "wild", t: "オールマイティ（龍牌）", list: [0, 1, 2, 3, 4, 6, 8].map((n) => [n, n ? n + "枚" : "なし"]) },
  { g: "牌", k: "dora", t: "ドラ", list: [0, 1, 2, 3, 4, 5].map((n) => [n, n ? n + "種" : "なし"]) },
  { g: "牌", k: "red", t: "赤ドラ（赤い五）", list: [[0, "なし"], [1, "各1枚"], [2, "各2枚"], [4, "ぜんぶ"]] },
  { g: "牌", k: "ura", t: "裏ドラ", list: YN, note: "リーチした人がアガったときに、めくれます" },
  { g: "牌", k: "kita", t: "北抜き", list: YN, three: true, note: "北を抜くと1翻ふえて、もう1枚引けます" },
  { g: "決まり", k: "min", t: "翻数しばり", list: [[1, "なし"], [2, "2翻"], [3, "3翻"], [4, "4翻"], [13, "役満"]], note: "はじめのアガりに必要な翻数。ドラと龍牌は数えません" },
  { g: "決まり", k: "chi", t: "チー", list: YN },
  { g: "決まり", k: "tan", t: "鳴いたタンヤオ", list: YN },
];
const BY = Object.assign(Object.create(null), Object.fromEntries(OPTIONS.map((o) => [o.k, o]))); // 「__proto__」のような名前を送られても、ないものとして断る
/** 選べるもの。部屋では「考える時間なし」を選べない（1人が止まると全員が待つため） */
export const listOf = (o, online) => (o.k === "limit" && online ? o.list.slice(1) : o.list);
export const defaults = (seats = 4, online = false) => ({ seats, len: 0, carry: online ? 1 : 0, points: 150000, tobi: 1, limit: online ? 30 : 0, cpu: 2, wild: seats - 1, dora: 3, red: 1, ura: 1, kita: seats === 3 ? 1 : 0, min: 1, chi: seats === 3 ? 0 : 1, tan: 1, speed: 1 });
/** 知らない値・おかしな値は、はじめの設定にする */
export function norm(raw, online = false) {
  const r = raw && typeof raw === "object" ? raw : {}, d = defaults(r.seats === 3 ? 3 : 4, online);
  for (const o of OPTIONS) if (listOf(o, online).some(([v]) => v === r[o.k])) d[o.k] = r[o.k];
  if (d.seats === 4) d.kita = 0; if (!online) d.carry = 0; return d;
}
/** 1つ変える。人数を変えたとき、はじめの設定のままの項目は、その人数のはじめの設定にそろえる。だめなら null */
export function change(opt, k, v, online = false) {
  const o = BY[k]; if (!o || !listOf(o, online).some(([x]) => x === v) || (o.three && opt.seats !== 3) || (o.on && !online)) return null; const n = { ...opt, [k]: v };
  if (k === "seats" && v !== opt.seats) { const a = defaults(opt.seats, online), b = defaults(v, online); for (const x in a) if (x !== "seats" && opt[x] === a[x]) n[x] = b[x]; }
  return norm(n, online);
}
export const labelOf = (k, v) => BY[k].list.find(([x]) => x === v)?.[1] ?? "";
/** 何局打つか（東風戦は人数ぶん、半荘戦はその2倍） */
export const handsOf = (opt) => (opt.len ? opt.len * opt.seats : 1);
/** 短いまとめ: 人数・長さ・点棒・龍牌と、はじめの設定からちがうところ */
export function brief(opt, online = false) {
  const d = defaults(opt.seats, online), l = (k) => labelOf(k, opt[k]), out = [l("seats"), l("len"), opt.carry ? "自分の点棒" : "持ち点" + l("points"), opt.wild ? "龍牌" + l("wild") : "龍牌なし"], dif = (k) => opt[k] !== d[k];
  if (opt.min > 1) out.push(l("min") + "しばり");
  if (dif("dora")) out.push("ドラ" + l("dora")); if (dif("red")) out.push("赤ドラ" + l("red")); if (dif("ura")) out.push("裏ドラ" + l("ura")); if (dif("kita")) out.push("北抜き" + l("kita"));
  if (dif("chi")) out.push("チー" + l("chi")); if (dif("tan")) out.push("鳴きタン" + l("tan")); if (dif("tobi")) out.push("脱落なし"); if (dif("cpu")) out.push("相手" + l("cpu"));
  if (online || opt.limit) out.push("考える時間" + l("limit")); if (online && dif("speed")) out.push("はやさ" + l("speed"));
  return out;
}
export const MISS = { 1: 0.45, 2: 0.15, 3: 0 }; // コンピュータがまちがえる割合
