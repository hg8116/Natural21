/*
 * The table. Nothing here touches the page: call step() to make one thing happen (a card dealt,
 * a computer player acting, the dealer drawing) and it returns an event describing it. When a
 * person has to decide, `waiting` is set and step() returns null until act() or insure() is called.
 *
 * Seat 0 is first base, the first to be dealt to.
 */
import { Shoe, handValue } from './shoe.js';
import { basicPlay, doubleAllowed, strategyFor } from './strategy.js';
import { INSURANCE_INDEX, betUnits, count, countPlay } from './counting.js';

export const DEFAULT_RULES = {
  decks: 6,
  penetration: 0.75,
  blackjackPays: 1.5,
  hitSoft17: false,
  holeCard: 'peek', // 'peek' | 'none' (late blackjack takes every bet) | 'original' (takes only the first bet)
  doubleOn: 'any',
  doubleAfterSplit: true,
  maxHands: 4,
  resplitAces: false,
  hitSplitAces: false,
  surrender: true,
  insurance: true,
  minBet: 10,
  maxBet: 500,
};

export const isNatural = (h) => h.cards.length === 2 && !h.fromSplit && handValue(h.cards).total === 21;

export class Game {
  constructor(rules, seats, options = {}) {
    this.rules = { ...DEFAULT_RULES, ...rules };
    this.random = options.random || Math.random;
    this.randomInt = options.randomInt;
    this.seats = seats;
    for (const s of seats) Object.assign(s, { hands: [], insurance: 0, insured: undefined });
    this.phase = 'betting';
    this.dealer = { cards: [], holeHidden: false };
    this.waiting = null;
    this.roundNo = 0;
    this.newShoe();
  }

  newShoe() {
    this.shoe = new Shoe(this.rules.decks, this.rules.penetration, this.randomInt);
    this.seen = [];
    this.countDecks = this.rules.decks;
  }

  get strategy() { return strategyFor(this.rules); }
  get players() { return this.seats.filter((s) => s.hands.length); }
  get upCard() { return this.dealer.cards[0]; }
  hiLo() { return count('hilo', this.seen, this.countDecks, this.shoe.remaining).trueCount; }

  /* ---------- betting ---------- */

  botBet(seat) {
    const unit = this.rules.minBet;
    const n = seat.style === 'counter' ? betUnits(this.hiLo()) : seat.style === 'hunch' ? 1 + Math.floor(this.random() * 4) : seat.style === 'cautious' ? 1 : 2;
    return Math.min(this.rules.maxBet, unit * n);
  }

  /** Start a round with the bets on the seats. Seats with no bet sit out. Returns false if nobody is in. */
  startRound() {
    if (this.phase !== 'betting') return false;
    const { minBet, maxBet } = this.rules;
    const needShuffle = this.shoe.cutCardOut;
    if (needShuffle) this.shuffle();
    const playing = [];
    for (const s of this.seats) {
      s.hands = [];
      s.insurance = 0;
      s.insured = undefined;
      if (s.type === 'empty') continue;
      if (s.type === 'bot') {
        s.bet = this.botBet(s);
        if (s.bankroll < s.bet) s.bankroll += 100 * minBet;
      }
      if (!(s.bet >= minBet && s.bet <= maxBet && s.bet <= s.bankroll)) continue;
      s.bankroll -= s.bet;
      s.hands = [this.newHand(s.bet)];
      playing.push(s);
    }
    this.dealer = { cards: [], holeHidden: false };
    if (!playing.length) return false;
    this.roundNo++;
    this.queue = [];
    for (let pass = 0; pass < 2; pass++) {
      for (const s of playing) this.queue.push(s);
      if (pass === 0 || this.rules.holeCard === 'peek') this.queue.push(this.dealer);
    }
    this.phase = 'dealing';
    this.justShuffled = needShuffle;
    return true;
  }

  newHand(bet, cards = []) {
    return { cards, bet, doubled: false, fromSplit: false, splitAces: false, surrendered: false, done: false, net: null, result: null };
  }

  shuffle(inPlay = []) {
    this.shoe.shuffle(inPlay);
    const hole = this.dealer.holeHidden ? this.dealer.cards[1] : null;
    this.seen = inPlay.filter((c) => c !== hole);
    this.countDecks = this.rules.decks;
  }

  /** The most cards that can be dead when you join: enough room is left for at least one full round. */
  get maxDead() {
    const round = 3 * (this.seats.filter((s) => s.type !== 'empty').length + 1);
    return Math.max(0, this.shoe.cutAt - 1 - round);
  }

  /**
   * Sit down at a shoe already in progress: a fresh shoe with `dead` cards gone to the discards.
   * watched: you stood behind the table and counted them, so they count. Otherwise you never saw
   * them, and your count starts at the beginning, as if the cards left were a whole shoe of their own.
   * Returns the dead cards in the order they came out.
   */
  joinShoe(dead, watched) {
    if (this.phase !== 'betting') return [];
    this.shuffle();
    const n = Math.max(0, Math.min(dead, this.maxDead));
    const cards = this.shoe.cards.slice(this.shoe.pos, this.shoe.pos + n);
    this.shoe.pos += n;
    if (watched) this.seen.push(...cards);
    else this.countDecks = this.shoe.remaining / 52;
    this.justShuffled = false;
    return cards;
  }

  draw(faceUp = true) {
    if (!this.shoe.remaining) {
      // Only possible with many players on one deck: shuffle the discards and carry on.
      this.shuffle([...this.dealer.cards, ...this.seats.flatMap((s) => s.hands.flatMap((h) => h.cards))]);
    }
    const card = this.shoe.draw();
    if (faceUp) this.seen.push(card);
    return card;
  }

  /* ---------- one step at a time ---------- */

  step() {
    if (this.waiting) return null;
    switch (this.phase) {
      case 'dealing': return this.stepDeal();
      case 'insurance': return this.stepInsurance();
      case 'peek': return this.stepPeek();
      case 'players': return this.stepPlayers();
      case 'dealer': return this.stepDealer();
      case 'settle': return this.settle();
      default: return null;
    }
  }

  stepDeal() {
    if (this.justShuffled) {
      this.justShuffled = false;
      return { type: 'shuffle' };
    }
    const to = this.queue.shift();
    const isDealer = to === this.dealer;
    const hole = isDealer && to.cards.length === 1;
    const card = this.draw(!hole);
    if (hole) to.holeHidden = true;
    (isDealer ? to.cards : to.hands[0].cards).push(card);
    if (!this.queue.length) {
      this.phase = this.rules.insurance && this.upCard.value === 1 ? 'insurance' : 'peek';
    }
    return { type: 'card', card, seat: isDealer ? null : to, hole };
  }

  stepInsurance() {
    const seat = this.players.find((s) => s.insured === undefined);
    if (!seat) {
      this.phase = 'peek';
      return this.step();
    }
    if (seat.type === 'human') {
      if (seat.bankroll >= seat.bet / 2) {
        this.waiting = { kind: 'insurance', seat };
        return null;
      }
      seat.insured = false;
      return this.step();
    }
    const take = seat.style === 'counter' ? this.hiLo() >= INSURANCE_INDEX : seat.style === 'hunch' && this.random() < 0.4;
    this.takeInsurance(seat, take);
    return take ? { type: 'insurance', seat } : this.step();
  }

  takeInsurance(seat, yes) {
    seat.insured = !!yes && seat.bankroll >= seat.bet / 2;
    if (seat.insured) {
      seat.insurance = seat.bet / 2;
      seat.bankroll -= seat.insurance;
    }
  }

  insure(yes) {
    if (!this.waiting || this.waiting.kind !== 'insurance') throw new Error('No insurance decision to make');
    this.takeInsurance(this.waiting.seat, yes);
    this.waiting = null;
  }

  stepPeek() {
    const up = this.upCard.value;
    this.phase = 'players';
    if (this.rules.holeCard !== 'peek' || (up !== 1 && up !== 10)) return this.step();
    const blackjack = handValue(this.dealer.cards).total === 21;
    if (blackjack) this.phase = 'dealer';
    return { type: 'peek', blackjack };
  }

  activeHand() {
    for (const seat of this.players) for (const hand of seat.hands) if (!hand.done) return { seat, hand };
    return null;
  }

  stepPlayers() {
    const active = this.activeHand();
    if (!active) {
      this.phase = 'dealer';
      return this.step();
    }
    const { seat, hand } = active;
    if (hand.cards.length === 1) {
      // A split hand gets its second card when its turn comes.
      const card = this.draw();
      hand.cards.push(card);
      this.finishIfDone(seat, hand);
      return { type: 'card', card, seat, hand };
    }
    if (handValue(hand.cards).total === 21) {
      hand.done = true;
      return this.step();
    }
    if (seat.type === 'human') {
      this.waiting = { kind: 'play', seat, hand };
      return null;
    }
    return this.perform(seat, hand, this.botPlay(seat, hand));
  }

  finishIfDone(seat, hand) {
    const { total } = handValue(hand.cards);
    if (total >= 21) hand.done = true;
    // Split aces get one card each, unless the rules let the player go on.
    else if (hand.splitAces && this.legal(seat, hand).length === 1) hand.done = true;
  }

  legal(seat, hand) {
    const { rules } = this;
    const { total, soft } = handValue(hand.cards);
    const two = hand.cards.length === 2;
    const canPay = seat.bankroll >= hand.bet;
    const out = ['stand'];
    if (!hand.splitAces || rules.hitSplitAces) out.push('hit');
    if (two && canPay && !hand.splitAces && (!hand.fromSplit || rules.doubleAfterSplit) && doubleAllowed(rules, total, soft)) out.push('double');
    if (two && canPay && hand.cards[0].value === hand.cards[1].value && seat.hands.length < rules.maxHands && (!hand.splitAces || rules.resplitAces)) out.push('split');
    if (two && rules.surrender && !hand.fromSplit) out.push('surrender');
    return out;
  }

  /** What basic strategy and the Hi-Lo count say about a hand. */
  advice(seat, hand) {
    const legal = this.legal(seat, hand);
    const up = this.upCard.value;
    const basic = basicPlay(this.strategy, hand.cards, up, legal);
    return { legal, basic, count: countPlay(basic, up, legal, this.hiLo(), this.rules) };
  }

  botPlay(seat, hand) {
    const { legal, basic, count: byCount } = this.advice(seat, hand);
    const { total } = handValue(hand.cards);
    if (seat.style === 'counter' && byCount) return byCount.action;
    if (seat.style === 'cautious') {
      // Never risks busting.
      if (legal.includes('split') && hand.cards[0].value === 1) return 'split';
      return total >= 12 && !handValue(hand.cards).soft ? 'stand' : basic.action === 'surrender' ? 'stand' : basic.action;
    }
    if (seat.style === 'hunch' && this.random() < 0.3) {
      const guesses = total >= 17 ? ['stand'] : legal.filter((a) => a === 'hit' || a === 'stand');
      return guesses[Math.floor(this.random() * guesses.length)];
    }
    return basic.action;
  }

  act(action) {
    if (!this.waiting || this.waiting.kind !== 'play') throw new Error('No hand to play');
    const { seat, hand } = this.waiting;
    if (!this.legal(seat, hand).includes(action)) throw new Error(`Can't ${action} this hand`);
    this.waiting = null;
    return this.perform(seat, hand, action);
  }

  perform(seat, hand, action) {
    const event = { type: 'play', action, seat, hand };
    if (action === 'stand') hand.done = true;
    else if (action === 'surrender') {
      hand.surrendered = true;
      hand.done = true;
    } else if (action === 'hit') {
      event.card = this.draw();
      hand.cards.push(event.card);
      this.finishIfDone(seat, hand);
    } else if (action === 'double') {
      seat.bankroll -= hand.bet;
      hand.bet *= 2;
      hand.doubled = true;
      event.card = this.draw();
      hand.cards.push(event.card);
      hand.done = true;
    } else if (action === 'split') {
      seat.bankroll -= hand.bet;
      const second = this.newHand(hand.bet, [hand.cards.pop()]);
      const aces = second.cards[0].value === 1;
      for (const h of [hand, second]) {
        h.fromSplit = true;
        h.splitAces = aces;
      }
      seat.hands.splice(seat.hands.indexOf(hand) + 1, 0, second);
    }
    return event;
  }

  /* ---------- dealer and payouts ---------- */

  stepDealer() {
    const d = this.dealer;
    if (d.holeHidden) {
      d.holeHidden = false;
      this.seen.push(d.cards[1]);
      return { type: 'reveal', card: d.cards[1] };
    }
    const hands = this.players.flatMap((s) => s.hands);
    const unbusted = hands.filter((h) => handValue(h.cards).total <= 21);
    const live = unbusted.filter((h) => !isNatural(h) && !h.surrendered);
    const { total, soft } = handValue(d.cards);
    const needsSecond = d.cards.length < 2 && (unbusted.length > 0 || this.players.some((s) => s.insurance));
    const draws = live.length > 0 && (total < 17 || (total === 17 && soft && this.rules.hitSoft17));
    if (needsSecond || draws) {
      const card = this.draw();
      d.cards.push(card);
      return { type: 'card', card, seat: null };
    }
    this.phase = 'settle';
    return this.step();
  }

  settle() {
    const d = this.dealer;
    const dealerTotal = handValue(d.cards).total;
    const dealerBJ = d.cards.length === 2 && dealerTotal === 21;
    for (const seat of this.players) {
      seat.net = 0;
      if (seat.insurance) {
        if (dealerBJ) {
          seat.bankroll += seat.insurance * 3;
          seat.net += seat.insurance * 2;
        } else seat.net -= seat.insurance;
      }
      for (const h of seat.hands) {
        const { total } = handValue(h.cards);
        if (total > 21) [h.result, h.net] = ['bust', -h.bet];
        else if (h.surrendered && !dealerBJ) [h.result, h.net] = ['surrender', -h.bet / 2];
        else if (isNatural(h)) [h.result, h.net] = dealerBJ ? ['push', 0] : ['blackjack', h.bet * this.rules.blackjackPays];
        else if (dealerBJ) [h.result, h.net] = ['lose', -h.bet];
        else if (dealerTotal > 21 || total > dealerTotal) [h.result, h.net] = ['win', h.bet];
        else [h.result, h.net] = total === dealerTotal ? ['push', 0] : ['lose', -h.bet];
        if (dealerBJ && this.rules.holeCard === 'original' && h.result !== 'push') {
          // Only the original bet is lost; doubled and split money comes back.
          const first = h === seat.hands[0];
          h.net = first ? -seat.bet : 0;
          if (!first) h.result = 'returned';
        }
        seat.bankroll += h.bet + h.net;
        seat.net += h.net;
      }
    }
    this.phase = 'betting';
    return { type: 'settle', dealerTotal, dealerBJ };
  }
}
