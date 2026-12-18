import { useEffect, useRef, useState } from 'react';
import { Card, Chip, DealerHand, Hand } from '../components/Cards.jsx';
import Coach, { coachLine } from '../components/Coach.jsx';
import CountInput from '../components/CountInput.jsx';
import Dialog from '../components/Dialog.jsx';
import MuteButton from '../components/MuteButton.jsx';
import icon from '../../brand/natural21-icon-small.svg';
import Settings from '../components/Settings.jsx';
import { ACTIONS, KEYS, STYLES, money, payText, signed, totalText, upText } from '../engine/words.js';
import { COUNTS } from '../engine/counting.js';
import { AUTO_STYLES, luck, simulate } from '../engine/autoplay.js';
import { useStore } from '../state/store.js';
import { sound } from '../sound.js';
import { TermsList } from './Terms.jsx';

function Shoe() {
  const { game } = useStore();
  const { shoe, rules: { decks } } = game;
  return (
    <div className="shoe">
      <div className="box" role="img" aria-label={`Shoe: ${shoe.remaining} of ${shoe.size} cards left`}>
        <span className="stack" style={{ width: `${(shoe.remaining / shoe.size) * 100}%` }} />
        {Array.from({ length: decks - 1 }, (_, i) => <i key={i} style={{ left: `${((i + 1) / decks) * 100}%` }} />)}
        <u style={{ left: `${((shoe.size - shoe.cutAt) / shoe.size) * 100}%` }} />
      </div>
      <p>
        <b>{(shoe.remaining / 52).toFixed(1)} of {decks} {decks === 1 ? 'deck' : 'decks'} left</b>
        <span className="extra">{shoe.remaining} of {shoe.size} cards</span>
        <span>{shoe.cutCardOut ? 'Shuffle after this round' : `${shoe.untilCut} until the cut card`}</span>
      </p>
    </div>
  );
}

function Tray() {
  const { game, betting } = useStore();
  const onTable = betting ? 0 : game.dealer.cards.length + game.seats.reduce((t, s) => t + s.hands.reduce((n, h) => n + h.cards.length, 0), 0);
  const used = Math.max(0, game.shoe.size - game.shoe.remaining - onTable);
  return (
    <div className="tray">
      <div className="box" role="img" aria-label={`Discard tray: ${used} cards`}><span className="stack" style={{ height: `${(used / game.shoe.size) * 100}%` }} /></div>
      <p><b>Discards</b><span>{(used / 52).toFixed(1)} decks</span></p>
    </div>
  );
}

const PACES = [[1000, 'Slow'], [600, 'Normal'], [350, 'Fast']];
const deckText = (n) => `${+n.toFixed(1)} ${n === 1 ? 'deck' : 'decks'}`;

/**
 * Sit down at a shoe that's already part way through. Join blind, or watch the dead cards go by
 * two at a time (as a counter standing behind the table would) and say the count before sitting.
 */
function JoinShoe({ onClose }) {
  const store = useStore();
  const { game, settings } = store;
  const { decks } = game.rules;
  const most = Math.floor(game.maxDead / 26) / 2;
  const [gone, setGone] = useState(Math.min(Math.floor(decks / 2), most) || Math.min(0.5, most));
  const [watch, setWatch] = useState(true);
  const [pace, setPace] = useState(600);
  const [cards, setCards] = useState(null);
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState(null);
  const system = COUNTS[settings.system];
  const stage = !cards ? 'setup' : at < cards.length ? 'watch' : said === null ? 'ask' : 'done';

  useEffect(() => {
    if (stage !== 'watch') return undefined;
    const timer = setTimeout(() => { sound.card(); setAt(at + 2); }, at ? pace : 500);
    return () => clearTimeout(timer);
  }, [stage, at, pace]);

  const start = (e) => {
    e.preventDefault();
    const n = Math.round(gone * 52);
    if (!watch) {
      store.joinShoe(n, false);
      onClose();
    } else setCards(store.joinShoe(n, true));
  };
  const answer = (n) => {
    setSaid(n);
    store.checkCount(n);
  };

  // Only the first step is a form: the count question later is a form of its own, and forms can't nest.
  const Box = stage === 'setup' ? 'form' : 'div';
  let body;
  if (stage === 'setup') {
    body = most < 0.5 ? (
      <p>This shoe is too small to start part way. Add decks or deal deeper in Settings first.</p>
    ) : (
      <>
        <label className="field wide">
          <span>Already dealt before you sit down</span>
          <span className="range"><input type="range" min="0.5" max={most} step="0.5" value={gone} onChange={(e) => setGone(+e.target.value)} /><output>{deckText(gone)} of {decks}</output></span>
          <small>{deckText(decks - gone)} left, {deckText(Math.max(0, game.shoe.cutAt / 52 - gone))} before the cut card.</small>
        </label>
        <fieldset className="join-how">
          <legend>Did you see those cards?</legend>
          <label><input type="radio" name="join-how" checked={watch} onChange={() => setWatch(true)} /> <span><b>Watch and count them first</b><small>They go by two at a time. Then you say your {system.name} count and sit down. This is back-counting.</small></span></label>
          <label><input type="radio" name="join-how" checked={!watch} onChange={() => setWatch(false)} /> <span><b>Join blind</b><small>You walked up to the table. Start counting from 0 now: cards you never saw don't change your odds.</small></span></label>
        </fieldset>
        {watch && (
          <label className="field">
            <span>Speed</span>
            <select value={pace} onChange={(e) => setPace(+e.target.value)}>{PACES.map(([ms, name]) => <option key={ms} value={ms}>{name}</option>)}</select>
          </label>
        )}
      </>
    );
  } else if (stage === 'watch') {
    const shown = at ? cards.slice(at - 2, at) : [];
    body = (
      <div className="join-watch">
        <p>Keep the {system.name} count in your head. Card {Math.min(at, cards.length)} of {cards.length}.</p>
        <span className="meter"><i style={{ width: `${(at / cards.length) * 100}%` }} /></span>
        <div className="flash" aria-live="off">{shown.map((c, i) => <Card key={c.id} card={c} index={i} />)}</div>
      </div>
    );
  } else if (stage === 'ask') {
    body = (
      <div className="join-watch">
        <p>All {cards.length} cards are in the discard tray.</p>
        <CountInput onSubmit={answer} />
      </div>
    );
  } else {
    const c = store.count;
    body = (
      <div className="join-watch">
        <p className={`call ${said === c.running ? 'ok' : 'miss'}`}>{said === c.running ? 'Right' : 'Not quite'}, it’s {signed(c.running)}.</p>
        <p>{said === c.running ? '' : `You said ${signed(said)}. `}{c.balanced ? `With ${deckText(c.decksLeft)} left, the true count is ${signed(c.trueCount, 1)}. ` : ''}{c.balanced ? (c.trueCount >= 1 ? 'The shoe favors you: a good time to sit down.' : 'A counter would usually walk on and find another table.') : ''}</p>
      </div>
    );
  }

  return (
    <Dialog onClose={onClose} className="settings join" label="Join a shoe in progress">
      <Box className="join-box" onSubmit={start}>
        <header><h2>Join a shoe in progress</h2></header>
        <div className="body">{body}</div>
        <footer>
          <p />
          {stage === 'setup' && <button type="button" onClick={onClose}>Cancel</button>}
          {stage === 'setup' && most >= 0.5 && <button type="submit" className="primary">{watch ? 'Start watching' : 'Sit down'}</button>}
          {stage === 'watch' && <button type="button" onClick={() => setAt(cards.length)}>Skip to the count</button>}
          {stage === 'done' && <button type="button" className="primary" onClick={onClose}>Sit down</button>}
        </footer>
      </Box>
    </Dialog>
  );
}

const pct = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(2)}%`;
const signedMoney = (x) => `${x >= 0 ? '+' : '−'}${money(Math.abs(Math.round(x)))}`;
const count = (n) => n.toLocaleString('en-US');

/** Choose how the computer should play your seat. */
function AutoplaySetup({ onClose }) {
  const store = useStore();
  const [o, setO] = useState({ hands: 100, upBy: '', downBy: '', style: 'basic', counting: false, watch: true });
  const set = (patch) => setO((now) => ({ ...now, ...patch }));
  const unit = store.people.map((s) => Math.max(s.bet || 0, store.game.rules.minBet))[0] || store.game.rules.minBet;
  const start = (e) => {
    e.preventDefault();
    store.autoplay({ ...o, hands: Math.max(1, Math.min(100000, Math.round(+o.hands) || 1)), upBy: +o.upBy || 0, downBy: +o.downBy || 0, counting: o.style === 'basic' && o.counting });
    onClose();
  };
  return (
    <Dialog onClose={onClose} className="settings join" label="Autoplay">
      <form className="join-box" onSubmit={start}>
        <header><h2>Autoplay</h2></header>
        <div className="body">
          <p className="soft">The computer plays your seat for you, starting from your {money(unit)} bet. Your practice stats are left alone.</p>
          <label className="field">
            <span>Hands to play</span>
            <span className="presets">
              <input type="number" min="1" max="100000" required value={o.hands} onChange={(e) => set({ hands: e.target.value })} />
              {[10, 100, 1000, 10000].map((n) => <button key={n} type="button" aria-pressed={+o.hands === n} onClick={() => set({ hands: n })}>{count(n)}</button>)}
            </span>
          </label>
          <div className="grid two">
            <label className="field"><span>Stop early if up by</span><input type="number" min="0" placeholder="No limit" value={o.upBy} onChange={(e) => set({ upBy: e.target.value })} /></label>
            <label className="field"><span>Stop early if down by</span><input type="number" min="0" placeholder="No limit" value={o.downBy} onChange={(e) => set({ downBy: e.target.value })} /></label>
          </div>
          <fieldset className="join-how">
            <legend>How should it play?</legend>
            {Object.entries(AUTO_STYLES).map(([k, name]) => (
              <label key={k}><input type="radio" name="auto-style" checked={o.style === k} onChange={() => set({ style: k })} /> <span><b>{name}</b><small>{k === 'basic' ? 'The best play for every hand, from the chart for these rules.' : 'Picks any allowed move at random, insurance too.'}</small></span></label>
            ))}
          </fieldset>
          <label className={`check${o.style !== 'basic' ? ' off' : ''}`}>
            <input type="checkbox" disabled={o.style !== 'basic'} checked={o.style === 'basic' && o.counting} onChange={(e) => set({ counting: e.target.checked })} />
            <span><b>Count cards (Hi-Lo)</b><small>Bets 1 to 8 times your bet as the true count rises, makes the count-based plays, and takes insurance at +3.</small></span>
          </label>
          <fieldset className="join-how">
            <legend>Watch it?</legend>
            <label><input type="radio" name="auto-watch" checked={o.watch} onChange={() => set({ watch: true })} /> <span><b>Watch at table speed</b><small>You can skip ahead to the results at any time.</small></span></label>
            <label><input type="radio" name="auto-watch" checked={!o.watch} onChange={() => set({ watch: false })} /> <span><b>Skip to the results</b><small>Thousands of hands take a second or two.</small></span></label>
          </fieldset>
        </div>
        <footer>
          <p />
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary">Start</button>
        </footer>
      </form>
    </Dialog>
  );
}

const COMPARE = [['random', false, 'Random moves'], ['basic', false, 'Basic strategy'], ['basic', true, 'Basic strategy and counting']];

/** How the autoplay went, and a fair comparison of the three ways to play on these rules. */
function AutoplayResult() {
  const store = useStore();
  const r = store.autoResult;
  const t = r.tally;
  const unit = [...r.units.values()][0];
  const [compare, setCompare] = useState(null);
  const [size, setSize] = useState(100000);
  const name = r.style === 'random' ? 'Random moves' : r.counting ? 'Basic strategy and counting' : 'Basic strategy';
  const expected = r.style === 'basic' && !r.counting ? -store.game.strategy.edge * t.bets : null;
  const swing = luck(t);

  const run = async () => {
    const rows = COMPARE.map(([style, counting, label]) => ({ style, counting, label, done: 0, tally: null }));
    setCompare([...rows]);
    for (const row of rows) {
      row.tally = await simulate({ rules: r.rules, hands: size, style: row.style, counting: row.counting, unit, seed: 2026, onProgress: (n) => { row.done = n; setCompare([...rows]); } });
      setCompare([...rows]);
    }
  };
  const close = () => store.closeAutoResult();

  return (
    <Dialog onClose={close} className="settings join autoresult" label="Autoplay results">
      <div className="join-box">
        <header><h2>Autoplay results</h2></header>
        <div className="body">
          <p className="soft">{name}, {count(t.hands)} {t.hands === 1 ? 'hand' : 'hands'}. {r.stop}</p>
          <div className="big-result">
            <b className={t.net >= 0 ? 'ok' : 'miss'}>{signedMoney(t.net)}</b>
            <span>{t.bets ? `${pct(t.net / t.bets)} of the money bet` : ''}</span>
          </div>
          <dl className="facts">
            <div><dt>Won</dt><dd>{count(t.won)}</dd></div>
            <div><dt>Lost</dt><dd>{count(t.lost)}</dd></div>
            <div><dt>Pushed</dt><dd>{count(t.pushed)}</dd></div>
            <div><dt>Blackjacks</dt><dd>{count(t.blackjacks)}</dd></div>
            <div><dt>Average bet</dt><dd>{t.hands ? money(Math.round(t.bets / t.hands)) : '–'}</dd></div>
            <div><dt>Best and worst point</dt><dd>{signedMoney(t.high)} / {signedMoney(t.low)}</dd></div>
          </dl>
          {t.hands > 0 && (
            <p>
              {expected !== null && <>On average, basic strategy loses {Math.abs(expected) < 1 ? 'less than $1' : `about ${money(Math.abs(Math.round(expected)))}`} over this many hands on these rules. </>}
              Luck alone can move a result this long by about {money(Math.round(swing))} either way{t.hands < 10000 ? ', so one short run says little about which way of playing is better' : ''}.
            </p>
          )}

          <section className="compare">
            <h3>Compare the three ways to play</h3>
            <p className="soft">Each plays the same shuffled shoes on these rules, alone at the table, from a {money(unit)} bet.</p>
            {!compare ? (
              <div className="presets">
                <select aria-label="Hands for each" value={size} onChange={(e) => setSize(+e.target.value)}>{[10000, 100000, 1000000].map((n) => <option key={n} value={n}>{count(n)} hands each</option>)}</select>
                <button type="button" className="primary" onClick={run}>Compare</button>
              </div>
            ) : (
              <table>
                <thead><tr><th>Way to play</th><th>Result</th><th>Per $100 bet</th></tr></thead>
                <tbody>
                  {compare.map((row) => (
                    <tr key={row.label}>
                      <th>{row.label}</th>
                      {row.tally ? <><td>{signedMoney(row.tally.net)}</td><td className={row.tally.net >= 0 ? 'ok' : 'miss'}>{`${row.tally.net >= 0 ? '+' : '−'}$${Math.abs((100 * row.tally.net) / row.tally.bets).toFixed(2)}`}</td></> : <td colSpan="2" className="soft">{row.done ? `${Math.round((row.done / size) * 100)}%` : 'Waiting'}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {compare && compare.every((x) => x.tally) && <p className="soft">On these rules basic strategy should lose about ${(100 * store.game.strategy.edge).toFixed(2)} per $100 bet in the long run. With {count(size)} hands, luck can still move each result by about ${(230 / Math.sqrt(size)).toFixed(2)} per $100 either way{size < 100000 ? ': try more hands for a clearer answer' : ''}.</p>}
          </section>
        </div>
        <footer>
          <p />
          <button type="button" className="primary" onClick={close}>Done</button>
        </footer>
      </div>
    </Dialog>
  );
}

function Print() {
  const { rules: r } = useStore().game;
  return (
    <svg className="print" viewBox="0 0 1000 150" role="img" aria-label="Rules printed on the table">
      <path id="arc1" d="M60 20 Q500 130 940 20" fill="none" />
      <path id="arc2" d="M90 66 Q500 174 910 66" fill="none" />
      <text className="big"><textPath href="#arc1" startOffset="50%" textAnchor="middle">Blackjack pays {payText(r.blackjackPays)}</textPath></text>
      <text className="small"><textPath href="#arc2" startOffset="50%" textAnchor="middle">{r.hitSoft17 ? 'Dealer must hit soft 17' : 'Dealer must stand on all 17s'}{r.insurance && ', insurance pays 2 to 1'}</textPath></text>
    </svg>
  );
}

function Seat({ seat: s, onFill }) {
  const store = useStore();
  const { game, betting, settings } = store;
  const style = { '--bend': 1 - ((s.id - 3) / 3) ** 2 };
  if (s.type === 'empty') {
    return (
      <div className="seat empty" style={style}>
        <button type="button" className="spot" disabled={!betting} aria-label={`Seat ${s.id + 1} is empty. Add a player`} onClick={onFill}><span>Add player</span></button>
      </div>
    );
  }
  const active = game.phase === 'players' ? game.activeHand() : null;
  const turn = (active && active.seat === s) || (game.waiting && game.waiting.seat === s);
  const human = s.type === 'human';
  const stake = s.hands.length && !betting ? s.hands.reduce((t, h) => t + h.bet, 0) : human ? s.bet : 0;
  const chip = stake ? <Chip amount={stake} /> : human || !betting ? <span className="nobet">No bet</span> : null;
  const chosen = s === store.selected;
  return (
    <div className={`seat n${Math.max(1, s.hands.length)}${turn ? ' turn' : ''}${human ? ' person' : ''}`} style={style}>
      <div className="hands">{s.hands.map((h, i) => <Hand key={i} hand={h} active={active && active.hand === h} tags={settings.tags && settings.system} />)}</div>
      {human && betting
        ? <button type="button" className={`spot${chosen ? ' selected' : ''}`} aria-pressed={chosen} aria-label={`${s.name}, bet ${money(s.bet)}`} onClick={() => store.select(s.id)}>{chip}</button>
        : <div className="spot">{chip}</div>}
      <div className="plate">
        <b>{s.name}</b><span>{money(s.bankroll)}</span>
        {s.insurance > 0 ? <span>Insured {money(s.insurance)}</span> : !human && <small>{STYLES[s.style]}</small>}
      </div>
    </div>
  );
}

const CHIPS = [1, 5, 25, 100, 500];

function Controls({ onJoin, onAuto }) {
  const store = useStore();
  const { game, betting, settings, selected, status, people, broke } = store;
  const w = game.waiting;
  const box = useRef(null);
  const inside = useRef(false);
  const auto = store.auto;
  const mode = auto ? 'auto' : w ? w.kind : betting ? 'bet' : 'watch';
  const first = settings.advice === 'before';

  // Keep keyboard users in the controls when the button they pressed goes away.
  useEffect(() => {
    if (inside.current && document.activeElement === document.body) box.current.focus({ preventScroll: true });
  }, [mode]);

  let ask = status;
  let body = null;
  if (mode === 'auto') {
    const t = auto.tally;
    const done = Math.round(t.hands / auto.units.size);
    ask = `Autoplay: hand ${count(Math.min(done + (betting ? 0 : 1), auto.hands))} of ${count(auto.hands)}, ${t.net >= 0 ? 'up' : 'down'} ${money(Math.abs(t.net))}.${auto.watch ? ` ${status}` : ''}`;
    body = (
      <div className="actions">
        <span className="meter auto-meter"><i style={{ width: `${Math.min(1, done / auto.hands) * 100}%` }} /></span>
        <button type="button" className="act" disabled={!!auto.stop} onClick={() => store.stopAuto()}>{auto.stop ? 'Stopping' : 'Stop'}</button>
        {auto.watch && <button type="button" className="act deal" onClick={() => store.skipAuto()}>Skip to results</button>}
      </div>
    );
  } else if (mode === 'play') {
    const { legal, basic } = game.advice(w.seat, w.hand);
    ask = `${people.length > 1 ? `${w.seat.name}: ` : ''}${totalText(w.hand.cards)} against ${upText(game.upCard.value)}`;
    body = (
      <div className="actions moves">
        {Object.entries(ACTIONS).map(([a, label]) => (
          <button key={a} type="button" className={`act ${a}${first && basic.action === a ? ' best' : ''}`} disabled={!legal.includes(a)} onClick={() => store.act(a)}>{label}<kbd>{KEYS[a]}</kbd></button>
        ))}
      </div>
    );
  } else if (mode === 'insurance') {
    ask = `${w.seat.name}: the dealer shows an ace. Insure for ${money(w.seat.bet / 2)}?`;
    body = (
      <div className="actions">
        <button type="button" className="act" onClick={() => store.insure(true)}>Take insurance<kbd>Y</kbd></button>
        <button type="button" className={`act${first ? ' best' : ''}`} onClick={() => store.insure(false)}>No insurance<kbd>N</kbd></button>
      </div>
    );
  } else if (mode === 'bet' && broke) {
    ask = `${broke.name} can't cover the ${money(game.rules.minBet)} minimum.`;
    body = <div className="actions"><button type="button" className="act deal" onClick={() => store.rebuy(broke)}>Buy in for {money(Math.max(settings.bankroll, game.rules.minBet))}</button></div>;
  } else if (mode === 'bet') {
    const problem = store.betProblem;
    ask = [status, selected ? problem || (people.length > 1 && `Betting for ${selected.name}.`) : 'Everyone here is a computer player. Deal to watch.'].filter(Boolean).join(' ');
    body = (
      <div className="actions bets">
        {selected && (
          <div className="chips" role="group" aria-label="Add to bet">
            {CHIPS.filter((c) => c <= game.rules.maxBet).map((c) => (
              <button key={c} type="button" aria-label={`Add ${money(c)}`} disabled={selected.bet + c > Math.min(game.rules.maxBet, selected.bankroll)} onClick={() => store.bet(selected.bet + c)}><Chip amount={c} plain /></button>
            ))}
          </div>
        )}
        {selected && <button type="button" className="act" disabled={!selected.bet} onClick={() => store.bet(0)}>Clear bet</button>}
        <button type="button" className="act" onClick={() => store.shuffle()}>Shuffle</button>
        <button type="button" className="act" onClick={onJoin}>Join mid-shoe</button>
        {people.length > 0 && <button type="button" className="act" onClick={onAuto}>Autoplay</button>}
        <button type="button" className="act deal" disabled={!!problem} onClick={() => store.deal()}>{game.shoe.cutCardOut ? 'Shuffle and deal' : 'Deal'}<kbd>Space</kbd></button>
      </div>
    );
  } else body = <div className="actions" />;

  return (
    <section className={`controls ${mode}`} aria-label="Your move" ref={box} tabIndex={-1} onFocus={() => { inside.current = true; }} onBlur={(e) => { if (e.relatedTarget) inside.current = box.current.contains(e.relatedTarget); }}>
      <p className="ask" aria-live="polite">{ask}</p>
      {body}
    </section>
  );
}

function CoachStrip({ onOpen }) {
  const store = useStore();
  const { settings, count: c } = store;
  const due = settings.countMode === 'quiz' && settings.quizEvery > 0 && store.roundsSinceCheck >= settings.quizEvery && store.betting;
  return (
    <button type="button" className="strip" onClick={onOpen}>
      <b>{coachLine(store)}</b>
      <span>{settings.countMode === 'quiz' ? (due ? 'Check your count' : 'Count hidden') : c.balanced ? `True count ${signed(c.trueCount, 1)}` : `Count ${signed(c.running)}`}</span>
      <em>Open coach</em>
    </button>
  );
}

export default function Table() {
  const store = useStore();
  const { game, settings } = store;
  const [open, setOpen] = useState(null); // 'settings' | 'terms' | 'coach'
  const { rules: r } = game;

  useEffect(() => {
    const onKey = (e) => {
      if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.target.matches('input, select, textarea')) return;
      const key = e.key.toUpperCase();
      const w = store.game.waiting;
      const action = Object.keys(KEYS).find((a) => KEYS[a] === key);
      if (w && w.kind === 'play' && action) store.act(action);
      else if (w && w.kind === 'insurance' && (key === 'Y' || key === 'N')) store.insure(key === 'Y');
      else if (key === ' ' && store.betting && (e.target.matches('.deal') || !e.target.matches('a, button, summary'))) {
        e.preventDefault();
        if (store.broke) store.rebuy(store.broke);
        else store.deal();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [store]);

  return (
    <div className={`table-screen${settings.panel ? '' : ' no-panel'}`}>
      <main className="felt">
        <header className="rail">
          <a className="quiet" href="#/">Menu</a>
          <img className="rail-logo" src={icon} alt="" width="32" height="32" />
          <h1>Natural 21</h1>
          <p>{r.decks} {r.decks === 1 ? 'deck' : 'decks'}, {money(r.minBet)} to {money(r.maxBet)}, house edge {(game.strategy.edge * 100).toFixed(2)}%</p>
          <button type="button" className="quiet wide-only" aria-expanded={settings.panel} onClick={() => store.set({ panel: !settings.panel })}>{settings.panel ? 'Hide coach' : 'Show coach'}</button>
          <button type="button" className="quiet" onClick={() => setOpen('terms')}>Basic terms</button>
          <MuteButton />
          <button type="button" className="quiet" onClick={() => setOpen('settings')}>Settings</button>
        </header>
        <section className="top" aria-label="Dealer">
          <Tray />
          <div className="dealer"><DealerHand dealer={game.dealer} finished={store.betting} tags={settings.tags && settings.system} /></div>
          <Shoe />
        </section>
        <Print />
        <section className="seats" aria-label="Players">
          {[...game.seats].reverse().map((s) => <Seat key={s.id} seat={s} onFill={() => store.addPlayer(s.id)} />)}
        </section>
        <CoachStrip onOpen={() => setOpen('coach')} />
        <Controls onJoin={() => setOpen('join')} onAuto={() => setOpen('auto')} />
      </main>
      {settings.panel && <aside className="panel" aria-label="Coach"><Coach /></aside>}
      {open === 'settings' && <Settings onClose={() => setOpen(null)} />}
      {open === 'join' && <JoinShoe onClose={() => setOpen(null)} />}
      {open === 'auto' && <AutoplaySetup onClose={() => setOpen(null)} />}
      {store.autoResult && <AutoplayResult />}
      {open === 'terms' && (
        <Dialog className="sheet" label="Blackjack terms" onClose={() => setOpen(null)}>
          <div className="sheet-head"><h2>Basic terms</h2><button type="button" onClick={() => setOpen(null)}>Close</button></div>
          <div className="sheet-body"><TermsList /></div>
        </Dialog>
      )}
      {open === 'coach' && (
        <Dialog className="sheet" label="Coach" onClose={() => setOpen(null)}>
          <div className="sheet-head"><h2>Coach</h2><button type="button" onClick={() => setOpen(null)}>Back to the table</button></div>
          <div className="sheet-body panel-body"><Coach /></div>
        </Dialog>
      )}
    </div>
  );
}
