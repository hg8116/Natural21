import { useEffect, useRef, useState } from 'react';
import { Chip, DealerHand, Hand } from '../components/Cards.jsx';
import Coach, { coachLine } from '../components/Coach.jsx';
import Dialog from '../components/Dialog.jsx';
import Settings from '../components/Settings.jsx';
import { ACTIONS, KEYS, STYLES, money, payText, signed, totalText, upText } from '../engine/words.js';
import { useStore } from '../state/store.js';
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

function Controls() {
  const store = useStore();
  const { game, betting, settings, selected, status, people, broke } = store;
  const w = game.waiting;
  const box = useRef(null);
  const inside = useRef(false);
  const mode = w ? w.kind : betting ? 'bet' : 'watch';
  const first = settings.advice === 'before';

  // Keep keyboard users in the controls when the button they pressed goes away.
  useEffect(() => {
    if (inside.current && document.activeElement === document.body) box.current.focus({ preventScroll: true });
  }, [mode]);

  let ask = status;
  let body = null;
  if (mode === 'play') {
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
          <h1>Natural 21</h1>
          <p>{r.decks} {r.decks === 1 ? 'deck' : 'decks'}, {money(r.minBet)} to {money(r.maxBet)}, house edge {(game.strategy.edge * 100).toFixed(2)}%</p>
          <button type="button" className="quiet wide-only" aria-expanded={settings.panel} onClick={() => store.set({ panel: !settings.panel })}>{settings.panel ? 'Hide coach' : 'Show coach'}</button>
          <button type="button" className="quiet" onClick={() => setOpen('terms')}>Terms</button>
          <button type="button" className="quiet" onClick={() => setOpen('settings')}>Settings</button>
        </header>
        <section className="top" aria-label="Dealer">
          <Tray />
          <div className="dealer"><DealerHand dealer={game.dealer} finished={store.betting} tags={settings.tags && settings.system} /></div>
          <Shoe />
        </section>
        <Print />
        <section className="seats" aria-label="Players">
          {[...game.seats].reverse().map((s) => <Seat key={s.id} seat={s} onFill={() => setOpen('settings')} />)}
        </section>
        <CoachStrip onOpen={() => setOpen('coach')} />
        <Controls />
      </main>
      {settings.panel && <aside className="panel" aria-label="Coach"><Coach /></aside>}
      {open === 'settings' && <Settings onClose={() => setOpen(null)} />}
      {open === 'terms' && (
        <Dialog className="sheet" label="Blackjack terms" onClose={() => setOpen(null)}>
          <div className="sheet-head"><h2>Terms</h2><button type="button" onClick={() => setOpen(null)}>Close</button></div>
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
