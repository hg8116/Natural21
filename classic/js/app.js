/* Draws the table, runs the deal, and coaches the player. The rules live in game.js. */
(function () {
  'use strict';
  const BJ = window.BJ;
  const { esc, handValue } = BJ;
  const $ = (id) => document.getElementById(id);
  const STORE = 'blackjack-table';

  const DEFAULTS = {
    rules: BJ.DEFAULT_RULES,
    seats: [
      { name: 'Priya', type: 'bot', style: 'basic' }, { name: 'Sam', type: 'empty', style: 'basic' },
      { name: 'Marcus', type: 'bot', style: 'hunch' }, { name: 'You', type: 'human', style: 'basic' },
      { name: 'Alex', type: 'empty', style: 'basic' }, { name: 'Lena', type: 'bot', style: 'counter' },
      { name: 'Jo', type: 'empty', style: 'basic' },
    ],
    bankroll: 1000, presets: [], advice: 'before', system: 'hilo', countMode: 'show', quizEvery: 3, speed: 1, tags: false, panel: true, chartOpen: true,
  };
  const NEW_STATS = () => ({ hands: 0, won: 0, pushed: 0, net: 0, decisions: 0, right: 0, checks: 0, checksRight: 0, mistakes: {} });

  /* ---------- saved state ---------- */

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* start fresh */ }
  const settings = { ...DEFAULTS, ...saved.settings };
  settings.rules = { ...BJ.DEFAULT_RULES, ...settings.rules };
  let stats = { ...NEW_STATS(), ...saved.stats };

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ settings, stats, money: game.seats.map((s) => ({ bankroll: s.bankroll + s.hands.reduce((t, h) => t + (game.phase === 'betting' ? 0 : h.bet), 0), bet: s.bet })) }));
    } catch { /* private browsing: play on without saving */ }
  }

  const makeSeats = (money = []) => settings.seats.map((s, i) => ({
    ...s, id: i,
    bankroll: money[i] && money[i].bankroll >= 0 ? money[i].bankroll : settings.bankroll,
    bet: s.type === 'human' ? Math.min(settings.rules.maxBet, Math.max(settings.rules.minBet, (money[i] && money[i].bet) || settings.rules.minBet)) : 0,
  }));

  let game = new BJ.Game(settings.rules, makeSeats(saved.money));
  let selected = game.seats.find((s) => s.type === 'human') || null;
  let pending = null; // settings waiting for the hand to finish
  let feedback = null; // what the coach said about the last play
  let lastCard = null; // for the dealing animation
  let status = '';
  let check = null; // result of the last count check
  let roundsSinceCheck = 0;
  let chartTab = 'hard';
  let running = false;

  /* ---------- words ---------- */

  const money = (n) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const signed = (n, d = 0) => {
    const t = Math.abs(n).toFixed(d);
    return +t === 0 ? t : (n > 0 ? '+' : '−') + t;
  };
  const ACTIONS = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' };
  const KEYS = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender' };
  const payText = (v) => BJ.PAYOUTS.find((p) => p[0] === v)[1];
  const upText = (v) => (v === 1 ? 'an ace' : v === 8 ? 'an 8' : `a ${v}`);
  const suitSymbol = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E' };
  const suitName = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };

  function handName(basic) {
    if (basic.chart === 'pair') return `a pair of ${basic.row === 1 ? 'aces' : basic.row === 6 ? 'sixes' : basic.row === 10 ? 'tens' : basic.row + 's'}`;
    return `${basic.chart} ${basic.row}`;
  }

  /** A short reason, so the play can be remembered as an idea rather than a table entry. */
  function reason(basic, action, up) {
    const weak = up >= 2 && up <= 6;
    const { chart, row } = basic;
    if (action === 'surrender') return 'This hand loses so often that giving up half the bet costs less than playing it.';
    if (action === 'split') {
      if (row === 1) return 'Each ace starts a hand that is one ten away from 21.';
      if (row === 8) return '16 is the worst total in the game. Two hands starting with 8 do better.';
      if (row === 10) return 'Breaking up 20 rarely pays.';
      if (row === 9) return `18 is decent, but two hands starting with 9 do better against ${upText(up)}.`;
      return `The dealer is weak with ${upText(up)}, so two fresh starts beat one poor total.`;
    }
    if (action === 'double') {
      if (chart === 'soft') return `The dealer often busts with ${upText(up)} and one card can't bust you, so get more money out.`;
      return row === 11 || row === 10 ? 'One more card often makes a very strong total, so bet more while you are ahead.' : `You're a small favorite against ${upText(up)}. One card is usually enough.`;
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
    if (row === 12 && weak) return 'Only a ten busts you, and the dealer isn’t quite weak enough to wait for.';
    return `The dealer is likely to make 17 or better with ${upText(up)}, so you have to improve.`;
  }

  /* ---------- drawing ---------- */

  const last = new Map();
  /** Set an element's HTML only when it changed, so focus and animations survive redraws. */
  function put(id, html) {
    if (last.get(id) === html) return false;
    last.set(id, html);
    $(id).innerHTML = html;
    return true;
  }

  function cardHTML(card, i, hidden) {
    const fresh = card === lastCard ? ' fresh' : '';
    if (hidden) return `<span class="card back${fresh}" style="--n:${i}" role="img" aria-label="Face-down card"></span>`;
    const red = card.suit === 'H' || card.suit === 'D' ? ' red' : '';
    const rank = BJ.rankLabel(card.rank);
    const tag = settings.tags ? `<i>${signed(BJ.COUNTS[settings.system].tags[card.value])}</i>` : '';
    return `<span class="card${red}${fresh}" style="--n:${i}" role="img" aria-label="${rank} of ${suitName[card.suit]}"><b${card.rank === 10 ? ' class="ten"' : ''}>${rank}</b><em>${suitSymbol[card.suit]}</em><strong>${suitSymbol[card.suit]}</strong>${tag}</span>`;
  }

  function totalText(cards) {
    const { total, soft } = handValue(cards);
    if (cards.length === 1 && soft) return 'Ace';
    if (soft && total < 21) return `${total - 10} or ${total}`;
    return String(total);
  }

  const RESULTS = { win: 'Win', lose: 'Lose', push: 'Push', bust: 'Bust', blackjack: 'Blackjack', surrender: 'Surrender', returned: 'Returned' };

  function bubble(hand) {
    if (!hand.cards.length) return '';
    const total = totalText(hand.cards);
    if (hand.result) {
      const tone = hand.net > 0 ? 'good' : hand.net < 0 ? 'bad' : 'even';
      return `<span class="bubble ${tone}"><b>${hand.result === 'blackjack' ? '' : `${handValue(hand.cards).total} `}${RESULTS[hand.result]}</b>${hand.net ? ` ${hand.net > 0 ? '+' : ''}${money(hand.net)}` : ''}</span>`;
    }
    if (handValue(hand.cards).total > 21) return `<span class="bubble bad"><b>${total} Bust</b></span>`;
    if (BJ.isNatural(hand)) return '<span class="bubble good"><b>Blackjack</b></span>';
    if (hand.surrendered) return '<span class="bubble even"><b>Surrendered</b></span>';
    return `<span class="bubble">${total}</span>`;
  }

  const chipClass = (n) => (n >= 500 ? 'c500' : n >= 100 ? 'c100' : n >= 25 ? 'c25' : n >= 5 ? 'c5' : 'c1');
  const chip = (n, label = money(n)) => `<span class="chip ${chipClass(n)}"><span>${label}</span></span>`;

  function drawSeats() {
    const active = game.phase === 'players' ? game.activeHand() : null;
    const betting = game.phase === 'betting';
    const html = game.seats.map((s) => {
      const bend = 1 - ((s.id - 3) / 3) ** 2;
      const style = `style="--bend:${bend.toFixed(3)}"`;
      if (s.type === 'empty') return `<div class="seat empty" ${style}><button type="button" class="spot" data-fill="${s.id}" aria-label="Seat ${s.id + 1} is empty. Add a player"><span>Add player</span></button></div>`;
      const asking = game.waiting && game.waiting.seat === s;
      const mine = (active && active.seat === s) || asking;
      const hands = s.hands.map((h) => `<div class="hand${active && active.hand === h ? ' active' : ''}${h.cards.length < 4 ? ' short' : ''}" style="--len:${h.cards.length}">${bubble(h)}<div class="cards">${h.cards.map((c, i) => cardHTML(c, i)).join('')}</div></div>`).join('');
      const stake = s.hands.length && !betting ? s.hands.reduce((t, h) => t + h.bet, 0) : s.type === 'human' ? s.bet : 0;
      const isSel = betting && s === selected;
      const spot = `${stake ? chip(stake) : '<span class="nobet">No bet</span>'}`;
      const label = s.type === 'human' && betting ? `<button type="button" class="spot${isSel ? ' selected' : ''}" data-select="${s.id}" aria-pressed="${isSel}" aria-label="${esc(s.name)}, bet ${money(s.bet)}">${spot}</button>` : `<div class="spot">${s.type === 'bot' && betting ? '' : spot}</div>`;
      return `<div class="seat n${s.hands.length}${mine ? ' turn' : ''}${s.type === 'human' ? ' person' : ''}" ${style}>
        <div class="hands">${hands}</div>${label}
        <div class="plate"><b>${esc(s.name)}</b><span>${money(s.bankroll)}</span>${s.insurance ? `<span>Insured ${money(s.insurance)}</span>` : s.type === 'bot' ? `<small>${BJ.STYLES[s.style]}</small>` : ''}</div></div>`;
    });
    put('seats', html.reverse().join(''));
  }

  function drawDealer() {
    const d = game.dealer;
    if (!d.cards.length) return put('dealer', '<p class="idle">Dealer</p>');
    const shown = d.holeHidden ? d.cards.slice(0, 1) : d.cards;
    const { total } = handValue(shown);
    const over = game.phase === 'betting';
    const text = total > 21 ? `${total} Bust` : shown.length === 2 && total === 21 ? 'Blackjack' : over ? total : totalText(shown);
    put('dealer', `<div class="hand" style="--len:${d.cards.length}"><div class="cards">${d.cards.map((c, i) => cardHTML(c, i, d.holeHidden && i === 1)).join('')}</div><span class="bubble">Dealer ${text}</span></div>`);
  }

  function drawShoe() {
    const { shoe } = game;
    const { decks } = game.rules;
    const left = (shoe.remaining / shoe.size) * 100;
    const cut = ((shoe.size - shoe.cutAt) / shoe.size) * 100;
    const ticks = Array.from({ length: decks - 1 }, (_, i) => `<i style="left:${((i + 1) / decks) * 100}%"></i>`).join('');
    const dl = shoe.remaining / 52;
    put('shoe', `<div class="box" role="img" aria-label="Shoe: ${shoe.remaining} of ${shoe.size} cards left"><span class="stack" style="width:${left}%"></span>${ticks}<u style="left:${cut}%"></u></div>
      <p><b>${dl.toFixed(1)} of ${decks} ${decks === 1 ? 'deck' : 'decks'} left</b><span>${shoe.remaining} of ${shoe.size} cards</span><span>${shoe.cutCardOut ? 'Shuffle after this round' : `${shoe.untilCut} until the cut card`}</span></p>`);
    const onTable = game.phase === 'betting' ? 0 : [...game.dealer.cards, ...game.seats.flatMap((s) => s.hands.flatMap((h) => h.cards))].length;
    const used = Math.max(0, shoe.size - shoe.remaining - onTable);
    put('tray', `<div class="box" role="img" aria-label="Discard tray: ${used} cards used"><span class="stack" style="height:${(used / shoe.size) * 100}%"></span></div><p><b>Discards</b><span>${(used / 52).toFixed(1)} decks</span></p>`);
  }

  function drawPrint() {
    const r = game.rules;
    put('print1', `Blackjack pays ${payText(r.blackjackPays)}`);
    put('print2', `${r.hitSoft17 ? 'Dealer must hit soft 17' : 'Dealer must stand on all 17s'}${r.insurance ? ', insurance pays 2 to 1' : ''}`);
    put('ruleline', `${r.decks} ${r.decks === 1 ? 'deck' : 'decks'}, ${money(r.minBet)} to ${money(r.maxBet)}, house edge ${(game.strategy.edge * 100).toFixed(2)}%`);
  }

  function drawControls() {
    const w = game.waiting;
    let html;
    if (w && w.kind === 'play') {
      const { legal, basic } = game.advice(w.seat, w.hand);
      const many = game.seats.filter((s) => s.type === 'human').length > 1;
      const up = game.upCard.value;
      html = `<p class="ask">${many ? `${esc(w.seat.name)}: ` : ''}${totalText(w.hand.cards)} against ${upText(up)}</p><div class="actions">` +
        Object.entries(ACTIONS).map(([a, label]) => {
          const key = Object.keys(KEYS).find((k) => KEYS[k] === a);
          const best = settings.advice === 'before' && basic.action === a ? ' best' : '';
          return `<button type="button" class="act${best}" data-act="${a}"${legal.includes(a) ? '' : ' disabled'}>${label}<kbd>${key.toUpperCase()}</kbd></button>`;
        }).join('') + '</div>';
    } else if (w) {
      html = `<p class="ask">${esc(w.seat.name)}: the dealer shows an ace. Insure for ${money(w.seat.bet / 2)}?</p><div class="actions">
        <button type="button" class="act" data-insure="1">Take insurance<kbd>Y</kbd></button>
        <button type="button" class="act${settings.advice === 'before' ? ' best' : ''}" data-insure="">No insurance<kbd>N</kbd></button></div>`;
    } else if (game.phase === 'betting') {
      const people = game.seats.filter((s) => s.type === 'human');
      const s = selected;
      const { minBet, maxBet } = game.rules;
      const short = people.filter((p) => p.bankroll < minBet);
      const bad = people.find((p) => p.bet && (p.bet < minBet || p.bet > p.bankroll));
      const chips = [1, 5, 25, 100, 500].filter((c) => c <= maxBet);
      html = short.length
        ? `<p class="ask">${esc(short[0].name)} can't cover the ${money(minBet)} minimum.</p><div class="actions"><button type="button" class="act deal" data-rebuy="${short[0].id}">Buy in for ${money(settings.bankroll)}</button></div>`
        : `<p class="ask">${status ? `${esc(status)} ` : ''}${s ? (bad ? (bad.bet < minBet ? `${esc(bad.name)}: the minimum bet is ${money(minBet)}.` : `${esc(bad.name)} doesn't have ${money(bad.bet)}.`) : people.length > 1 ? `Betting for ${esc(s.name)}.` : '') : 'Everyone here is a computer player. Deal to watch.'}</p>
        <div class="actions">${s ? `<div class="chips" role="group" aria-label="Add to bet">${chips.map((c) => `<button type="button" data-chip="${c}" aria-label="Add ${money(c)}"${s.bet + c > Math.min(maxBet, s.bankroll) ? ' disabled' : ''}>${chip(c, c)}</button>`).join('')}</div>
        <button type="button" class="act" data-clear="1"${s.bet ? '' : ' disabled'}>Clear bet</button>` : ''}
        <button type="button" class="act" data-shuffle="1">Shuffle</button>
        <button type="button" class="act deal" data-deal="1"${bad ? ' disabled' : ''}>${game.shoe.cutCardOut ? 'Shuffle and deal' : 'Deal'}<kbd>Space</kbd></button></div>`;
    } else html = `<p class="ask">${esc(status)}</p><div class="actions"></div>`;

    const had = $('controls').contains(document.activeElement);
    if (put('controls', html) && had) {
      const next = $('controls').querySelector('.best:not(:disabled), .deal:not(:disabled), .act:not(:disabled)');
      if (next) next.focus({ preventScroll: true });
    }
  }

  const perHundred = (ev) => `${ev < 0 ? '−' : '+'}$${Math.abs(ev * 100).toFixed(1)}`;

  function evTable(basic, chosen) {
    const rows = Object.entries(basic.ev).sort((a, b) => b[1] - a[1]);
    return `<p class="ev-title">Average result per $100 bet</p><dl class="ev">${rows.map(([a, v]) => `<div${a === basic.action ? ' class="lead"' : ''}><dt>${a === chosen ? `You: ${ACTIONS[a].toLowerCase()}` : ACTIONS[a]}</dt><dd>${perHundred(v)}</dd></div>`).join('')}</dl>`;
  }

  const useCount = () => settings.system === 'hilo' && settings.countMode === 'show';

  function countNote(c) {
    return `<p class="note">The count says <b>${ACTIONS[c.action].toLowerCase()}</b> instead, because the true count is ${c.above ? `${signed(c.index)} or higher` : `below ${signed(c.index)}`}.</p>`;
  }

  function drawCoach() {
    const w = game.waiting;
    const modes = [['before', 'First'], ['after', 'On mistakes'], ['off', 'Off']];
    const head = `<header><h2>Advice</h2><div class="seg" role="group" aria-label="When to show advice">${modes.map(([k, l]) => `<button type="button" data-advice="${k}" aria-pressed="${settings.advice === k}">${l}</button>`).join('')}</div></header>`;
    let body;
    if (settings.advice === 'off') body = '<p class="soft">Advice is off. Your plays are still scored below.</p>';
    else if (feedback && !(w && settings.advice === 'before')) body = feedback;
    else if (w && settings.advice === 'before') {
      if (w.kind === 'insurance') {
        const tc = game.hiLo();
        const yes = useCount() && tc >= BJ.INSURANCE_INDEX;
        body = `<p class="call">No insurance</p><p>It's a side bet that the hole card is a ten. It pays 2 to 1, but the odds against it are worse than that${BJ.isNatural(w.seat.hands[0]) ? ', even when you have blackjack' : ''}.</p>${yes ? `<p class="note">The count says <b>take it</b>: at a true count of ${signed(BJ.INSURANCE_INDEX)} or higher, enough tens are left to make it pay.</p>` : ''}`;
      } else {
        const { basic, count } = game.advice(w.seat, w.hand);
        body = `<p class="call">${ACTIONS[basic.action]}</p><p><b>${handName(basic).replace(/^./, (c) => c.toUpperCase())} against ${upText(game.upCard.value)}.</b> ${reason(basic, basic.action, game.upCard.value)}</p>${count && useCount() ? countNote(count) : ''}${evTable(basic)}`;
      }
    } else if (w) body = '<p class="soft">Your move. You’ll hear about it if there was a better play.</p>';
    else body = `<p class="soft">${settings.advice === 'before' ? 'The best play shows here when it’s your turn.' : 'Play on. Mistakes are explained here.'}</p>`;
    put('coach', head + body);
  }

  function betHint(c) {
    const unit = money(game.rules.minBet);
    if (settings.system === 'ko') {
      const key = { 1: 2, 2: 1, 3: 0, 4: -1, 5: -3, 6: -4, 7: -5, 8: -6 }[game.rules.decks];
      return c.running >= 4 ? `At +4 or higher the shoe clearly favors you. Bet big.` : c.running >= key ? `Around ${signed(key)} the shoe starts to favor you. Raise your bet.` : `Bet the minimum, ${unit}, until the count reaches about ${signed(key)}.`;
    }
    const tc = settings.system === 'omega2' ? c.trueCount / 2 : c.trueCount;
    const edge = -game.strategy.edge * 100 + tc * 0.5;
    const n = BJ.betUnits(tc);
    return `You're about ${Math.abs(edge).toFixed(1)}% ${edge >= 0 ? 'ahead' : 'behind'} on the next hand. ${n === 1 ? `Bet the minimum, ${unit}.` : `A counter would bet about ${money(Math.min(game.rules.maxBet, n * game.rules.minBet))}.`}`;
  }

  function drawCount() {
    const sys = BJ.COUNTS[settings.system];
    const c = BJ.count(settings.system, game.seen, game.rules.decks, game.shoe.remaining);
    const quiz = settings.countMode === 'quiz';
    const groups = [[1, []], [2, []], [0, []], [-1, []], [-2, []]].map(([t, l]) => [t, [2, 3, 4, 5, 6, 7, 8, 9, 10, 1].filter((v) => sys.tags[v] === t).map((v) => (v === 10 ? '10 to K' : BJ.valueLabel(v)))]).filter((g) => g[1].length);
    const legend = `<ul class="tags" aria-label="Card values in ${sys.name}">${groups.sort((a, b) => b[0] - a[0]).map(([t, l]) => `<li><b>${signed(t)}</b> ${l.length > 3 && !l.includes('10 to K') ? `${l[0]} to ${l[l.length - 1]}` : l.join(', ')}</li>`).join('')}</ul>`;
    const head = `<header><h2>${sys.name} count</h2><div class="seg" role="group" aria-label="Running count">${[['show', 'Show'], ['quiz', 'Test me']].map(([k, l]) => `<button type="button" data-count="${k}" aria-pressed="${settings.countMode === k}">${l}</button>`).join('')}</div></header>`;
    let body;
    if (quiz) {
      const due = settings.quizEvery && roundsSinceCheck >= settings.quizEvery && game.phase === 'betting';
      body = check ? `<p class="call ${check.ok ? 'ok' : 'miss'}">${check.ok ? 'Right' : 'Not quite'}, it's ${signed(check.real)}</p><p>${check.ok ? 'Keep going from there.' : `You said ${signed(check.said)}. Carry on from ${signed(check.real)}.`}</p>`
        : `${due ? '<p class="note"><b>Time to check your count.</b></p>' : ''}<form id="count-check"><label for="guess">What's the running count?</label><input id="guess" type="number" step="1" required autocomplete="off"><button type="submit">Check</button></form>${c.start ? `<p class="soft">This system starts at ${signed(c.start)} with ${game.rules.decks} decks.</p>` : ''}`;
    } else {
      body = `<div class="sum"><div><b>${signed(c.running)}</b><span>Running count</span></div>${c.balanced ? `<span class="op">÷</span><div><b>${c.decksLeft.toFixed(1)}</b><span>Decks left</span></div><span class="op">=</span><div class="res"><b>${signed(c.trueCount, 1)}</b><span>True count</span></div>` : `<p class="soft">Started at ${signed(c.start)}. No division needed with this system.</p>`}</div>
      <p>${betHint(c)}</p>`;
      const total = game.rules.decks * 4;
      const seen = new Array(11).fill(0);
      for (const card of game.seen) seen[card.value]++;
      body += `<details id="left"${leftOpen ? ' open' : ''}><summary>Cards not seen yet</summary><div class="left">${[2, 3, 4, 5, 6, 7, 8, 9, 10, 1].map((v) => {
        const all = v === 10 ? total * 4 : total;
        const n = all - seen[v];
        return `<div><b>${n}</b><span class="bar"><i style="height:${(n / all) * 100}%"></i></span><span>${BJ.valueLabel(v)}</span></div>`;
      }).join('')}</div></details>`;
    }
    put('count', head + body + legend);
  }
  let leftOpen = false;

  const CHART_ROWS = {
    hard: [17, 16, 15, 14, 13, 12, 11, 10, 9, 8],
    soft: [20, 19, 18, 17, 16, 15, 14, 13],
    pair: [1, 10, 9, 8, 7, 6, 5, 4, 3, 2],
  };
  const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];

  function drawChart() {
    const w = game.waiting;
    let live = null;
    if (w && w.kind === 'play' && settings.advice === 'before') {
      const { basic } = game.advice(w.seat, w.hand);
      live = { chart: basic.chart, row: basic.chart === 'hard' ? Math.min(17, Math.max(8, basic.row)) : basic.row, up: game.upCard.value };
      const now = w.hand.cards.map((c) => c.id).join();
      if (drawChart.for !== now) {
        drawChart.for = now;
        chartTab = live.chart;
      }
    }
    const label = (r) => (chartTab === 'pair' ? `${BJ.valueLabel(r)},${BJ.valueLabel(r)}` : chartTab === 'soft' ? `A,${r - 11}` : r === 17 ? '17+' : r === 8 ? '5–8' : r);
    const rows = CHART_ROWS[chartTab].map((r) => {
      const on = live && live.chart === chartTab && live.row === r;
      return `<tr${on ? ' class="on"' : ''}><th scope="row">${label(r)}</th>${UPS.map((u) => {
        const { code } = game.strategy[chartTab][r][u];
        return `<td class="${code[0]}${on && live.up === u ? ' hit' : ''}">${code}</td>`;
      }).join('')}</tr>`;
    }).join('');
    put('chart', `<details id="chart-box"${settings.chartOpen ? ' open' : ''}><summary><h2>Strategy card</h2></summary>
      <div class="seg" role="group" aria-label="Hand type">${[['hard', 'Hard'], ['soft', 'Soft'], ['pair', 'Pairs']].map(([k, l]) => `<button type="button" data-tab="${k}" aria-pressed="${chartTab === k}">${l}</button>`).join('')}</div>
      <table class="chart"><thead><tr><td></td>${UPS.map((u) => `<th scope="col">${BJ.valueLabel(u)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
      <p class="key"><span class="H">H</span> hit <span class="S">S</span> stand <span class="D">D</span> double <span class="P">P</span> split <span class="R">R</span> surrender</p>
      <p class="soft">Worked out for this table's rules. A small second letter is what to do when the first isn't allowed.</p></details>`
      .replace(/>(D|R)(s|p)</g, '>$1<small>$2</small><'));
  }

  function drawSession() {
    const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'None yet');
    const worst = Object.entries(stats.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 4);
    put('session', `<header><h2>Your session</h2><button type="button" class="link" data-reset="1">Reset</button></header>
      <dl><div><dt>Hands</dt><dd>${stats.hands}</dd></div><div><dt>Won</dt><dd>${pct(stats.won, stats.hands)}</dd></div><div><dt>Net</dt><dd>${stats.net > 0 ? '+' : ''}${money(stats.net)}</dd></div>
      <div><dt>Right plays</dt><dd>${pct(stats.right, stats.decisions)}</dd></div>${stats.checks ? `<div><dt>Count checks</dt><dd>${stats.checksRight} of ${stats.checks}</dd></div>` : ''}</dl>
      ${worst.length ? `<h3>Hands to practice</h3><ul class="worst">${worst.map(([k, n]) => `<li>${esc(k)}${n > 1 ? `, missed ${n} times` : ''}</li>`).join('')}</ul>` : ''}`);
  }

  function draw() {
    drawPrint();
    drawDealer();
    drawShoe();
    drawSeats();
    drawControls();
    drawCoach();
    drawCount();
    drawChart();
    drawSession();
    document.body.classList.toggle('no-panel', !settings.panel);
    $('toggle-panel').textContent = settings.panel ? 'Hide coach' : 'Show coach';
    $('toggle-panel').setAttribute('aria-expanded', settings.panel);
  }

  const say = (text) => { status = text; $('live').textContent = text; };

  /* ---------- running the game ---------- */

  const DELAY = { shuffle: 900, card: 300, play: 480, insurance: 400, peek: 900, reveal: 600 };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function describe(e) {
    const name = e.seat && e.seat.name;
    const verb = (v) => `${name} ${/^you$/i.test(name) ? v : `${v}s`}`;
    switch (e.type) {
      case 'shuffle': return 'Shuffling a fresh shoe.';
      case 'peek': return e.blackjack ? 'The dealer has blackjack.' : 'Dealer checks the hole card. No blackjack.';
      case 'reveal': return `Dealer turns over ${BJ.rankLabel(e.card.rank)}, for ${handValue(game.dealer.cards).total}.`;
      case 'insurance': return `${verb('take')} insurance.`;
      case 'play': return `${verb(e.action)}.`;
      case 'card': return game.phase === 'dealing' || game.phase === 'insurance' ? 'Dealing.' : e.seat ? `${verb('get')} ${BJ.rankLabel(e.card.rank)}.` : `Dealer draws ${BJ.rankLabel(e.card.rank)}, for ${handValue(game.dealer.cards).total}.`;
      default: return '';
    }
  }

  async function run() {
    if (running) return;
    running = true;
    const table = game;
    while (game === table && game.phase !== 'betting') {
      const e = game.step();
      if (!e) break;
      if (e.type === 'settle') finishRound(e);
      else {
        lastCard = e.card || lastCard;
        if (e.card) check = null;
        say(describe(e));
      }
      if (settings.speed > 0 || e.type === 'settle') draw();
      const ms = (DELAY[e.type] || 0) * settings.speed;
      if (ms) await wait(ms);
      lastCard = null;
    }
    running = false;
    draw();
  }

  function finishRound(e) {
    let net = 0;
    let people = 0;
    for (const s of game.seats) {
      if (s.type !== 'human' || !s.hands.length) continue;
      people++;
      net += s.net;
      for (const h of s.hands) {
        stats.hands++;
        if (h.net > 0) stats.won++;
        if (h.net === 0) stats.pushed++;
      }
    }
    stats.net += net;
    roundsSinceCheck++;
    const dealer = e.dealerBJ ? 'Dealer has blackjack.' : e.dealerTotal > 21 ? 'Dealer busts.' : game.dealer.cards.length > 1 ? `Dealer has ${e.dealerTotal}.` : '';
    say(`${dealer}${people ? ` ${net > 0 ? `You win ${money(net)}.` : net < 0 ? `You lose ${money(-net)}.` : 'You break even.'}` : ''}`.trim());
    for (const s of game.seats) if (s.type === 'human' && s.bet > s.bankroll && s.bankroll >= game.rules.minBet) s.bet = Math.floor(s.bankroll);
    if (pending) {
      const next = pending;
      pending = null;
      applySettings(next);
    }
    save();
  }

  function deal() {
    if (game.phase !== 'betting' || running) return;
    if ($('controls').querySelector('[data-deal]:disabled')) return;
    feedback = null;
    check = null;
    if (!game.startRound()) {
      say('Place a bet to deal.');
      draw();
      return;
    }
    say('Dealing.');
    run();
  }

  function act(action) {
    const w = game.waiting;
    if (!w || w.kind !== 'play' || running) return;
    const { legal, basic, count } = game.advice(w.seat, w.hand);
    if (!legal.includes(action)) return;
    const up = game.upCard.value;
    const byCount = count && settings.system === 'hilo' && action === count.action;
    const ok = action === basic.action || byCount;
    stats.decisions++;
    if (ok) {
      stats.right++;
      feedback = settings.advice === 'after' ? `<p class="call ok">Good play</p><p>${ACTIONS[action]} is right with ${handName(basic)} against ${upText(up)}${byCount ? ', because of the count' : ''}.</p>` : null;
    } else {
      const key = `${handName(basic).replace(/^./, (c) => c.toUpperCase())} against ${upText(up)}: ${ACTIONS[basic.action].toLowerCase()}`;
      stats.mistakes[key] = (stats.mistakes[key] || 0) + 1;
      feedback = `<p class="call miss">${ACTIONS[basic.action]} was better</p><p><b>${handName(basic).replace(/^./, (c) => c.toUpperCase())} against ${upText(up)}.</b> ${reason(basic, basic.action, up)}</p>${evTable(basic, action)}`;
    }
    const e = game.act(action);
    lastCard = e.card || null;
    if (e.card) check = null;
    say(describe(e));
    draw();
    lastCard = null;
    running = true;
    wait(DELAY.play * settings.speed * 0.8).then(() => { running = false; run(); });
  }

  function insure(yes) {
    if (!game.waiting || game.waiting.kind !== 'insurance' || running) return;
    const good = settings.system === 'hilo' && game.hiLo() >= BJ.INSURANCE_INDEX;
    stats.decisions++;
    if (!yes || good) {
      stats.right++;
      feedback = null;
    } else {
      stats.mistakes['Insurance: decline it'] = (stats.mistakes['Insurance: decline it'] || 0) + 1;
      feedback = '<p class="call miss">Skip the insurance</p><p>It pays 2 to 1, but fewer than a third of the unseen cards are tens unless the true count is +3 or higher.</p>';
    }
    game.insure(yes);
    run();
  }

  function applySettings(next) {
    const before = JSON.stringify([settings.rules]);
    const seatsBefore = JSON.stringify(settings.seats);
    const { resetBankrolls, ...rest } = next;
    Object.assign(settings, rest);
    const rulesChanged = JSON.stringify([settings.rules]) !== before;
    const seatsChanged = JSON.stringify(settings.seats) !== seatsBefore;
    if (seatsChanged || rulesChanged || resetBankrolls) {
      const keep = resetBankrolls ? [] : game.seats.map((s) => ({ bankroll: s.bankroll, bet: s.bet }));
      const { shoe, seen, strategy } = game;
      const selectedId = selected && selected.id;
      game = new BJ.Game(settings.rules, makeSeats(keep));
      if (!rulesChanged) Object.assign(game, { shoe, seen, strategy });
      else {
        roundsSinceCheck = 0;
        check = null;
      }
      const people = game.seats.filter((s) => s.type === 'human');
      selected = people.find((s) => s.id === selectedId) || people[0] || null;
      feedback = null;
      say(rulesChanged ? 'New rules, fresh shoe.' : '');
    }
    save();
  }

  function openSettings(seat) {
    BJ.openSettings({ ...settings, ...pending }, game.phase !== 'betting', (next, presetsOnly) => {
      if (presetsOnly) {
        settings.presets = next.presets;
        save();
        return;
      }
      if (game.phase === 'betting') applySettings(next);
      else {
        // Display choices can change now. Rules and seats wait for the hand to finish.
        pending = next;
        for (const k of ['advice', 'system', 'countMode', 'quizEvery', 'speed', 'tags']) settings[k] = next[k];
      }
      draw();
    });
    if (seat !== undefined) document.querySelector(`[data-seat="${seat}"]`).focus();
  }

  /* ---------- input ---------- */

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.act) return act(d.act);
    if (d.insure !== undefined) return insure(!!d.insure);
    if (d.deal) return deal();
    if (b.id === 'open-settings') return openSettings();
    if (d.fill && game.phase === 'betting') return openSettings(d.fill);
    if (d.chip) selected.bet += +d.chip;
    else if (d.clear) selected.bet = 0;
    else if (d.select) selected = game.seats[+d.select];
    else if (d.rebuy) game.seats[+d.rebuy].bankroll += settings.bankroll;
    else if (d.shuffle && game.phase === 'betting') {
      game.shuffle();
      check = null;
      roundsSinceCheck = 0;
      say('Fresh shoe. The count starts over.');
    } else if (d.advice) settings.advice = d.advice;
    else if (d.count) { settings.countMode = d.count; check = null; }
    else if (d.tab) chartTab = d.tab;
    else if (d.reset) stats = NEW_STATS();
    else if (b.id === 'toggle-panel') settings.panel = !settings.panel;
    else return;
    if (d.chip || d.clear || d.select) status = '';
    save();
    const again = ['chip', 'advice', 'count', 'tab', 'select'].find((k) => d[k]);
    draw();
    if (again && !document.contains(b)) {
      const twin = document.querySelector(`[data-${again}="${d[again]}"]:not(:disabled)`);
      if (twin) twin.focus({ preventScroll: true });
    }
  });

  document.addEventListener('submit', (ev) => {
    if (ev.target.id !== 'count-check') return;
    ev.preventDefault();
    const said = Math.round(+$('guess').value);
    const real = BJ.count(settings.system, game.seen, game.rules.decks, game.shoe.remaining).running;
    check = { said, real, ok: said === real };
    stats.checks++;
    if (check.ok) stats.checksRight++;
    roundsSinceCheck = 0;
    save();
    draw();
    $('live').textContent = check.ok ? `Right, the count is ${real}` : `Not quite, the count is ${real}`;
  });

  document.addEventListener('toggle', (ev) => {
    if (ev.target.id === 'left') leftOpen = ev.target.open;
    if (ev.target.id === 'chart-box' && settings.chartOpen !== ev.target.open) { settings.chartOpen = ev.target.open; save(); }
  }, true);

  document.addEventListener('keydown', (ev) => {
    if ($('settings').open || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
    if (ev.target.matches('input, select, textarea')) return;
    const key = ev.key.toLowerCase();
    const w = game.waiting;
    if (w && w.kind === 'play' && KEYS[key]) act(KEYS[key]);
    else if (w && w.kind === 'insurance' && (key === 'y' || key === 'n')) insure(key === 'y');
    else if (key === ' ' && game.phase === 'betting' && !(ev.target.matches('button, summary') && !ev.target.dataset.deal)) {
      ev.preventDefault();
      deal();
    }
  });

  draw();
  // For tests and tinkering in the console.
  window.table = { get game() { return game; }, draw, settings };
})();
