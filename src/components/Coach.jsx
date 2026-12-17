import { useState } from 'react';
import { COUNTS, INSURANCE_INDEX, betUnits } from '../engine/counting.js';
import { isNatural } from '../engine/game.js';
import { UPS, valueLabel } from '../engine/shoe.js';
import { ACTIONS, capital, handName, money, reason, signed, upText } from '../engine/words.js';
import { useStore } from '../state/store.js';
import Chart from './Chart.jsx';
import Seg from './Seg.jsx';

const perHundred = (ev) => `${ev < 0 ? '−' : '+'}$${Math.abs(ev * 100).toFixed(1)}`;

function Results({ basic, chosen }) {
  const rows = Object.entries(basic.ev).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <p className="ev-title">Average result per $100 bet</p>
      <dl className="ev">
        {rows.map(([a, v]) => (
          <div key={a} className={a === basic.action ? 'lead' : undefined}>
            <dt>{a === chosen ? `You: ${ACTIONS[a].toLowerCase()}` : ACTIONS[a]}</dt>
            <dd>{perHundred(v)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

const Situation = ({ basic, up }) => (
  <p><b>{capital(handName(basic))} against {upText(up)}.</b> {reason(basic, basic.action, up)}</p>
);

function Feedback({ feedback: f }) {
  if (f.kind === 'insurance') {
    return (
      <>
        <p className="call miss">Skip the insurance</p>
        <p>It pays 2 to 1, but usually fewer than a third of the unseen cards are tens. It only pays when the true count is about +3 or higher.</p>
      </>
    );
  }
  if (f.right) {
    return (
      <>
        <p className="call ok">Good play</p>
        <p>{ACTIONS[f.action]} is right with {handName(f.basic)} against {upText(f.up)}{f.counted && f.action !== f.basic.action ? ', because of the count' : ''}.</p>
      </>
    );
  }
  return (
    <>
      <p className="call miss">{ACTIONS[f.basic.action]} was better</p>
      <Situation basic={f.basic} up={f.up} />
      <Results basic={f.basic} chosen={f.action} />
    </>
  );
}

function Advice() {
  const store = useStore();
  const { game, settings, feedback } = store;
  const w = game.waiting;
  const first = settings.advice === 'before';
  const useCount = settings.system === 'hilo' && settings.countMode === 'show';

  let body;
  if (settings.advice === 'off') body = <p className="soft">Advice is off. Your plays are still scored under your session.</p>;
  else if (feedback && !(w && first)) body = <Feedback feedback={feedback} />;
  else if (w && first && w.kind === 'insurance') {
    body = (
      <>
        <p className="call">No insurance</p>
        <p>It’s a side bet that the hole card is a ten. It pays 2 to 1, but the odds against it are usually worse than that{isNatural(w.seat.hands[0]) && ', even when you have blackjack'}.</p>
        {useCount && game.hiLo() >= INSURANCE_INDEX && <p className="note">The count says <b>take it</b>: at a true count of {signed(INSURANCE_INDEX)} or higher, enough tens are left to make it pay.</p>}
      </>
    );
  } else if (w && first) {
    const { basic, count } = game.advice(w.seat, w.hand);
    body = (
      <>
        <p className="call">{ACTIONS[basic.action]}</p>
        <Situation basic={basic} up={game.upCard.value} />
        {count && useCount && <p className="note">The count says <b>{ACTIONS[count.action].toLowerCase()}</b> instead, because the true count is {count.above ? `${signed(count.index)} or higher` : `below ${signed(count.index)}`}.</p>}
        <Results basic={basic} />
      </>
    );
  } else if (w) body = <p className="soft">Your move. You’ll hear about it if there was a better play.</p>;
  else body = <p className="soft">{first ? 'The best play shows here when it’s your turn.' : 'Play on. Mistakes are explained here.'}</p>;

  return (
    <section className="advice">
      <header>
        <h2>Advice</h2>
        <Seg label="When to show advice" options={[['before', 'First'], ['after', 'On mistakes'], ['off', 'Off']]} value={settings.advice} onChange={(advice) => store.set({ advice })} />
      </header>
      {body}
    </section>
  );
}

const KO_KEY = { 1: 2, 2: 1, 3: 0, 4: -1, 5: -3, 6: -4, 7: -5, 8: -6 };
function betHint({ settings, game }, c) {
  const { minBet, maxBet, decks } = game.rules;
  if (settings.system === 'ko') {
    if (c.running >= 4) return 'At +4 or higher the shoe clearly favors you. This is when counters bet big.';
    return c.running >= KO_KEY[decks] ? `Around ${signed(KO_KEY[decks])} the shoe starts to favor you. Counters raise their bets here.` : `Bet the minimum, ${money(minBet)}, until the count reaches about ${signed(KO_KEY[decks])}.`;
  }
  const tc = settings.system === 'omega2' ? c.trueCount / 2 : c.trueCount;
  const edge = -game.strategy.edge * 100 + tc * 0.5;
  const n = betUnits(tc);
  return `You're about ${Math.abs(edge).toFixed(1)}% ${edge >= 0 ? 'ahead' : 'behind'} on the next hand. ${n === 1 ? `Bet the minimum, ${money(minBet)}.` : `A counter would bet about ${money(Math.min(maxBet, n * minBet))}.`}`;
}

function TagList({ tags }) {
  const groups = [2, 1, 0, -1, -2].map((t) => [t, UPS.filter((v) => tags[v] === t)]).filter((g) => g[1].length);
  const text = (vs) => {
    const names = vs.map((v) => (v === 10 ? '10 to K' : valueLabel(v)));
    return vs.length > 3 && !vs.includes(10) && vs.every((v, i) => !i || v === vs[i - 1] + 1) ? `${names[0]} to ${names.at(-1)}` : names.join(', ');
  };
  return <ul className="tags" aria-label="What each card counts">{groups.map(([t, vs]) => <li key={t}><b>{signed(t)}</b> {text(vs)}</li>)}</ul>;
}

function CountCheck() {
  const store = useStore();
  const { check, count: c, settings, game } = store;
  const [guess, setGuess] = useState('');
  if (check) {
    return (
      <>
        <p className={`call ${check.right ? 'ok' : 'miss'}`}>{check.right ? 'Right' : 'Not quite'}, it’s {signed(check.real)}</p>
        <p>{check.right ? 'Keep going from there.' : `You said ${signed(check.said)}. Carry on from ${signed(check.real)}.`}</p>
      </>
    );
  }
  const due = settings.quizEvery > 0 && store.roundsSinceCheck >= settings.quizEvery && store.betting;
  return (
    <>
      {due && <p className="note"><b>Time to check your count.</b></p>}
      <form className="check-count" onSubmit={(e) => {
        e.preventDefault();
        if (guess.trim() !== '' && Number.isFinite(+guess)) store.checkCount(Math.round(+guess));
        setGuess('');
      }}>
        <label htmlFor="guess">What’s the running count?</label>
        {/* Not inputmode numeric: phone number pads often have no minus key. */}
        <button type="button" aria-label="One lower" onClick={() => setGuess(String((+guess || 0) - 1))}>−</button>
        <input id="guess" type="text" pattern="[+\-]?[0-9]+" title="A whole number, such as -3 or 4" required autoComplete="off" value={guess} onChange={(e) => setGuess(e.target.value.replace('−', '-'))} />
        <button type="button" aria-label="One higher" onClick={() => setGuess(String((+guess || 0) + 1))}>+</button>
        <button type="submit">Check</button>
      </form>
      {c.start !== 0 && <p className="soft">This system starts at {signed(c.start)} with {game.rules.decks} decks.</p>}
    </>
  );
}

function Count() {
  const store = useStore();
  const { settings } = store;
  const c = store.count;
  const quiz = settings.countMode === 'quiz';
  const { left, each } = store.unseen;
  return (
    <section>
      <header>
        <h2>{store.countName} count</h2>
        <Seg label="Running count" options={[['show', 'Show'], ['quiz', 'Test me']]} value={settings.countMode} onChange={(countMode) => store.set({ countMode })} />
      </header>
      {quiz ? <CountCheck /> : (
        <>
          <div className="sum">
            <div><b>{signed(c.running)}</b><span>Running count</span></div>
            {c.balanced ? (
              <>
                <span className="op">÷</span><div><b>{c.decksLeft.toFixed(1)}</b><span>Decks left</span></div>
                <span className="op">=</span><div className="res"><b>{signed(c.trueCount, 1)}</b><span>True count</span></div>
              </>
            ) : <p className="soft">Started at {signed(c.start)}. This system needs no division.</p>}
          </div>
          <p>{betHint(store, c)}</p>
          <details className="unseen">
            <summary>Cards not seen yet</summary>
            <div className="left">
              {UPS.map((v) => (
                <div key={v}>
                  <b>{left[v]}</b>
                  <span className="bar"><i style={{ height: `${(left[v] / (v === 10 ? each * 4 : each)) * 100}%` }} /></span>
                  <span>{valueLabel(v)}</span>
                </div>
              ))}
            </div>
          </details>
        </>
      )}
      <TagList tags={COUNTS[settings.system].tags} />
    </section>
  );
}

function StrategyCard() {
  const { game, settings } = useStore();
  const w = game.waiting;
  const basic = w && w.kind === 'play' && settings.advice === 'before' ? game.advice(w.seat, w.hand).basic : null;
  const handKey = basic ? w.hand.cards.map((c) => c.id).join() : '';
  // Follow the hand being played until the player picks another tab.
  const [picked, setPicked] = useState({ tab: 'hard', hand: '' });
  const tab = basic && picked.hand !== handKey ? basic.chart : picked.tab;
  const liveRow = basic && basic.chart === tab ? (tab === 'hard' ? Math.min(17, Math.max(8, basic.row)) : basic.row) : null;
  return (
    <section>
      <details open>
        <summary><h2>Strategy card</h2></summary>
        <Seg label="Hand type" options={[['hard', 'Hard'], ['soft', 'Soft'], ['pair', 'Pairs']]} value={tab} onChange={(t) => setPicked({ tab: t, hand: handKey })} />
        <Chart strategy={game.strategy} chart={tab} live={liveRow && { row: liveRow, up: game.upCard.value }} />
        <p className="soft">Your hand is on the left and the dealer’s card is along the top. Worked out for this table’s rules. A small second letter is what to do when the first isn’t allowed. <a href="#/strategy">Memorize it</a></p>
      </details>
    </section>
  );
}

function Session() {
  const store = useStore();
  const { stats } = store;
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'None yet');
  const worst = Object.entries(stats.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (
    <section>
      <header><h2>Your session</h2><button type="button" className="link" onClick={() => store.resetStats()}>Reset</button></header>
      <dl>
        <div><dt>Hands</dt><dd>{stats.hands}</dd></div>
        <div><dt>Won</dt><dd>{pct(stats.won, stats.hands)}</dd></div>
        <div><dt>Net</dt><dd>{stats.net > 0 && '+'}{money(stats.net)}</dd></div>
        <div><dt>Right plays</dt><dd>{pct(stats.right, stats.decisions)}</dd></div>
        {stats.checks > 0 && <div><dt>Count checks</dt><dd>{stats.checksRight} of {stats.checks}</dd></div>}
      </dl>
      {worst.length > 0 && (
        <>
          <h3>Hands to practice</h3>
          <ul className="worst">{worst.map(([k, n]) => <li key={k}>{k}{n > 1 && `, missed ${n} times`}</li>)}</ul>
        </>
      )}
    </section>
  );
}

export default function Coach() {
  return <><Advice /><Count /><StrategyCard /><Session /></>;
}

/** The one-line version shown above the buttons on small screens. */
export function coachLine({ game, settings, feedback }) {
  const w = game.waiting;
  if (settings.advice === 'off') return 'Coach';
  if (feedback && !(w && settings.advice === 'before')) {
    if (feedback.kind === 'insurance') return 'Skip the insurance';
    return feedback.right ? 'Good play' : `${ACTIONS[feedback.basic.action]} was better`;
  }
  if (!w || settings.advice !== 'before') return 'Coach';
  if (w.kind === 'insurance') return 'Best: no insurance';
  return `Best: ${ACTIONS[game.advice(w.seat, w.hand).basic.action].toLowerCase()}`;
}
