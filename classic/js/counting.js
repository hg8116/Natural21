/* Card counting systems, true count, and the best-known count-based changes to basic strategy. */
(function (root) {
  'use strict';
  const BJ = (root.BJ = root.BJ || {});

  // tags[v] is the count for a card of value v (index 1 = ace, 10 = ten, J, Q, K)
  BJ.COUNTS = {
    hilo: { name: 'Hi-Lo', balanced: true, tags: [0, -1, 1, 1, 1, 1, 1, 0, 0, 0, -1] },
    ko: { name: 'Knock-Out (KO)', balanced: false, tags: [0, -1, 1, 1, 1, 1, 1, 1, 0, 0, -1] },
    omega2: { name: 'Omega II', balanced: true, tags: [0, 0, 1, 1, 2, 2, 2, 1, 0, -1, -2] },
  };

  /** Count from the cards seen since the last shuffle. KO starts below zero so that +4 always means the same thing. */
  BJ.count = function (systemId, seen, decks, cardsLeft) {
    const sys = BJ.COUNTS[systemId];
    const start = sys.balanced ? 0 : 4 - 4 * decks;
    let running = start;
    for (const c of seen) running += sys.tags[c.value];
    const decksLeft = Math.max(cardsLeft, 1) / 52;
    return { running, start, decksLeft, trueCount: sys.balanced ? running / decksLeft : null, balanced: sys.balanced };
  };

  /*
   * Hi-Lo index plays (the "Illustrious 18" and "Fab 4"), for multi-deck shoes.
   * [chart, row, upcard, play at or above the index, index when dealer stands on soft 17, index when dealer hits, play below]
   */
  const INDEXES = [
    ['hard', 16, 10, 'stand', 0.001, 0.001, 'hit'],
    ['hard', 15, 10, 'stand', 4, 4, 'hit'],
    ['pair', 10, 5, 'split', 5, 5, 'stand'],
    ['pair', 10, 6, 'split', 4, 4, 'stand'],
    ['hard', 10, 10, 'double', 4, 4, 'hit'],
    ['hard', 12, 3, 'stand', 2, 2, 'hit'],
    ['hard', 12, 2, 'stand', 3, 3, 'hit'],
    ['hard', 11, 1, 'double', 1, -1, 'hit'],
    ['hard', 9, 2, 'double', 1, 1, 'hit'],
    ['hard', 10, 1, 'double', 4, 3, 'hit'],
    ['hard', 9, 7, 'double', 3, 3, 'hit'],
    ['hard', 16, 9, 'stand', 5, 5, 'hit'],
    ['hard', 13, 2, 'stand', -1, -1, 'hit'],
    ['hard', 12, 4, 'stand', 0, 0, 'hit'],
    ['hard', 12, 5, 'stand', -2, -2, 'hit'],
    ['hard', 12, 6, 'stand', -1, -3, 'hit'],
    ['hard', 13, 3, 'stand', -2, -2, 'hit'],
  ];
  const SURRENDERS = [
    ['hard', 14, 10, 3, 3],
    ['hard', 15, 10, 0, 0],
    ['hard', 15, 9, 2, 2],
    ['hard', 15, 1, 1, -1],
  ];

  /** A play that differs from basic strategy at this Hi-Lo true count, or null. */
  BJ.countPlay = function (basic, upValue, legal, trueCount, rules) {
    const at = (r) => r[0] === basic.chart && r[1] === basic.row && r[2] === upValue;
    const col = rules.hitSoft17 ? 1 : 0;
    if (legal.includes('surrender')) {
      const s = SURRENDERS.find(at);
      if (s && trueCount >= s[3 + col]) {
        return basic.action === 'surrender' ? null : { action: 'surrender', index: s[3 + col], above: true };
      }
      if (basic.action === 'surrender' && !s) return null;
    }
    const r = INDEXES.find(at);
    let action = null;
    let index = 0;
    let above = false;
    if (r) {
      index = r[4 + col];
      above = trueCount >= index;
      action = above ? r[3] : r[6];
    } else if (basic.action === 'surrender') {
      index = SURRENDERS.find(at)[3 + col];
      action = 'hit';
    }
    if (!action || action === basic.action || !legal.includes(action)) return null;
    return { action, index: Math.round(index), above };
  };

  BJ.INSURANCE_INDEX = 3;

  /** A common 1 to 8 bet spread, in betting units. */
  BJ.betUnits = (trueCount) => (trueCount < 2 ? 1 : trueCount < 3 ? 2 : trueCount < 4 ? 4 : trueCount < 5 ? 6 : 8);
})(typeof window !== 'undefined' ? window : globalThis);
