/*
 * The computer playing your seat: by basic strategy or at random, with or without counting cards.
 * Counting here is Hi-Lo: bigger bets as the true count rises, the count-based plays, and insurance at +3.
 */
import { Game } from './game.js';
import { INSURANCE_INDEX, betUnits } from './counting.js';

export const AUTO_STYLES = {
  basic: 'Basic strategy',
  random: 'Random moves',
};

/** The bet for the next round, `unit` being the flat bet. */
export function autoBet(game, seat, { unit, counting }) {
  const { minBet, maxBet } = game.rules;
  const want = counting ? unit * betUnits(game.hiLo()) : unit;
  return Math.max(minBet, Math.min(maxBet, want, Math.floor(seat.bankroll)));
}

/** Answer whatever the game is waiting for. */
export function autoDecide(game, { style, counting }, random = Math.random) {
  const w = game.waiting;
  if (w.kind === 'insurance') {
    const yes = style === 'random' ? random() < 0.5 : counting && game.hiLo() >= INSURANCE_INDEX;
    game.insure(yes);
    return { type: 'insurance', yes };
  }
  return game.act(autoMove(game, w.seat, w.hand, { style, counting }, random));
}

export function autoMove(game, seat, hand, { style, counting }, random = Math.random) {
  const { legal, basic, count } = game.advice(seat, hand);
  if (style === 'random') return legal[Math.floor(random() * legal.length)];
  return counting && count ? count.action : basic.action;
}

/** Running totals for a stretch of autoplay. */
export const newTally = () => ({ hands: 0, won: 0, lost: 0, pushed: 0, blackjacks: 0, net: 0, wagered: 0, bets: 0, high: 0, low: 0 });

/** Add one finished round for these seats to a tally. Call it after settle, before the next round starts. */
export function tallyRound(t, seats) {
  for (const s of seats) {
    if (!s.hands.length) continue;
    t.hands++;
    t.bets += s.bet;
    t.wagered += s.insurance + s.hands.reduce((n, h) => n + h.bet, 0);
    t.blackjacks += s.hands.filter((h) => h.result === 'blackjack').length;
    t.net += s.net;
    if (s.net > 0) t.won++;
    else if (s.net < 0) t.lost++;
    else t.pushed++;
    t.high = Math.max(t.high, t.net);
    t.low = Math.min(t.low, t.net);
  }
  return t;
}

/** About how far luck alone can move a result: two standard deviations, from blackjack's ~1.15 bets per hand. */
export const luck = (t) => (t.hands ? 2 * 1.15 * (t.bets / t.hands) * Math.sqrt(t.hands) : 0);

/**
 * Play `hands` rounds alone at a table with these rules, as fast as possible, with an endless bankroll.
 * Same seed, same shoes: styles can be compared on the same cards (until their choices make them differ).
 * Runs in slices so a page can stay responsive: await it, and onProgress(done) is called between slices.
 */
export async function simulate({ rules, hands, style, counting, unit, seed = 1, onProgress, slice = 2000 }) {
  const random = seeded(seed);
  const randomInt = (n) => Math.floor(random() * n);
  const seat = { type: 'human', name: 'Sim', bankroll: 1e12, bet: unit };
  const game = new Game(rules, [seat], { random, randomInt });
  const tally = newTally();
  const choices = seeded(seed * 7 + 3);
  while (tally.hands < hands) {
    const stop = Math.min(hands, tally.hands + slice);
    while (tally.hands < stop) {
      seat.bet = autoBet(game, seat, { unit, counting });
      game.startRound();
      while (game.phase !== 'betting') if (!game.step() && game.waiting) autoDecide(game, { style, counting }, choices);
      tallyRound(tally, [seat]);
    }
    if (onProgress) onProgress(tally.hands);
    if (tally.hands < hands) await new Promise((r) => setTimeout(r, 0));
  }
  return tally;
}

/** Small repeatable generator (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
