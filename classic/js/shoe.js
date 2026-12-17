/* Cards and the shoe. A card is { id, rank 1-13, suit 'S'|'H'|'D'|'C', value 1-10 } (an ace has value 1). */
(function (root) {
  'use strict';
  const BJ = (root.BJ = root.BJ || {});
  const SUITS = ['S', 'H', 'D', 'C'];

  BJ.rankLabel = (rank) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[rank] || String(rank));
  BJ.valueLabel = (value) => (value === 1 ? 'A' : String(value));

  /** Best total of a hand, and whether an ace is being counted as 11. */
  BJ.handValue = function (cards) {
    let sum = 0;
    let ace = false;
    for (const c of cards) {
      sum += c.value;
      if (c.value === 1) ace = true;
    }
    return ace && sum <= 11 ? { total: sum + 10, soft: true } : { total: sum, soft: false };
  };

  /** Unbiased integer in [0, n) from the browser's secure generator. */
  function secureInt(n) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / n) * n;
    do root.crypto.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  }

  class Shoe {
    /** randomInt(n) can be replaced to get repeatable shuffles in tests. */
    constructor(decks, penetration, randomInt) {
      this.decks = decks;
      this.penetration = penetration;
      this.randomInt = randomInt || secureInt;
      this.shuffle();
    }

    get size() { return this.decks * 52; }
    get remaining() { return this.cards.length - this.pos; }
    get cutCardOut() { return this.remaining <= this.size - this.cutAt; }
    /** Cards still to come before the cut card shows. */
    get untilCut() { return Math.max(0, this.remaining - (this.size - this.cutAt)); }

    /** Shuffle every card except those still on the table, then burn one. */
    shuffle(inPlay = []) {
      const held = new Set(inPlay.map((c) => c.id));
      const cards = [];
      let id = 0;
      for (let d = 0; d < this.decks; d++) {
        for (const suit of SUITS) {
          for (let rank = 1; rank <= 13; rank++, id++) {
            if (!held.has(id)) cards.push({ id, rank, suit, value: Math.min(rank, 10) });
          }
        }
      }
      for (let i = cards.length - 1; i > 0; i--) {
        const j = this.randomInt(i + 1);
        const t = cards[i];
        cards[i] = cards[j];
        cards[j] = t;
      }
      this.cards = cards;
      this.cutAt = Math.round(this.size * this.penetration);
      this.pos = cards.length > 1 ? 1 : 0; // the burn card, never shown
    }

    draw() { return this.cards[this.pos++]; }
  }
  BJ.Shoe = Shoe;
})(typeof window !== 'undefined' ? window : globalThis);
