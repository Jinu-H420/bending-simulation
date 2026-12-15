// 答え合わせ：ユーザーに教わった答え（訂正・実績）を、直すたびに全部確かめる。
// 2026-11-05 ユーザー指示「訂正したら同じ間違いをしないように」（記憶\訂正は仕組みにして成長する.md）
//   node scripts/answers.mjs   … 合わなければ赤で出して止まる（npm run build の前にも自動で走る）
// 教わったら、下の ANSWERS に1行足す。日付と言われたことを書く。
import { readFileSync } from 'fs';

const lines = readFileSync(new URL('../bending-simulator.jsx', import.meta.url), 'utf8').split('\n');
const end = lines.findIndex((l) => l.startsWith('function FinishedPreview'));
const E = new Function(
  lines.slice(0, end).filter((l) => !l.startsWith('import ')).join('\n') +
  '\nreturn { smallVCheck, nobiAtAngle, lookupNobi, resolveDie, searchSequences, toolsFor, gaugeReach, GAUGE_MAX, baseVLenCheck, setSmallVRecs };',
)();

const sv = (t, V) => E.smallVCheck('鉄', t, V) || {};
const nobi = (mat, V, t, inner) => {
  const b = E.lookupNobi(mat, V, t);
  return +E.nobiAtAngle(mat, V, t, inner, b ? b.val : 0).val.toFixed(2);
};
const floorOf = (sel, machine) =>
  Math.round(Math.max(...E.resolveDie(sel, 20, 30, true, machine).polys.flatMap((p) => p.map((q) => q[1]))));

// 6か所曲げ（初期のハットに ＋末尾 を2回）で、曲がる段取りを探すときに試す回数。
// 同じ「曲げた所の組・入れ方」は1回だけ計算するので、多くても 組64 × 曲げ6 × 入れ方4 = 1536 回（前は 1つのヤゲンで 約6500回・全部で48秒）
const tried6 = () => {
  const info = E.resolveDie('lib:30540:1', 20, 30, true, 'hd3504nt', false);
  const dirs = [1, -1, -1, 1, 1, 1];
  const part = { t: 6, segs: [46, 26, 100, 26, 46, 30, 30], bends: dirs.map((dir) => ({ angle: 90, dir })), grow: dirs.map(() => 0) };
  return E.searchSequences(part, info.vHalf, info.polys, '904061', false, 'std', 1, 164).tried <= 1536;
};

// 上型の柱（ヤゲンの上の機械の部分）の幅と、柱が始まる高さ（刃先から上へ mm）。ヤゲン 904061・中間板 std
const ramOf = (sel, machine) => {
  const info = E.resolveDie(sel, 20, 30, true, machine);
  const r = E.toolsFor('904061', false, 0, 'std', info.polys).ram;
  const xs = r.map((q) => q[0]);
  return `幅${Math.round(Math.max(...xs) - Math.min(...xs))}・刃先から${Math.round(-Math.max(...r.map((q) => q[1])))}`;
};

// 突き当ては奥（画面の右）で 2000mm まで（2026-12-08）。長い底の板（t12・底2300・両側に斜めの辺2つずつ・内角145.6°×4・V100）は、
// どの工程も 奥の板 2000 以下（長い側を手前）の入れ方で曲がること
const gaugeCase = () => {
  const info = E.resolveDie('lib:01860:0', 20, 30, true, 'hd3504nt');
  const dirs = [-1, 1, 1, -1];
  const part = { t: 12, segs: [140, 175, 2300, 175, 140], bends: dirs.map((dir) => ({ angle: 34.4, dir })), grow: dirs.map(() => 0) };
  const { sols } = E.searchSequences(part, info.vHalf, info.polys, '904061', false, 'std', 1);
  if (!sols.length) return '曲がる段取りが見つからない';
  return sols[0].every((_, i) => E.gaugeReach(part, sols[0], i, info.vHalf) <= E.GAUGE_MAX);
};

// 基準のV（PL9 の V80）も最長Lを登録でき、登録したら当てはめる（2026-12-09）
const baseVLen = () => {
  E.setSmallVRecs([{ key: '鉄|9|80', maxL: 1000 }]);
  const r = E.baseVLenCheck('鉄', 9, 80);
  E.setSmallVRecs([]);
  return r ? r.maxL : null;
};

// かんたん判定で ○ の品物は、シミュレーターに手で入れても ○（当たらない段取りを自動で選ぶ）（2026-12-14）。
// PL1.6 コの字・HG2203 974061 V12・ヤゲン 904061。もとは 外寸 221.6×260×221.6 で確かめていたが、2026-12-15 にホルダーの上を
// 機械の写真の形（幅110）に直すと 底W260 の立上りの上限が 225 → 180 になったので、175×260×175（展開 173.5／257.0／173.5）で確かめる。
// 入れた順・突き当てのままでは工程2が柱に当たるが、突き当てを反対にする段取りが見つかること
const uAuto = () => {
  const info = E.resolveDie('ins:974061:stack', 20, 30, true, 'hg2203');
  const part = { t: 1.6, segs: [173.5, 257.0, 173.5], bends: [1, 1].map((dir) => ({ angle: 90, dir })), grow: [0, 0] };
  return E.searchSequences(part, info.vHalf, info.polys, '904061', false, 'std', 1).sols.length > 0;
};

// [言われた日・言われたこと, 実際の値, 正しい値]
const ANSWERS = [
  ['2026-12-14 PL1.6 コの字（底W260・立上り175）は、手で入れても曲がる段取りが見つかる（かんたん判定と同じ ○）', uAuto, true],
  ['2026-10-16 PL9 V40 は L500 まで', () => sv(9, 40).maxL, 500],
  ['2026-10-16 PL9 V50 は 835×3＝L2505 まで', () => sv(9, 50).maxL, 2505],
  ['2026-10-16 V63 は1本しかないので L835 まで', () => sv(9, 63).maxL, 835],
  ['2026-10-29 PL4.5 V20 は V型2本分の L1670 まで', () => sv(4.5, 20).maxL, 1670],
  ['2026-11-11 PL6 は V20 では NG（長さによらず）', () => sv(6, 20).ngL, 0],
  ['2026-11-11 PL6 V25 は L300 まで', () => sv(6, 25).maxL, 300],
  ['2026-10-30 伸び一覧表：鉄 t3.2 V20 内角120° の片伸び 1.4', () => nobi('鉄', 20, 3.2, 120), 1.4],
  ['2026-10-30 伸び一覧表：縞 t2.3 V25 内角172.1° は片伸び 0', () => nobi('縞', 25, 2.3, 172.1), 0],
  ['2026-11-05 床も当たり判定に入れる（HD3504NT 03500 の床 1048）', () => floorOf('lib:03500:0', 'hd3504nt'), 1048],
  ['2026-11-05 床も当たり判定に入れる（HG2203 の床 1062）', () => floorOf('ins:974061:stack', 'hg2203'), 1062],
  ['2026-12-15 HG2203：ホルダーの上はホルダーより広い（機械の画面の写真から 幅110。ホルダーの肩＝刃先から240 に載る）。11/19 の幅65 は取り消し', () => ramOf('ins:974061:stack', 'hg2203'), '幅110・刃先から240'],
  ['2026-12-15 HD3504NT：ホルダーの上はホルダーより広い（機械の画面の写真から 幅115。ホルダーは HG と同じ）', () => ramOf('lib:03600:0', 'hd3504nt'), '幅115・刃先から240'],
  ['2026-11-24 開いた直後の型（HD3504NT 30540）も同じ形（2026-12-15 から 幅115）', () => ramOf('lib:30540:1', 'hd3504nt'), '幅115・刃先から240'],
  ['2026-12-08 突き当ては奥（右）で2000まで。底2300の長い板は長い側を手前にして曲がる', gaugeCase, true],
  ['2026-12-09 PL9 は V80 も使う：基準の V80 も最長Lを登録して当てはめる', baseVLen, 1000],
  ['2026-11-18 6か所曲げの入力で重くならない（段取りを探す回数 1536 回まで）', tried6, true],
];

let bad = 0;
for (const [what, get, want] of ANSWERS) {
  let got;
  try { got = get(); } catch (e) { got = `エラー ${e.message}`; }
  const ok = got === want;
  if (!ok) bad++;
  console.log(`${ok ? '○' : '\x1b[31m✕'} ${what}${ok ? '' : `　→ いま ${got}（正しくは ${want}）\x1b[0m`}`);
}
console.log(bad ? `\x1b[31m答え合わせ：${bad} 件 合いません\x1b[0m` : `答え合わせ：${ANSWERS.length} 件 すべて合っています`);
process.exit(bad ? 1 : 0);
