/* Typical rules by place. Every casino sets its own, so treat these as starting points. */
(function (root) {
  'use strict';
  const BJ = (root.BJ = root.BJ || {});
  const base = BJ.DEFAULT_RULES;
  BJ.PRESETS = [
    { id: 'standard', name: 'Standard six deck', note: 'Good, widely taught rules. A sensible place to learn.', rules: {} },
    { id: 'vegas32', name: 'Las Vegas shoe, 3 to 2', note: 'The better six-deck game, usually at higher minimums.', rules: { resplitAces: true, minBet: 25, maxBet: 1000 } },
    { id: 'vegas65', name: 'Las Vegas Strip, 6 to 5', note: 'Common at lower minimums. The short payout roughly triples the house edge.', rules: { blackjackPays: 1.2, hitSoft17: true, surrender: false, minBet: 15 } },
    { id: 'double', name: 'Vegas double deck', note: 'Two decks, dealt less deeply, dealer hits soft 17.', rules: { decks: 2, penetration: 0.65, hitSoft17: true, surrender: false, minBet: 25 } },
    { id: 'single65', name: 'Single deck, 6 to 5', note: 'One deck sounds good, but the payout gives it all back.', rules: { decks: 1, penetration: 0.5, blackjackPays: 1.2, hitSoft17: true, doubleAfterSplit: false, surrender: false } },
    { id: 'reno', name: 'Reno', note: 'Doubling on 10 and 11 only.', rules: { decks: 2, penetration: 0.6, hitSoft17: true, doubleOn: '10-11', doubleAfterSplit: false, surrender: false } },
    { id: 'ac', name: 'Atlantic City', note: 'Eight decks with late surrender.', rules: { decks: 8, hitSoft17: true, minBet: 15 } },
    { id: 'europe', name: 'European', note: 'The dealer takes no second card until everyone has played.', rules: { holeCard: 'none', doubleOn: '9-11', doubleAfterSplit: false, maxHands: 2, surrender: false } },
    { id: 'uk', name: 'United Kingdom', note: 'No hole card, but you can double any two cards.', rules: { holeCard: 'none', surrender: false } },
    { id: 'australia', name: 'Australia', note: 'No hole card, and a late dealer blackjack takes only your original bet.', rules: { decks: 8, holeCard: 'original', doubleOn: '9-11', maxHands: 3, surrender: false, minBet: 15 } },
  ].map((p) => ({ ...p, rules: { ...base, ...p.rules } }));
  BJ.PAYOUTS = [[2, '2 to 1', 'promotions'], [1.5, '3 to 2', 'standard'], [1.4, '7 to 5', ''], [1.2, '6 to 5', 'common on the Strip'], [1, '1 to 1', 'even money']];
})(typeof window !== 'undefined' ? window : globalThis);
