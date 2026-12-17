/* Questions for the counting course. All Hi-Lo. */
import { COUNTS, INDEXES, INSURANCE_INDEX, betUnits } from './counting.js';
import { Shoe, rankLabel } from './shoe.js';
import { ACTIONS, capital, handName, money, signed, upText } from './words.js';

const { tags } = COUNTS.hilo;
const any = (list, random) => list[Math.floor(random() * list.length)];
export const tagOf = (card) => tags[card.value];

export function valueQuestion(random = Math.random) {
  // Even odds for low, middle and high, so the three answers come up equally often.
  const value = any(any([[2, 3, 4, 5, 6], [7, 8, 9], [10, 10, 10, 10, 1]], random), random);
  const rank = value === 10 ? any([10, 11, 12, 13], random) : value;
  return {
    key: rank,
    ranks: [rank],
    options: ['+1', '0', '−1'],
    answer: signed(tags[value]),
    why: value === 10 || value === 1 ? `${rankLabel(rank)} is a high card, so it’s −1.` : value >= 7 ? '7, 8 and 9 don’t count.' : `${value} is a low card, so it’s +1.`,
  };
}

/** Cards from one freshly shuffled deck, with the count after each. */
export function countRun(n, randomInt) {
  const cards = new Shoe(1, 1, randomInt).cards.slice(0, n);
  let count = 0;
  return cards.map((card) => ({ card, count: (count += tagOf(card)) }));
}

export function trueQuestion(random = Math.random) {
  const decks = any([1, 1.5, 2, 2.5, 3, 4, 5], random);
  let running = 0;
  while (!running) running = Math.floor(random() * 25) - 12;
  const answer = Math.floor(running / decks);
  const exact = running / decks;
  const wrong = [...new Set([answer + 1, answer - 1, running, answer + 2, answer - 2])].filter((v) => v !== answer).slice(0, 3);
  return {
    key: `${running}/${decks}`,
    running,
    decks,
    ask: `Running count ${signed(running)}, ${decks} ${decks === 1 ? 'deck' : 'decks'} left. What’s the true count?`,
    options: [answer, ...wrong].sort((a, b) => a - b).map((v) => signed(v)),
    answer: signed(answer),
    why: `${signed(running)} divided by ${decks} is ${Number.isInteger(exact) ? signed(exact) : `about ${signed(exact, 1)}, which rounds down to ${signed(answer)}`}.`,
  };
}

const BET = 10;
export function betQuestion(random = Math.random) {
  const tc = any([-2, 0, 1, 2, 3, 4, 5, 6], random);
  return {
    key: tc,
    ask: `The true count is ${signed(tc)} and the minimum is ${money(BET)}. What’s your next bet?`,
    options: [1, 2, 4, 6, 8].map((n) => money(n * BET)),
    answer: money(betUnits(tc) * BET),
    why: `At ${tc < 2 ? '+1 or lower' : tc >= 5 ? '+5 or higher' : signed(tc)}, bet ${betUnits(tc) === 1 ? 'the minimum' : `${betUnits(tc)} times the minimum`}.`,
  };
}

const FIRST = ['hard-16-10', 'hard-15-10', 'hard-10-10', 'hard-12-3', 'hard-12-2', 'hard-11-1', 'hard-9-2'];
/** The count-based plays to learn first, for a table where the dealer hits or stands on soft 17. */
export function firstPlays(hitSoft17) {
  const plays = FIRST.map((id) => {
    const [chart, row, up, above, stands, hits, below] = INDEXES.find((r) => r.slice(0, 3).join('-') === id);
    const index = hitSoft17 ? hits : stands;
    return { id, chart, row, up, index, above, below, when: index > 0 && index < 1 ? 'above 0' : `${signed(index)} or higher` };
  });
  return [{ id: 'insurance', index: INSURANCE_INDEX, when: `${signed(INSURANCE_INDEX)} or higher` }, ...plays];
}

export function playQuestion(hitSoft17, random = Math.random) {
  const p = any(firstPlays(hitSoft17), random);
  const tc = Math.round(p.index) + any([-2, -1, 0, 1, 2], random);
  const key = `${p.id}/${tc}`;
  if (p.id === 'insurance') {
    return {
      key, tc, play: p, dealer: 1,
      ask: `The dealer shows an ace and the true count is ${signed(tc)}. Insurance?`,
      options: ['Take it', 'Say no'],
      answer: tc >= p.index ? 'Take it' : 'Say no',
      why: `Take insurance at ${p.when}, and never below.`,
    };
  }
  const high = p.row > 11 ? (random() < 0.5 && p.row < 16 ? 9 : 10) : Math.ceil((p.row + 1) / 2);
  return {
    key, tc, play: p, dealer: p.up, ranks: [high, p.row - high],
    ask: `${capital(handName(p))} against ${upText(p.up)}, true count ${signed(tc)}.`,
    options: [ACTIONS.hit, ACTIONS[p.above]],
    answer: ACTIONS[tc >= p.index ? p.above : p.below],
    why: `${ACTIONS[p.above]} when the true count is ${p.when}. Otherwise ${p.below}.`,
  };
}
