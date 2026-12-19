/*
 * Everything that outlives a screen: the game, settings, results and tutorial progress.
 * The game object changes in place, so components subscribe to a version number.
 */
import { useSyncExternalStore } from 'react';
import { DEFAULT_RULES, Game } from '../engine/game.js';
import { COUNTS, INSURANCE_INDEX, count } from '../engine/counting.js';
import { record } from '../engine/drill.js';
import { strategySoon } from '../engine/strategy.js';
import { ACTIONS, capital, describe, handName, money, upText } from '../engine/words.js';
import { setSound, sound } from '../sound.js';
import { autoBet, autoDecide, newTally, tallyRound } from '../engine/autoplay.js';

const KEY = 'natural-21';
const OLD_KEY = 'blackjack-table'; // the version before React saved the same data here

const DEFAULTS = {
  rules: DEFAULT_RULES,
  seats: [
    { name: 'Priya', type: 'bot', style: 'basic' }, { name: 'Sam', type: 'empty', style: 'basic' },
    { name: 'Marcus', type: 'bot', style: 'hunch' }, { name: 'You', type: 'human', style: 'basic' },
    { name: 'Alex', type: 'empty', style: 'basic' }, { name: 'Lena', type: 'bot', style: 'counter' },
    { name: 'Jo', type: 'empty', style: 'basic' },
  ],
  bankroll: 1000, presets: [], advice: 'before', system: 'hilo', countMode: 'show', quizEvery: 3, speed: 1, tags: false, panel: true, sound: true,
};
const newStats = () => ({ hands: 0, won: 0, pushed: 0, net: 0, decisions: 0, right: 0, checks: 0, checksRight: 0, mistakes: {} });
const DELAY = { shuffle: 1300, card: 300, play: 480, insurance: 400, peek: 900, reveal: 600 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function load() {
  for (const key of [KEY, OLD_KEY]) {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data) return data;
    } catch { /* unreadable or blocked: start fresh */ }
  }
  return {};
}

class Store {
  constructor() {
    const saved = load();
    this.settings = { ...DEFAULTS, ...saved.settings };
    this.settings.rules = { ...DEFAULT_RULES, ...this.settings.rules };
    this.stats = { ...newStats(), ...saved.stats };
    this.lessons = saved.lessons || [];
    this.drill = saved.drill || {}; // strategy trainer progress, by hand
    this.counting = saved.counting || []; // finished steps of the counting course
    this.watched = saved.watched || []; // lesson videos played
    this.listeners = new Set();
    this.version = 0;
    this.game = new Game(this.settings.rules, this.makeSeats(saved.money));
    this.selected = this.people[0] || null;
    this.pending = null; // settings waiting for the hand to finish
    this.feedback = null; // what the coach said about the last play
    this.status = '';
    this.check = null; // result of the last count check
    this.roundsSinceCheck = 0;
    this.running = false;
    this.auto = null; // autoplay in progress
    this.autoResult = null; // how the last autoplay went, until it's dismissed
    strategySoon(this.settings.rules).then(() => this.emit());
  }

  subscribe = (fn) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  emit() {
    setSound(this.settings.sound);
    this.version++;
    for (const fn of this.listeners) fn();
  }
  save() {
    const live = this.game.phase !== 'betting';
    const money = this.game.seats.map((s) => ({
      // A hand cut short by closing the page is returned, not lost.
      bankroll: s.bankroll + (live ? s.insurance + s.hands.reduce((t, h) => t + h.bet, 0) : 0),
      bet: s.bet,
    }));
    try {
      localStorage.setItem(KEY, JSON.stringify({ settings: this.settings, stats: this.stats, lessons: this.lessons, drill: this.drill, counting: this.counting, watched: this.watched, money }));
    } catch { /* private browsing: play on without saving */ }
  }
  changed() {
    this.save();
    this.emit();
  }

  get people() { return this.game.seats.filter((s) => s.type === 'human'); }
  get betting() { return this.game.phase === 'betting'; }

  makeSeats(saved = []) {
    const { seats, rules, bankroll } = this.settings;
    return seats.map((s, i) => {
      const old = saved[i] || {};
      const bet = old.bet === undefined ? rules.minBet : old.bet;
      return {
        ...s, id: i,
        bankroll: old.bankroll >= 0 ? old.bankroll : bankroll,
        bet: s.type === 'human' ? Math.min(rules.maxBet, Math.max(rules.minBet, bet)) : 0,
      };
    });
  }

  /* ---------- playing ---------- */

  /** Why the bets can't be dealt, if they can't. */
  get betProblem() {
    const { minBet } = this.game.rules;
    const bad = this.people.find((p) => p.bet && (p.bet < minBet || p.bet > p.bankroll));
    if (!bad) return '';
    return bad.bet < minBet ? `${bad.name}: the minimum bet is ${money(minBet)}.` : `${bad.name} can't cover a ${money(bad.bet)} bet.`;
  }
  get broke() { return this.people.find((p) => p.bankroll < this.game.rules.minBet); }

  deal() {
    if (!this.betting || this.running || this.betProblem || this.broke) return;
    this.feedback = null;
    this.check = null;
    if (!this.game.startRound()) {
      this.status = 'Place a bet to deal.';
      return this.emit();
    }
    this.status = 'Dealing.';
    this.run();
  }

  async run() {
    if (this.running) return;
    this.running = true;
    const { game } = this;
    while (game === this.game && game.phase !== 'betting') {
      const e = game.step();
      if (!e) break;
      this.announce(e);
      const ms = (DELAY[e.type] || 0) * this.settings.speed;
      if (ms) {
        this.emit();
        await wait(ms);
      }
    }
    this.running = false;
    this.emit();
  }

  /** Show and sound one thing that happened at the table. */
  announce(e) {
    if (e.type === 'settle') return this.finishRound(e);
    if (e.type === 'shuffle') sound.shuffle();
    else if (e.type === 'reveal') sound.flip();
    else if (e.card) sound.card();
    if (e.card) this.check = null;
    this.status = describe(e, this.game);
  }

  /* ---------- autoplay ---------- */

  /**
   * Let the computer play every person's seat. opts: { hands, upBy, downBy, style, counting, watch }.
   * upBy and downBy (dollars, 0 for none) stop it early. Watching plays at table speed; otherwise it runs
   * flat out and only the results show. Your own learning stats are left alone.
   */
  autoplay(opts) {
    if (!this.betting || this.running || !this.people.length) return;
    this.feedback = null;
    this.check = null;
    this.autoResult = null;
    const units = new Map(this.people.map((s) => [s, Math.max(s.bet || 0, this.game.rules.minBet)]));
    this.auto = { ...opts, units, tally: newTally(), stop: null, startBankroll: this.people.reduce((t, s) => t + s.bankroll, 0) };
    this.autoLoop(this.auto);
  }
  /** Stop after the hand being played. */
  stopAuto() { if (this.auto) this.auto.stop = this.auto.stop || 'You stopped it.'; }
  /** Stop watching and finish the rest straight away. */
  skipAuto() { if (this.auto) this.auto.watch = false; }
  closeAutoResult() { this.autoResult = null; this.emit(); }

  async autoLoop(a) {
    const { game } = this;
    this.running = true;
    this.emit();
    let ticks = 0;
    while (this.auto === a && game === this.game) {
      if (game.phase === 'betting') {
        const t = a.tally;
        if (!a.stop && t.hands / a.units.size >= a.hands) a.stop = `Played all ${a.hands} hands.`;
        if (!a.stop && a.upBy && t.net >= a.upBy) a.stop = `Up ${money(t.net)}, so it stopped.`;
        if (!a.stop && a.downBy && t.net <= -a.downBy) a.stop = `Down ${money(-t.net)}, so it stopped.`;
        if (!a.stop && this.broke) a.stop = `${this.broke.name} ran out of money.`;
        if (a.stop) break;
        for (const [s, unit] of a.units) s.bet = autoBet(game, s, { unit, counting: a.counting });
        if (!game.startRound()) { a.stop = 'Nobody could bet.'; break; }
      }
      const e = game.step();
      let ms = 0;
      if (e) {
        if (e.type === 'settle') tallyRound(a.tally, [...a.units.keys()]);
        if (a.watch) {
          this.announce(e);
          ms = e.type === 'settle' ? 1400 : DELAY[e.type] || 0;
        } else if (e.type === 'settle' && this.pending) this.finishRound(e, true); // settings saved mid-run apply now
      } else if (game.waiting) {
        const done = autoDecide(game, a);
        if (a.watch) {
          if (done && done.type !== 'insurance') this.announce(done);
          else this.status = done ? (done.yes ? 'Insurance taken.' : 'No insurance.') : '';
          ms = DELAY.play;
        }
      }
      if (a.watch && ms) {
        this.emit();
        await wait(ms * this.settings.speed);
      } else if (++ticks % 3000 === 0) {
        this.emit();
        await wait(0);
      }
    }
    // Put your own bet back. Someone who ran out keeps it for after they buy back in.
    for (const [s, unit] of a.units) s.bet = s.bankroll < game.rules.minBet ? unit : Math.min(unit, Math.floor(s.bankroll));
    if (this.auto === a) {
      this.auto = null;
      this.autoResult = { ...a, rules: { ...game.rules }, endBankroll: this.people.reduce((t, s) => t + s.bankroll, 0) };
      this.status = a.stop || '';
    }
    this.running = false;
    this.save();
    this.emit();
  }

  finishRound(e, quiet = false) {
    const { game, stats } = this;
    const players = this.people.filter((s) => s.hands.length);
    let net = 0;
    for (const s of players) {
      net += s.net;
      if (this.auto) continue; // the computer's play isn't yours
      for (const h of s.hands) {
        stats.hands++;
        if (h.net > 0) stats.won++;
        if (h.net === 0) stats.pushed++;
      }
    }
    if (!this.auto) stats.net += net;
    if (players.length && !quiet) (net > 0 ? sound.win : net < 0 ? sound.lose : sound.push)();
    this.roundsSinceCheck++;
    const dealer = e.dealerBJ ? 'Dealer has blackjack. ' : e.dealerTotal > 21 ? 'Dealer busts. ' : game.dealer.cards.length > 1 ? `Dealer has ${e.dealerTotal}. ` : '';
    this.status = dealer + (!players.length ? '' : net > 0 ? `You win ${money(net)}.` : net < 0 ? `You lose ${money(-net)}.` : 'You break even.');
    for (const s of this.people) if (s.bet > s.bankroll && s.bankroll >= game.rules.minBet) s.bet = Math.floor(s.bankroll);
    if (this.pending) {
      const next = this.pending;
      this.pending = null;
      this.applySettings(next);
    }
    this.save();
  }

  act(action) {
    const { game, stats, settings } = this;
    const w = game.waiting;
    if (!w || w.kind !== 'play' || this.running) return;
    const { legal, basic, count: byCount } = game.advice(w.seat, w.hand);
    if (!legal.includes(action)) return;
    const up = game.upCard.value;
    const counted = !!byCount && settings.system === 'hilo' && action === byCount.action;
    const right = action === basic.action || counted;
    stats.decisions++;
    if (right) stats.right++;
    else {
      const key = `${capital(handName(basic))} against ${upText(up)}: ${ACTIONS[basic.action].toLowerCase()}`;
      stats.mistakes[key] = (stats.mistakes[key] || 0) + 1;
    }
    this.feedback = !right || settings.advice === 'after' ? { kind: 'play', right, action, basic, up, counted } : null;
    const e = game.act(action);
    if (e.card) {
      this.check = null;
      sound.card();
    }
    this.status = describe(e, game);
    this.running = true;
    this.emit();
    wait(DELAY.play * settings.speed * 0.8).then(() => {
      this.running = false;
      this.run();
    });
  }

  insure(yes) {
    const { game, stats, settings } = this;
    if (!game.waiting || game.waiting.kind !== 'insurance' || this.running) return;
    const right = !yes || (settings.system === 'hilo' && game.hiLo() >= INSURANCE_INDEX);
    stats.decisions++;
    if (right) stats.right++;
    else stats.mistakes['Insurance: decline it'] = (stats.mistakes['Insurance: decline it'] || 0) + 1;
    this.feedback = right ? null : { kind: 'insurance' };
    game.insure(yes);
    this.run();
  }

  bet(amount) {
    if (amount !== this.selected.bet) sound.chip();
    this.selected.bet = amount;
    this.status = '';
    this.changed();
  }
  select(id) {
    this.selected = this.game.seats[id];
    this.status = '';
    this.emit();
  }
  rebuy(seat) {
    seat.bankroll += Math.max(this.settings.bankroll, this.game.rules.minBet);
    this.status = '';
    this.changed();
  }
  shuffle() {
    if (!this.betting || this.running) return;
    this.game.shuffle();
    sound.shuffle();
    this.check = null;
    this.roundsSinceCheck = 0;
    this.status = 'Fresh shoe. The count starts over.';
    this.emit();
  }

  /**
   * Sit down at a shoe already in progress, with `dead` cards gone. watched: you counted them
   * from behind the table. Returns the dead cards, so they can be shown to someone watching.
   */
  joinShoe(dead, watched) {
    if (!this.betting || this.running) return [];
    const cards = this.game.joinShoe(dead, watched);
    sound.shuffle();
    this.check = null;
    this.feedback = null;
    this.roundsSinceCheck = 0;
    const gone = `${(cards.length / 52).toFixed(1)} decks already played.`;
    this.status = watched ? `${gone} Your count carries on from what you watched.` : `${gone} You didn't see them, so your count starts from 0 here.`;
    this.changed();
    return cards;
  }

  /** Fill an empty seat straight away with a computer player using basic strategy. Settings can change it later. */
  addPlayer(id) {
    const seat = this.settings.seats[id];
    if (!seat || seat.type !== 'empty' || !this.betting || this.running) return;
    const seats = this.settings.seats.map((s, i) => (i === id ? { ...s, type: 'bot', style: 'basic' } : s));
    this.applySettings({ ...this.settings, seats, resetBankrolls: false });
    this.status = `${seat.name} sits down. Change who plays in Settings.`;
    this.changed();
  }

  /* ---------- counting ---------- */

  get count() {
    const { game, settings } = this;
    return count(settings.system, game.seen, game.countDecks, game.shoe.remaining);
  }
  get countName() { return COUNTS[this.settings.system].name; }
  checkCount(said) {
    const real = this.count.running;
    this.check = { said, real, right: said === real };
    this.stats.checks++;
    if (said === real) this.stats.checksRight++;
    this.roundsSinceCheck = 0;
    this.changed();
  }

  /* ---------- settings and progress ---------- */

  set(patch) {
    Object.assign(this.settings, patch);
    if ('countMode' in patch) this.check = null;
    this.changed();
  }
  saveSettings(next) {
    if (this.betting) this.applySettings(next);
    else {
      // Display choices change now. Rules and seats wait for the hand to finish.
      this.pending = next;
      for (const k of ['advice', 'system', 'countMode', 'quizEvery', 'speed', 'tags', 'sound']) this.settings[k] = next[k];
    }
    this.changed();
  }
  applySettings({ resetBankrolls, ...next }) {
    const { game, settings } = this;
    const rulesChanged = JSON.stringify(next.rules) !== JSON.stringify(settings.rules);
    const seatsChanged = JSON.stringify(next.seats) !== JSON.stringify(settings.seats);
    Object.assign(settings, next);
    if (!rulesChanged && !seatsChanged && !resetBankrolls) return;
    const fresh = new Game(settings.rules, this.makeSeats(resetBankrolls ? [] : game.seats));
    if (rulesChanged) {
      this.roundsSinceCheck = 0;
      this.check = null;
      this.status = 'New rules, fresh shoe.';
    } else {
      Object.assign(fresh, { shoe: game.shoe, seen: game.seen, countDecks: game.countDecks });
      this.status = '';
    }
    const id = this.selected && this.selected.id;
    this.game = fresh;
    this.selected = this.people.find((s) => s.id === id) || this.people[0] || null;
    this.feedback = null;
  }
  resetStats() {
    this.stats = newStats();
    this.changed();
  }
  watchVideo(id) {
    if (this.watched.includes(id)) return;
    this.watched = [...this.watched, id];
    this.changed();
  }
  finishLesson(i) {
    if (this.lessons.includes(i)) return;
    this.lessons = [...this.lessons, i];
    this.changed();
  }

  drillAnswer(cell, play, right) {
    this.drill = record(this.drill, cell, play, right);
    this.changed();
  }
  finishCounting(id) {
    if (this.counting.includes(id)) return;
    this.counting = [...this.counting, id];
    this.changed();
  }
  /** Set the table up for counting practice: Hi-Lo, hidden, checked every round. */
  practiceCounting() {
    const setup = { system: 'hilo', countMode: 'quiz', quizEvery: 1, tags: false };
    if (this.pending) Object.assign(this.pending, setup);
    this.set(setup);
  }
  resetDrill() {
    this.drill = {};
    this.changed();
  }

  /** For the count panel: cards of each value not yet seen. */
  get unseen() {
    const each = this.game.rules.decks * 4;
    const left = new Array(11).fill(each);
    left[10] = each * 4;
    for (const c of this.game.seen) left[c.value]--;
    return { left, each };
  }
}

export const store = new Store();
export function useStore() {
  useSyncExternalStore(store.subscribe, () => store.version);
  return store;
}
