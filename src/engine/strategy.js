/*
 * Basic strategy, worked out from the rules rather than looked up.
 *
 * For every starting hand and dealer upcard this calculates the average result of each
 * possible play from a fresh shoe, removing the cards already on the table. The best
 * average is basic strategy for exactly those rules. Splits use one approximation: a
 * resplit is valued as two ordinary split hands.
 */
import { handValue } from './shoe.js';

const value = (sum, ace) => (ace && sum <= 11 ? sum + 10 : sum);

/** Every way the dealer can finish from an upcard, with the number of orders each can be drawn in. */
function dealerFinishes(up, hitSoft17) {
  const found = new Map();
  const drawn = new Array(11).fill(0);
  (function go(sum, ace, n) {
    const v = value(sum, ace);
    const soft = ace && sum <= 11;
    const bj = n === 1 && v === 21;
    if (v > 21 || v > 17 || (v === 17 && !(soft && hitSoft17))) {
      const key = drawn.join();
      const f = found.get(key);
      if (f) f.ways++;
      else {
        const ranks = [];
        drawn.forEach((k, r) => { if (k) ranks.push(r * 24 + k); });
        found.set(key, { ranks, n, ways: 1, slot: bj ? 6 : v > 21 ? 5 : v - 17 });
      }
      return;
    }
    for (let c = 1; c <= 10; c++) {
      drawn[c]++;
      go(sum + c, ace || c === 1, n + 1);
      drawn[c]--;
    }
  })(up, up === 1, 0);
  return [...found.values()];
}

const POW = Array.from({ length: 11 }, (_, i) => Math.pow(22, i));

/** Expected values against one upcard. */
class Table {
  constructor(rules, up) {
    this.rules = rules;
    this.up = up;
    this.n = new Array(11).fill(4 * rules.decks);
    this.n[0] = 0;
    this.n[10] = 16 * rules.decks;
    this.n[up]--;
    this.N = 52 * rules.decks - 1;
    this.key = 0; // which cards have been removed, as one number
    this.falling = new Float64Array(11 * 24);
    this.finishes = dealerFinishes(up, rules.hitSoft17);
    this.dealerMemo = new Map();
    this.hitMemo = new Map();
    // Unless a late dealer blackjack can take doubles and splits, the maths is the same as with a
    // hole card check: play only continues when the hole card doesn't make blackjack.
    this.barred = rules.holeCard !== 'none' ? (up === 1 ? 10 : up === 10 ? 1 : 0) : 0;
  }
  take(c) { this.n[c]--; this.N--; this.key += POW[c - 1]; }
  put(c) { this.n[c]++; this.N++; this.key -= POW[c - 1]; }

  /** Chance the player's next card is c. */
  p(c) {
    const { n, N, barred } = this;
    if (!barred) return n[c] / N;
    const nb = n[barred];
    if (c === barred) return nb / (N - 1);
    return (n[c] * (N - nb - 1)) / ((N - nb) * (N - 1));
  }

  /** [17, 18, 19, 20, 21, bust, blackjack] */
  dealer() {
    let out = this.dealerMemo.get(this.key);
    if (out) return out;
    out = [0, 0, 0, 0, 0, 0, 0];
    // falling[r * 24 + k]: chance weight of drawing k cards of rank r; row 0 is the whole shoe.
    const { falling, n, N, finishes } = this;
    for (let r = 0; r <= 10; r++) {
      let x = 1;
      for (let k = 0; k < 18; k++) {
        falling[r * 24 + k] = x;
        x = r ? x * Math.max(0, n[r] - k) : x / Math.max(1, N - k);
      }
    }
    for (let j = 0; j < finishes.length; j++) {
      const { ranks, ways, slot } = finishes[j];
      let p = ways * falling[finishes[j].n];
      for (let i = 0; i < ranks.length; i++) p *= falling[ranks[i]];
      out[slot] += p;
    }
    if (this.barred) {
      const live = 1 - out[6];
      for (let i = 0; i < 6; i++) out[i] /= live;
      out[6] = 0;
    }
    this.dealerMemo.set(this.key, out);
    return out;
  }

  stand(total) {
    if (total > 21) return -1;
    const d = this.dealer();
    let ev = d[5] - d[6];
    for (let i = 0; i < 5; i++) ev += total > i + 17 ? d[i] : total < i + 17 ? -d[i] : 0;
    return ev;
  }

  hit(sum, ace) {
    const key = this.key * 64 + sum * 2 + (ace ? 1 : 0);
    let ev = this.hitMemo.get(key);
    if (ev !== undefined) return ev;
    ev = 0;
    for (let c = 1; c <= 10; c++) {
      const p = this.p(c);
      if (p <= 0) continue;
      this.take(c);
      ev += p * this.best(sum + c, ace || c === 1);
      this.put(c);
    }
    this.hitMemo.set(key, ev);
    return ev;
  }

  best(sum, ace) {
    if (sum > 21) return -1;
    const v = value(sum, ace);
    const st = this.stand(v);
    if (v >= 19 || (v === 18 && sum === 18)) return st;
    return Math.max(st, this.hit(sum, ace));
  }

  double(sum, ace) {
    let ev = 0;
    for (let c = 1; c <= 10; c++) {
      const p = this.p(c);
      if (p <= 0) continue;
      this.take(c);
      ev += p * this.stand(value(sum + c, ace || c === 1));
      this.put(c);
    }
    return 2 * ev;
  }

  /** Call with both pair cards already removed. */
  split(r) {
    const { rules } = this;
    const aces = r === 1;
    const pass = (again) => {
      let ev = 0;
      for (let c = 1; c <= 10; c++) {
        const p = this.p(c);
        if (p <= 0) continue;
        this.take(c);
        const sum = r + c;
        const ace = aces || c === 1;
        let v;
        if (aces && !rules.hitSplitAces) v = this.stand(value(sum, ace));
        else {
          v = this.best(sum, ace);
          if (!aces && rules.doubleAfterSplit && doubleAllowed(rules, value(sum, ace), ace && sum <= 11)) {
            v = Math.max(v, this.double(sum, ace));
          }
        }
        this.put(c);
        if (c === r && again !== undefined) v = Math.max(v, again);
        ev += p * v;
      }
      return 2 * ev;
    };
    const once = pass();
    return rules.maxHands > 2 && (!aces || rules.resplitAces) ? pass(once) : once;
  }
}

export const doubleAllowed = (rules, total, soft) =>
  rules.doubleOn === 'any' ||
  (!soft && total <= 11 && total >= (rules.doubleOn === '9-11' ? 9 : 10));

function bestOf(ev, legal) {
  let pick = null;
  for (const a of Object.keys(ev)) {
    if ((!legal || legal.includes(a)) && (pick === null || ev[a] > ev[pick])) pick = a;
  }
  return pick;
}

/**
 * Returns { hard, soft, pair, edge }. Each chart is indexed [total or pair value][upcard 1-10]
 * and holds { ev: {action: average result per unit bet}, best, code }.
 */
function* build(rules) {
  const charts = { hard: {}, soft: {}, pair: {}, edge: 0 };
  let total = 0;
  for (let up = 1; up <= 10; up++) {
    const t = new Table(rules, up);
    const pUp = (up === 10 ? 16 : 4) / 52;
    const hands = [];
    for (let a = 1; a <= 10; a++) {
      for (let b = a; b <= 10; b++) {
        const w = a === b ? (t.n[a] * (t.n[a] - 1)) / (t.N * (t.N - 1)) : (2 * t.n[a] * t.n[b]) / (t.N * (t.N - 1));
        if (w <= 0) continue;
        t.take(a);
        t.take(b);
        const sum = a + b;
        const ace = a === 1;
        const v = value(sum, ace);
        const pDealerBJ = up === 1 ? t.n[10] / t.N : up === 10 ? t.n[1] / t.N : 0;
        const hand = { a, b, w, v, soft: ace && sum <= 11, pDealerBJ };
        if (v !== 21) {
          const bj = rules.holeCard !== 'none' ? 0 : pDealerBJ;
          hand.ev = { stand: t.stand(v), hit: t.hit(sum, ace) };
          if (doubleAllowed(rules, v, hand.soft)) hand.ev.double = t.double(sum, ace);
          if (rules.surrender) hand.ev.surrender = -0.5 * (1 - bj) - bj;
          if (a === b) hand.split = t.split(a);
        }
        t.put(b);
        t.put(a);
        hands.push(hand);
      }
    }
    // Average the different ways of making each total into one chart square.
    const cells = {};
    for (const h of hands) {
      if (!h.ev) continue;
      if (h.split !== undefined) {
        (charts.pair[h.a] = charts.pair[h.a] || {})[up] = { ev: { ...h.ev, split: h.split } };
      }
      const k = (h.soft ? 's' : 'h') + h.v;
      const cell = (cells[k] = cells[k] || { w: 0, ev: {} });
      cell.w += h.w;
      for (const a in h.ev) cell.ev[a] = (cell.ev[a] || 0) + h.w * h.ev[a];
    }
    for (const k in cells) {
      const ev = cells[k].ev;
      for (const a in ev) ev[a] /= cells[k].w;
      const chart = k[0] === 's' ? charts.soft : charts.hard;
      (chart[k.slice(1)] = chart[k.slice(1)] || {})[up] = { ev };
    }
    // Average result of the whole game.
    for (const h of hands) {
      let ev;
      if (!h.ev) ev = rules.blackjackPays * (1 - h.pDealerBJ);
      else {
        const cell = h.split !== undefined ? charts.pair[h.a][up] : (h.soft ? charts.soft : charts.hard)[h.v][up];
        const a = bestOf(cell.ev);
        ev = a === 'split' ? h.split : h.ev[a];
        if (rules.holeCard !== 'none') ev = -h.pDealerBJ + (1 - h.pDealerBJ) * ev;
      }
      total += pUp * h.w * ev;
    }
    yield;
  }
  for (const chart of [charts.hard, charts.soft, charts.pair]) {
    for (const row of Object.values(chart)) for (const cell of Object.values(row)) {
      cell.best = bestOf(cell.ev);
      const letter = { hit: 'H', stand: 'S', double: 'D', split: 'P', surrender: 'R' };
      cell.code = letter[cell.best];
      // The fallback matters when the first choice isn't available, e.g. on three cards.
      if (cell.best === 'double' && cell.ev.stand > cell.ev.hit) cell.code = 'Ds';
      if (cell.best === 'surrender') {
        const next = bestOf(cell.ev, ['hit', 'stand', 'split']);
        if (next !== 'hit') cell.code = next === 'stand' ? 'Rs' : 'Rp';
      }
    }
  }
  charts.edge = -total;
  return charts;
}

const cache = new Map();
const KEYS = ['decks', 'hitSoft17', 'holeCard', 'doubleAfterSplit', 'doubleOn', 'surrender', 'maxHands', 'resplitAces', 'hitSplitAces', 'blackjackPays'];
const keyOf = (rules) => KEYS.map((k) => rules[k]).join('|');

/** Strategy for a set of rules, calculated once and remembered. */
export function strategyFor(rules) {
  const key = keyOf(rules);
  if (!cache.has(key)) {
    const work = build(rules);
    let step = work.next();
    while (!step.done) step = work.next();
    cache.set(key, step.value);
  }
  return cache.get(key);
}

/** The same, in short bursts so the page stays responsive. Returns null if cancelled first. */
export async function strategySoon(rules, cancelled = () => false) {
  const key = keyOf(rules);
  const work = build(rules);
  while (!cache.has(key)) {
    await new Promise((r) => setTimeout(r));
    if (cancelled()) return null;
    const step = work.next();
    if (step.done) cache.set(key, step.value);
  }
  return cache.get(key);
}

/** Find the chart square for a hand, and the best play among the legal ones. */
export function basicPlay(strategy, cards, upValue, legal) {
  const { total, soft } = handValue(cards);
  let chart = soft ? 'soft' : 'hard';
  let row = total;
  if (legal.includes('split')) { chart = 'pair'; row = cards[0].value; }
  const cell = strategy[chart][row] && strategy[chart][row][upValue];
  if (!cell) return { chart, row, ev: {}, action: 'stand' }; // hard 21
  const ev = {};
  for (const a of legal) if (cell.ev[a] !== undefined) ev[a] = cell.ev[a];
  return { chart, row, ev, action: bestOf(ev) };
}
