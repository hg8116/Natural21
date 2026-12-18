import test from 'node:test';
import assert from 'node:assert/strict';
import * as shoe from '../src/engine/shoe.js';
import * as strategy from '../src/engine/strategy.js';
import * as counting from '../src/engine/counting.js';
import * as game from '../src/engine/game.js';
import { LESSONS } from '../src/screens/lessons.js';
import * as drill from '../src/engine/drill.js';
import * as cd from '../src/engine/countdrill.js';
import { PRESETS } from '../src/engine/presets.js';
import { practiceGame } from '../src/engine/practice.js';
import * as auto from '../src/engine/autoplay.js';

const BJ = { ...shoe, ...strategy, ...counting, ...game };

const rules = (r) => ({ ...BJ.DEFAULT_RULES, ...r });
const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];
const row = (s, chart, total) => UPS.map((u) => s[chart][total][u].code).join(' ');

/** Small repeatable generator. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A one-person game that deals the given ranks in order: player, dealer up, player, dealer hole, then draws. */
function rigged(ranks, r = {}, bankroll = 1000) {
  const seat = { type: 'human', name: 'You', bankroll, bet: 10 };
  const g = new BJ.Game(rules(r), [seat]);
  let id = 1000;
  g.shoe.cards = [0, ...ranks, ...Array(400).fill(10)].map((rank) => ({ id: id++, rank, suit: 'S', value: Math.min(rank, 10) }));
  g.shoe.pos = 1;
  assert.ok(g.startRound());
  const run = () => { while (g.phase !== 'betting' && !g.waiting) g.step(); };
  run();
  return { g, seat, run, act: (a) => { g.act(a); run(); } };
}

test('shoe holds the right cards and the cut card sits where it should', () => {
  const s = new BJ.Shoe(6, 0.75);
  assert.equal(s.cards.length, 312);
  assert.equal(new Set(s.cards.map((c) => c.id)).size, 312);
  assert.equal(s.cards.filter((c) => c.value === 10).length, 96);
  assert.equal(s.remaining, 311); // one burned
  while (!s.cutCardOut) s.draw();
  assert.equal(s.pos, 234);
});

test('basic strategy matches the published 6-deck charts', () => {
  const s17 = BJ.strategyFor(rules());
  assert.equal(row(s17, 'hard', 9), 'H D D D D H H H H H');
  assert.equal(row(s17, 'hard', 11), 'D D D D D D D D D H');
  assert.equal(row(s17, 'hard', 12), 'H H S S S H H H H H');
  assert.equal(row(s17, 'hard', 15), 'S S S S S H H H R H');
  assert.equal(row(s17, 'hard', 16), 'S S S S S H H R R R');
  assert.equal(row(s17, 'soft', 18), 'S Ds Ds Ds Ds S S H H H');
  assert.equal(row(s17, 'pair', 4), 'H H H P P H H H H H');
  assert.equal(row(s17, 'pair', 9), 'P P P P P S P P S S');
  const h17 = BJ.strategyFor(rules({ hitSoft17: true }));
  assert.equal(row(h17, 'hard', 11), 'D D D D D D D D D D');
  assert.equal(row(h17, 'hard', 15), 'S S S S S H H H R R');
  assert.equal(row(h17, 'hard', 17), 'S S S S S S S S S Rs');
  assert.equal(row(h17, 'soft', 19), 'S S S S Ds S S S S S');
  assert.equal(row(h17, 'pair', 8), 'P P P P P P P P P Rp');
});

test('strategy adapts to the rules', () => {
  const enhc = BJ.strategyFor(rules({ holeCard: 'none', surrender: false }));
  assert.equal(enhc.hard[11][10].code, 'H');
  assert.equal(enhc.pair[8][10].code, 'H');
  assert.equal(enhc.pair[1][1].code, 'H');
  const obo = BJ.strategyFor(rules({ holeCard: 'original', surrender: false }));
  assert.equal(obo.hard[11][10].code, 'D');
  const reno = BJ.strategyFor(rules({ doubleOn: '10-11', doubleAfterSplit: false }));
  assert.equal(reno.hard[9][5].code, 'H');
  assert.equal(reno.soft[18][5].code, 'S');
  assert.equal(reno.pair[4][5].code, 'H');
});

test('house edge is in line with published figures', () => {
  const edge = (r) => BJ.strategyFor(rules(r)).edge * 100;
  const base = edge({});
  assert.ok(Math.abs(base - 0.34) < 0.06, `6 deck S17 ${base}`);
  assert.ok(Math.abs(edge({ hitSoft17: true }) - base - 0.2) < 0.04);
  assert.ok(Math.abs(edge({ blackjackPays: 1.2 }) - base - 1.36) < 0.05);
  assert.ok(Math.abs(edge({ holeCard: 'none', surrender: false }) - edge({ surrender: false }) - 0.11) < 0.03);
});

test('payouts', () => {
  let t = rigged([1, 9, 13, 8]);
  assert.equal(t.seat.bankroll, 1015);
  t = rigged([1, 9, 13, 8], { blackjackPays: 1.2 });
  assert.equal(t.seat.bankroll, 1012);
  t = rigged([10, 10, 10, 1]); // dealer blackjack ends the hand at once
  assert.equal(t.seat.bankroll, 990);
  t = rigged([1, 10, 10, 1]);
  assert.equal(t.seat.bankroll, 1000);
  t = rigged([5, 6, 6, 10, 10]);
  t.act('double');
  assert.equal(t.seat.bankroll, 1020);
  t = rigged([10, 10, 6, 9]);
  t.act('surrender');
  assert.equal(t.seat.bankroll, 995);
});

test('insurance pays 2 to 1 and is lost otherwise', () => {
  let t = rigged([10, 1, 9, 13]);
  assert.equal(t.g.waiting.kind, 'insurance');
  t.g.insure(true);
  t.run();
  assert.equal(t.seat.bankroll, 1000);
  t = rigged([10, 1, 9, 7]);
  t.g.insure(true);
  t.run();
  t.act('stand');
  assert.equal(t.seat.bankroll, 1005);
});

test('splitting: resplits, limits and one card on aces', () => {
  let t = rigged([8, 6, 8, 10, 8, 3, 10, 2, 10]);
  t.act('split');
  assert.equal(t.seat.hands.length, 2);
  t.act('split');
  assert.equal(t.seat.hands.length, 3);
  assert.ok(t.g.legal(t.seat, t.g.waiting.hand).includes('double')); // 8 + 3
  t = rigged([1, 6, 1, 10, 5, 13, 10]);
  t.act('split');
  assert.equal(t.g.phase, 'betting');
  assert.equal(t.seat.hands[1].result, 'win'); // ace and king after a split is 21, not blackjack
  assert.equal(t.seat.bankroll, 1020);
});

test('no hole card: a late dealer blackjack takes all bets, or only the original', () => {
  for (const [holeCard, left] of [['none', 980], ['original', 990]]) {
    const t = rigged([5, 10, 6, 10, 1], { holeCard });
    t.act('double');
    assert.equal(t.seat.bankroll, left);
  }
  const t = rigged([8, 10, 8, 3, 10, 1], { holeCard: 'original' }, 1000);
  t.act('split');
  while (t.g.waiting) t.act('stand');
  assert.equal(t.seat.bankroll, 1000 - 10);
});

test('the dealer hits or stands on soft 17, and stops when every hand is out', () => {
  let t = rigged([10, 6, 8, 1, 10, 10]);
  t.act('stand');
  assert.equal(t.g.dealer.cards.length, 2);
  t = rigged([10, 6, 8, 1, 4], { hitSoft17: true });
  t.act('stand');
  assert.equal(t.g.dealer.cards.length, 3);
  assert.equal(t.seat.bankroll, 990);
  t = rigged([10, 6, 6, 5, 10]);
  t.act('hit');
  assert.equal(t.g.dealer.cards.length, 2);
});

test('counting: totals, hidden hole card, and true count', () => {
  const t = rigged([10, 5, 6, 10]);
  assert.equal(BJ.count('hilo', t.g.seen, 6, 260).running, 1); // ten -1, 5 +1, 6 +1; hole card not counted
  assert.equal(BJ.count('hilo', t.g.seen, 6, 260).trueCount, 0.2);
  const full = new BJ.Shoe(6, 1).cards;
  assert.equal(BJ.count('hilo', full, 6, 1).running, 0);
  assert.equal(BJ.count('omega2', full, 6, 1).running, 0);
  assert.equal(BJ.count('ko', full, 6, 1).running, 4);
  assert.equal(BJ.count('ko', [], 6, 312).running, -20);
});

test('count-based plays', () => {
  const r = rules({ surrender: false });
  const s = BJ.strategyFor(r);
  const play = (cards, up, tc, legal = ['stand', 'hit', 'double'], rr = r) => {
    const basic = BJ.basicPlay(BJ.strategyFor(rr), cards.map((value) => ({ value })), up, legal);
    const c = BJ.countPlay(basic, up, legal, tc, rr);
    return c ? c.action : basic.action;
  };
  assert.ok(s);
  assert.equal(play([10, 6], 10, -1), 'hit');
  assert.equal(play([10, 6], 10, 0.5), 'stand');
  assert.equal(play([10, 5], 10, 4), 'stand');
  assert.equal(play([10, 2], 4, -0.5), 'hit');
  assert.equal(play([10, 2], 3, 2), 'stand');
  assert.equal(play([10, 10], 6, 4, ['stand', 'hit', 'double', 'split']), 'split');
  const all = ['stand', 'hit', 'double', 'surrender'];
  assert.equal(play([10, 4], 10, 3, all, rules()), 'surrender');
  assert.equal(play([10, 5], 10, -1, all, rules()), 'hit');
  assert.equal(play([10, 6], 10, 2, all, rules()), 'surrender');
});

test('long run: the dealt game loses what the calculator says it should', () => {
  const rng = seeded(20261217);
  for (const r of [{}, { decks: 2, hitSoft17: true, surrender: false, blackjackPays: 1.2 }, { holeCard: 'none', doubleOn: '9-11', surrender: false, maxHands: 2 }]) {
    const seats = Array.from({ length: 5 }, () => ({ type: 'bot', style: 'basic', bankroll: 1e12, bet: 0 }));
    const g = new BJ.Game(rules(r), seats, { random: rng, randomInt: (n) => Math.floor(rng() * n) });
    let net = 0;
    let sq = 0;
    let hands = 0;
    for (let i = 0; i < 250000; i++) {
      g.startRound();
      while (g.phase !== 'betting') g.step();
      for (const s of seats) { const x = s.net / s.bet; net += x; sq += x * x; hands++; }
    }
    const error = Math.sqrt(sq / hands / hands) * 1.6; // hands sharing a dealer are correlated
    const gap = Math.abs(net / hands + g.strategy.edge);
    console.log(`simulated ${((-net / hands) * 100).toFixed(2)}%  calculated ${(g.strategy.edge * 100).toFixed(2)}%  (±${(error * 100).toFixed(2)})`);
    assert.ok(gap < 3.5 * error, `gap ${gap} vs error ${error}`);
  }
});

test('odd tables never get stuck: seven mixed players, every deck count', () => {
  const rng = seeded(7);
  const styles = ['basic', 'counter', 'cautious', 'hunch'];
  for (const decks of [1, 2, 3, 8]) for (const holeCard of ['peek', 'none', 'original']) {
    const seats = Array.from({ length: 7 }, (_, i) => ({ type: 'bot', style: styles[i % 4], bankroll: 500, bet: 0 }));
    const g = new BJ.Game(rules({ decks, holeCard, penetration: 0.9, resplitAces: true, hitSplitAces: true }), seats, { random: rng, randomInt: (n) => Math.floor(rng() * n) });
    for (let i = 0; i < 3000; i++) {
      const before = seats.map((s) => s.bankroll);
      g.startRound();
      let steps = 0;
      while (g.phase !== 'betting') { g.step(); assert.ok(++steps < 500); }
      const table = [...g.dealer.cards, ...seats.flatMap((s) => s.hands.flatMap((h) => h.cards))].map((c) => c.id);
      assert.equal(new Set(table).size, table.length, 'same card dealt twice');
      seats.forEach((s, k) => assert.ok([0, 1000].some((top) => Math.abs(s.bankroll - before[k] - s.net - top) < 1e-6)));
    }
  }
});

test('strategy worked out in bursts is the same as all at once', async () => {
  const r = rules({ decks: 3 });
  const soon = await BJ.strategySoon(r);
  assert.equal(soon, BJ.strategyFor(r));
  assert.equal(await BJ.strategySoon(rules({ decks: 7 }), () => true), null);
});

test('tutorial hands play out as their lessons say, and teach the right move', () => {
  for (const lesson of LESSONS.filter((l) => l.practice)) {
    const { deal, steps, net } = lesson.practice;
    const g = practiceGame(deal);
    const run = () => { while (g.phase !== 'betting' && !g.waiting) g.step(); };
    run();
    for (const s of steps) {
      assert.equal(g.advice(g.waiting.seat, g.waiting.hand).basic.action, s.want, lesson.title);
      g.act(s.want);
      run();
    }
    assert.equal(g.phase, 'betting', lesson.title);
    assert.equal(g.seats[0].net, net, lesson.title);
  }
});

test('trainer: rules in words match the chart', () => {
  const words = (id, r) => Object.fromEntries(drill.rulesFor(drill.SETS.find((s) => s.id === id), BJ.strategyFor(rules(r))).map((x) => [x.hand, x.text]));
  const stiff = words('stiff');
  assert.equal(stiff['17 or more'], 'Always stand.');
  assert.equal(stiff['13 and 14'], 'Stand against 2 to 6. Otherwise hit.');
  assert.equal(stiff[12], 'Stand against 4 to 6. Otherwise hit.');
  assert.equal(stiff[16], 'Stand against 2 to 6. Surrender against 9 to ace. Otherwise hit.');
  assert.equal(words('low')['8 or less'], 'Always hit.');
  assert.equal(words('low', { decks: 1 })[8].includes('Double against 5 and 6'), true);
  assert.equal(words('soft')['A,7'].includes('Double (or stand, if you can’t) against 3 to 6.'), true);
  assert.equal(drill.spans([2, 3, 4, 8, 1]), '2 to 4, 8 and ace');
});

test('trainer: every question deals the hand it asks about, under every preset', () => {
  const cells = drill.cellsOf(drill.SETS);
  assert.equal(cells.length, 280);
  for (const p of PRESETS) {
    const s = BJ.strategyFor(p.rules);
    for (const c of cells) {
      const cards = drill.dealFor(c).map((rank) => ({ rank, value: Math.min(rank, 10) }));
      const legal = ['stand', 'hit', 'double', 'surrender', ...(c.chart === 'pair' ? ['split'] : [])];
      const basic = BJ.basicPlay(s, cards, c.up, legal);
      assert.deepEqual([basic.chart, basic.row, basic.action], [c.chart, c.row, drill.answerFor(s, c).best]);
    }
  }
});

test('trainer: missed hands come back, and a set can be finished', () => {
  const rng = seeded(5);
  const s = BJ.strategyFor(rules());
  const cells = drill.cellsOf([drill.SETS[1]]);
  let progress = {};
  const recent = [];
  let asked = 0;
  const seen = {};
  while (cells.some((c) => !drill.known(progress, c, s))) {
    const c = drill.nextCell(cells, progress, s, recent, rng);
    assert.ok(!recent.slice(-4).includes(c.key));
    recent.push(c.key);
    seen[c.key] = (seen[c.key] || 0) + 1;
    const right = !(c.row === 9 && seen[c.key] === 1); // miss every 9 the first time
    progress = drill.record(progress, c, drill.answerFor(s, c).best, right);
    assert.ok(++asked < 200);
  }
  for (const c of cells) assert.ok(seen[c.key] >= (c.row === 9 ? 3 : 1));
  // A rule change that alters the right play means learning that hand again.
  const h17 = BJ.strategyFor(rules({ hitSoft17: true }));
  const ace = cells.find((c) => c.row === 11 && c.up === 1);
  assert.ok(drill.known(progress, ace, s) && !drill.known(progress, ace, h17));
});

test('counting course: every question has its right answer among the choices', () => {
  const rng = seeded(21);
  for (let i = 0; i < 4000; i++) {
    for (const q of [cd.valueQuestion(rng), cd.trueQuestion(rng), cd.betQuestion(rng), cd.playQuestion(i % 2 === 0, rng)]) {
      assert.ok(q.options.includes(q.answer), JSON.stringify(q));
      assert.equal(new Set(q.options).size, q.options.length, JSON.stringify(q));
    }
  }
  const run = cd.countRun(52);
  assert.equal(run.at(-1).count, 0);
  assert.equal(cd.countRun(20).length, 20);
});

test('counting course: plays agree with the table coach', () => {
  const rng = seeded(22);
  for (let i = 0; i < 4000; i++) {
    const r = rules({ hitSoft17: i % 2 === 0, surrender: false });
    const q = cd.playQuestion(r.hitSoft17, rng);
    if (q.play.id === 'insurance') { assert.equal(q.answer === 'Take it', q.tc >= BJ.INSURANCE_INDEX); continue; }
    const cards = q.ranks.map((value) => ({ value }));
    assert.equal(BJ.handValue(cards).total, q.play.row);
    assert.notEqual(q.ranks[0], q.ranks[1]);
    assert.ok(q.ranks.every((x) => x >= 2 && x <= 10));
    const legal = ['stand', 'hit', 'double'];
    const basic = BJ.basicPlay(BJ.strategyFor(r), cards, q.dealer, legal);
    const byCount = BJ.countPlay(basic, q.dealer, legal, q.tc, r);
    assert.equal(q.answer.toLowerCase(), (byCount || basic).action, JSON.stringify(q));
  }
});

test('joining a shoe part way: dead cards are gone, and count only if you watched them', () => {
  const seats = () => [{ type: 'human', name: 'You', bankroll: 1000, bet: 10 }, { type: 'bot', style: 'counter', name: 'Lena', bankroll: 1000 }];
  for (const watched of [true, false]) {
    const g = new BJ.Game(rules({ decks: 6 }), seats(), { random: seeded(3), randomInt: (n) => Math.floor(seeded(n)() * n) });
    const dead = g.joinShoe(156, watched);
    assert.equal(dead.length, 156);
    assert.equal(g.shoe.remaining, 6 * 52 - 1 - 156, 'burn card plus three decks out of the shoe');
    assert.equal(new Set(dead.map((c) => c.id)).size, 156, 'no card twice');
    assert.ok(!g.shoe.cutCardOut, 'room left to play');
    const hilo = BJ.count('hilo', g.seen, g.countDecks, g.shoe.remaining);
    const ko = BJ.count('ko', g.seen, g.countDecks, g.shoe.remaining);
    const tally = (sys) => dead.reduce((t, c) => t + BJ.COUNTS[sys].tags[c.value], 0);
    if (watched) {
      assert.equal(hilo.running, tally('hilo'));
      assert.equal(ko.running, -20 + tally('ko'), 'KO still starts at -20 for six decks');
      assert.equal(g.countDecks, 6);
    } else {
      assert.equal(g.seen.length, 0);
      assert.equal(hilo.running, 0);
      assert.equal(ko.start, Math.round(4 - 4 * g.shoe.remaining / 52), 'KO starts as for the decks left');
    }
    assert.ok(Math.abs(hilo.decksLeft - g.shoe.remaining / 52) < 1e-9);
    // play on through the cut card: the next shuffle starts a normal full-shoe count
    for (let i = 0; i < 200 && !g.shoe.cutCardOut; i++) {
      assert.ok(g.startRound());
      while (g.phase !== 'betting') if (!g.step()) g.waiting.kind === 'insurance' ? g.insure(false) : g.act('stand');
    }
    g.startRound();
    assert.equal(g.countDecks, 6);
  }
  const g = new BJ.Game(rules({ decks: 1, penetration: 0.5 }), seats());
  assert.ok(g.joinShoe(500, false).length <= g.maxDead, 'never past the cut card');
});

test('autoplay: plays legal moves, keeps honest tallies, and ranks the styles as it should', async () => {
  const r = rules();
  const run = (style, counting) => auto.simulate({ rules: r, hands: 40000, style, counting, unit: 10, seed: 9 });
  const random = await run('random', false);
  const basic = await run('basic', false);
  const counting = await run('basic', true);
  for (const t of [random, basic, counting]) {
    assert.equal(t.hands, 40000);
    assert.equal(t.won + t.lost + t.pushed, t.hands);
    assert.ok(t.wagered >= t.bets);
    assert.ok(t.low <= Math.min(0, t.net) && t.high >= Math.max(0, t.net));
  }
  assert.equal(basic.bets, 400000, 'flat bets without counting');
  assert.ok(counting.bets > basic.bets, 'counting raises bets when the count is high');
  assert.ok(random.net / random.bets < -0.2, 'random play loses fast');
  assert.ok(Math.abs(basic.net / basic.bets + strategy.strategyFor(r).edge) < 0.015, 'basic strategy loses about the house edge');
  const again = await run('basic', false);
  assert.deepEqual(again, basic, 'same seed, same result');

  // On a real table seat: the counter bets by the count, never past the table limits or the bankroll.
  const seat = { type: 'human', name: 'You', bankroll: 1000, bet: 10 };
  const g = new BJ.Game(r, [seat]);
  g.seen = Array(20).fill({ value: 5 });
  assert.equal(auto.autoBet(g, seat, { unit: 10, counting: false }), 10);
  assert.ok(auto.autoBet(g, seat, { unit: 10, counting: true }) > 10);
  seat.bankroll = 15;
  assert.equal(auto.autoBet(g, seat, { unit: 100, counting: true }), 15);
});
