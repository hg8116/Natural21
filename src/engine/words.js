/* Wording shared by the table, the coach and the tutorial. */
import { PAYOUTS } from './presets.js';
import { handValue, rankLabel } from './shoe.js';

export const ACTIONS = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' };
export const KEYS = { hit: 'H', stand: 'S', double: 'D', split: 'P', surrender: 'R' };
export const STYLES = {
  basic: 'Plays basic strategy',
  counter: 'Counts cards',
  cautious: 'Never risks busting',
  hunch: 'Plays hunches',
};
export const RESULTS = { win: 'Win', lose: 'Lose', push: 'Push', bust: 'Bust', blackjack: 'Blackjack', surrender: 'Surrender', returned: 'Returned' };
export const SUITS = {
  S: { symbol: '♠\uFE0E', name: 'spades' },
  H: { symbol: '♥\uFE0E', name: 'hearts', red: true },
  D: { symbol: '♦\uFE0E', name: 'diamonds', red: true },
  C: { symbol: '♣\uFE0E', name: 'clubs' },
};

export const money = (n) =>
  `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const signed = (n, digits = 0) => {
  const t = Math.abs(n).toFixed(digits);
  return +t === 0 ? t : (n > 0 ? '+' : '−') + t;
};
export const payText = (v) => PAYOUTS.find((p) => p[0] === v)[1];
export const upText = (v) => (v === 1 ? 'an ace' : v === 8 ? 'an 8' : `a ${v}`);
export const capital = (s) => s.replace(/^./, (c) => c.toUpperCase());

export function totalText(cards) {
  const { total, soft } = handValue(cards);
  if (cards.length === 1 && soft) return 'Ace';
  return soft && total < 21 ? `${total - 10} or ${total}` : String(total);
}

export function handName({ chart, row }) {
  if (chart === 'pair') return `a pair of ${{ 1: 'aces', 6: 'sixes', 10: 'tens' }[row] || `${row}s`}`;
  return `${chart} ${row}`;
}

/** A short reason, so the play can be remembered as an idea rather than a table entry. */
export function reason({ chart, row }, action, up) {
  const weak = up >= 2 && up <= 6;
  if (action === 'surrender') return 'This hand loses so often that giving up half the bet costs less than playing it.';
  if (action === 'split') {
    if (row === 1) return 'Each ace starts a hand that is one ten away from 21.';
    if (row === 8) return '16 is the worst total in the game. Two hands starting with 8 do better.';
    if (row === 10) return 'Breaking up 20 rarely pays.';
    if (row === 9) return `18 is decent, but two hands starting with 9 do better against ${upText(up)}.`;
    return weak ? `The dealer is weak with ${upText(up)}, so two fresh starts beat one poor total.` : 'Two fresh starts beat one poor total here.';
  }
  if (action === 'double') {
    if (chart === 'soft') return `The dealer often busts with ${upText(up)} and one card can't bust you, so get more money out.`;
    return row === 11 || row === 10 || row === 5 ? 'One more card often makes a very strong total, so bet more while you are ahead.' : `You're a small favorite against ${upText(up)}. One card is usually enough.`;
  }
  if (action === 'stand') {
    if (chart === 'pair' && row === 10) return '20 already wins most of the time. Keep it.';
    if (row >= 19 && chart !== 'pair') return 'This is already a strong total.';
    if (chart === 'soft') return `18 holds up well enough against ${upText(up)}.`;
    if (chart === 'pair') return `Splitting doesn't help against ${upText(up)}. Keep the total you have.`;
    if (row >= 17) return 'Another card would bust you too often.';
    if (weak) return `The dealer often busts with ${upText(up)}. Don't risk busting first.`;
    return 'Standing loses a little less here than drawing.';
  }
  if (chart === 'soft') return up >= 9 || up === 1 ? `${row} isn't enough against ${upText(up)}, and one card can't bust you.` : "One card can't bust you, so try to improve for free.";
  if (chart === 'hard' && row <= 11) return "You can't bust with one card.";
  if (chart === 'pair') return `Splitting would put more money into a losing spot against ${upText(up)}.`;
  if (row === 12 && weak) return "Only a ten busts you, and the dealer isn't quite weak enough to wait for.";
  return `The dealer is likely to make 17 or better with ${upText(up)}, so you have to improve.`;
}

/** One line about something that just happened at the table. */
export function describe(e, game) {
  const name = e.seat && e.seat.name;
  const verb = (v) => `${name} ${/^you$/i.test(name) ? v : `${v}s`}`;
  const dealerTotal = () => handValue(game.dealer.cards).total;
  switch (e.type) {
    case 'shuffle': return 'Shuffling a fresh shoe.';
    case 'peek': return e.blackjack ? 'The dealer has blackjack.' : 'Dealer checks the hole card. No blackjack.';
    case 'reveal': return `Dealer turns over ${rankLabel(e.card.rank)}, for ${dealerTotal()}.`;
    case 'insurance': return `${verb('take')} insurance.`;
    case 'play': return `${verb(e.action)}.`;
    case 'card':
      if (game.phase === 'dealing' || game.phase === 'insurance') return 'Dealing.';
      return e.seat ? `${verb('get')} ${rankLabel(e.card.rank)}.` : `Dealer draws ${rankLabel(e.card.rank)}, for ${dealerTotal()}.`;
    default: return '';
  }
}
