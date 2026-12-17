/*
 * The strategy trainer: which hands belong to which set, the chart put into words,
 * and which hand to ask next. Everything is read from the strategy for the table's own rules.
 */
import { UPS, valueLabel } from './shoe.js';

export const SETS = [
  { id: 'stiff', chart: 'hard', rows: [17, 16, 15, 14, 13, 12], name: 'Hard 12 to 17', tip: 'The hands you’ll get most. The dealer is weak with 2 to 6, so you mostly let them take the risk. With 7 or more showing, you mostly have to improve.' },
  { id: 'low', chart: 'hard', rows: [11, 10, 9, 8], name: 'Hard 11 or less', tip: 'You can’t bust, so you never stand. The only question is whether to double.' },
  { id: 'soft', chart: 'soft', rows: [20, 19, 18, 17, 16, 15, 14, 13], name: 'Soft hands', tip: 'One card can’t bust you. Doubling makes sense only when the dealer is weak, and lower hands need a weaker dealer card.' },
  { id: 'pair', chart: 'pair', rows: [1, 10, 9, 8, 7, 6, 5, 4, 3, 2], name: 'Pairs', tip: 'Learn the fixed ones first: aces and 8s are nearly always split, 10s and 5s never are.' },
];

export const cellsOf = (sets) => sets.flatMap((s) => s.rows.flatMap((row) => UPS.map((up) => ({ chart: s.chart, row, up, key: `${s.chart}-${row}-${up}` }))));
export const answerFor = (strategy, c) => strategy[c.chart][c.row][c.up];

/* ---------- progress ---------- */

/** One right answer is enough, or two in a row once a hand has been missed. A rule change that alters the play resets it. */
export function known(progress, cell, strategy) {
  const p = progress[cell.key];
  return !!p && p.play === answerFor(strategy, cell).best && p.run >= (p.missed ? 2 : 1);
}

export function record(progress, cell, play, right) {
  const old = progress[cell.key];
  const same = old && old.play === play ? old : { run: 0, missed: false };
  return { ...progress, [cell.key]: { play, run: right ? same.run + 1 : 0, missed: same.missed || !right } };
}

/** Missed hands come back after a few others, then new hands, then review. */
export function nextCell(cells, progress, strategy, recent = [], random = Math.random) {
  const any = (list) => list[Math.floor(random() * list.length)];
  const rested = cells.filter((c) => !recent.slice(-4).includes(c.key));
  const pool = rested.length ? rested : cells;
  const open = pool.filter((c) => !known(progress, c, strategy));
  const missed = open.filter((c) => progress[c.key] && progress[c.key].missed);
  if (missed.length && random() < 0.6) return any(missed);
  const fresh = open.filter((c) => !missed.includes(c));
  return any(fresh.length ? fresh : missed.length ? missed : pool);
}

/** Two cards that make the hand. Hard totals never use a pair, which would be a different question. */
export function dealFor({ chart, row }, random = Math.random) {
  const any = (list) => list[Math.floor(random() * list.length)];
  const rank = (v) => (v === 10 ? any([10, 11, 12, 13]) : v);
  if (chart === 'pair') return row === 10 ? (([r]) => [r, r])([rank(10)]) : [row, row];
  if (chart === 'soft') return any([[1, row - 11], [row - 11, 1]]);
  const pairs = [];
  for (let a = 2; a <= 10; a++) if (row - a >= 2 && row - a <= 10 && row - a !== a) pairs.push([a, row - a]);
  return any(pairs).map(rank);
}

/* ---------- the chart in words ---------- */

const DO = { H: 'hit', S: 'stand', D: 'double', P: 'split', R: 'surrender' };
const ELSE = { s: 'stand', p: 'split' };
const upName = (u) => (u === 1 ? 'ace' : String(u));

/** [2,3,4,8] becomes "2 to 4 and 8". */
export function spans(ups) {
  const at = ups.map((u) => UPS.indexOf(u)).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < at.length;) {
    let j = i;
    while (at[j + 1] === at[j] + 1) j++;
    if (j - i >= 2) out.push(`${upName(UPS[at[i]])} to ${upName(UPS[at[j]])}`);
    else for (let k = i; k <= j; k++) out.push(upName(UPS[at[k]]));
    i = j + 1;
  }
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out.at(-1)}` : out[0];
}

const play = (code) => DO[code[0]] + (code[1] ? ` (or ${ELSE[code[1]]}, if you can’t)` : '');
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function rowText(codes) {
  const groups = new Map();
  codes.forEach((code, i) => groups.set(code, [...(groups.get(code) || []), UPS[i]]));
  // Players say "stand against 2 to 6, otherwise hit", so hit comes last wherever it's a choice.
  const weight = ([code, ups]) => (code === 'H' ? 99 : ups.length);
  const order = [...groups].sort((a, b) => weight(b) - weight(a));
  const [usual, ...others] = order;
  if (!others.length) return `Always ${play(usual[0])}.`;
  others.sort((a, b) => UPS.indexOf(a[1][0]) - UPS.indexOf(b[1][0]));
  return `${others.map(([code, ups]) => `${cap(play(code))} against ${spans(ups)}.`).join(' ')} Otherwise ${play(usual[0])}.`;
}

/** Does 8 play like 5, 6 and 7? With one deck it can be a double. */
export const eightIsPlain = (strategy) => UPS.every((u) => strategy.hard[8][u].code === 'H');

/** Neighboring rows that play the same are joined into one rule. */
export function rulesFor(set, strategy) {
  const rules = [];
  for (const row of set.rows) {
    const codes = UPS.map((u) => strategy[set.chart][row][u].code);
    const last = rules.at(-1);
    if (last && last.codes.join() === codes.join()) last.rows.push(row);
    else rules.push({ rows: [row], codes });
  }
  return rules.map(({ rows, codes }) => {
    const low = rows.at(-1);
    const high = rows[0];
    let hand;
    if (set.chart === 'pair') hand = rows.map((r) => `${valueLabel(r)},${valueLabel(r)}`).join(' and ');
    else if (set.chart === 'soft') hand = rows.length > 2 ? `A,${low - 11} to A,${high - 11}` : rows.map((r) => `A,${r - 11}`).reverse().join(' and ');
    else if (high === 17 && rows.length === 1) hand = '17 or more';
    else if (low === 8 && eightIsPlain(strategy)) hand = `${high} or less`;
    else hand = rows.length > 2 ? `${low} to ${high}` : [...rows].reverse().join(' and ');
    return { hand, text: rowText(codes) };
  });
}
