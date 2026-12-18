import { useEffect, useRef, useState } from 'react';
import { Sample } from '../components/Cards.jsx';
import Chart from '../components/Chart.jsx';
import Seg from '../components/Seg.jsx';
import { SETS, answerFor, cellsOf, dealFor, known, nextCell, rulesFor } from '../engine/drill.js';
import { PRESETS } from '../engine/presets.js';
import { ACTIONS, KEYS, capital, handName, reason, upText } from '../engine/words.js';
import { useStore } from '../state/store.js';

const MIX = { id: 'all', name: 'Everything, mixed' };
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/** Which rules the answers belong to. */
function RulesNote() {
  const { settings, game } = useStore();
  const preset = [...PRESETS, ...settings.presets].find((p) => same(game.rules, p.rules));
  return <p className="for">Answers are for your table’s rules{preset ? `: ${preset.name}` : ''}. If you change the rules, a few answers change too.</p>;
}

function Meter({ value, max }) {
  return <span className="meter"><i style={{ width: `${(value / max) * 100}%` }} /></span>;
}

function Overview() {
  const store = useStore();
  const { strategy } = store.game;
  const count = (sets) => {
    const cells = cellsOf(sets);
    return [cells.filter((c) => known(store.drill, c, strategy)).length, cells.length];
  };
  const [got, all] = count(SETS);
  const next = SETS.find((s) => { const [n, of] = count([s]); return n < of; });
  return (
    <main className="trainer">
      <h2>Memorize basic strategy</h2>
      <p>Basic strategy is the best play for every hand. Learn it one set at a time: read the rules, then practice until they stick. Hands you miss come back more often.</p>
      <ol className="sets">
        {SETS.map((s) => {
          const [n, of] = count([s]);
          return (
            <li key={s.id}><a href={`#/strategy/${s.id}`} className={n === of ? 'done' : s === next ? 'next' : undefined}><b>{s.name}</b><span>{n === of ? 'All known' : s === next ? (n ? `Continue, ${n} of ${of} known` : `Start here, ${of} hands`) : `${n} of ${of} known`}</span><Meter value={n} max={of} /></a></li>
          );
        })}
      </ol>
      <a className="mix" href="#/strategy/all"><b>{MIX.name}</b><span>{got === all ? 'You know the whole chart' : `${got} of ${all} known`}</span><Meter value={got} max={all} /></a>
      <RulesNote />
      {Object.keys(store.drill).length > 0 && <button type="button" className="link" onClick={() => { if (window.confirm('Clear your practice progress for every hand?')) store.resetDrill(); }}>Start over</button>}
    </main>
  );
}

function Read({ sets, onPractice }) {
  const { strategy } = useStore().game;
  const [open, setOpen] = useState(null); // null: nothing covered
  return (
    <div className="read">
      {sets.map((set) => (
        <section key={set.id}>
          {sets.length > 1 && <h3>{set.name}</h3>}
          <p>{set.tip}</p>
          <dl className="rules">
            {rulesFor(set, strategy).map((r) => <div key={r.hand}><dt>{r.hand}</dt><dd>{r.text}</dd></div>)}
          </dl>
        </section>
      ))}
      <section>
        <div className="cover">
          <h3>On the chart</h3>
          <button type="button" onClick={() => setOpen(open ? null : new Set())}>{open ? 'Show all answers' : 'Cover the answers'}</button>
        </div>
        <p>{open ? 'Say each answer to yourself, then press the square to check.' : 'Your hand is on the left and the dealer’s card is along the top.'}</p>
        {sets.map((set) => (
          <Chart key={set.id} strategy={strategy} chart={set.chart} rows={set.rows} open={open && { has: (k) => open.has(`${set.id}-${k}`) }} onOpen={(k) => setOpen(new Set([...open, `${set.id}-${k}`]))} />
        ))}
      </section>
      <button type="button" className="go" onClick={onPractice}>Practice these hands</button>
    </div>
  );
}

function Drill({ sets }) {
  const store = useStore();
  const { strategy, rules } = store.game;
  const cells = cellsOf(sets);
  const recent = useRef([]);
  const ask = () => {
    const cell = nextCell(cells, store.drill, strategy, recent.current);
    recent.current = [...recent.current.slice(-9), cell.key];
    return { cell, cards: dealFor(cell), up: cell.up === 10 ? 10 + Math.floor(Math.random() * 4) : cell.up, id: Math.random() };
  };
  const [q, setQ] = useState(ask);
  const [said, setSaid] = useState(null);
  const [run, setRun] = useState(0);
  const nextButton = useRef(null);

  const { cell } = q;
  const answer = answerFor(strategy, cell);
  const right = said === answer.best;
  const choices = Object.keys(ACTIONS).filter((a) => (a !== 'split' || cell.chart === 'pair') && (a !== 'surrender' || rules.surrender) && (a !== 'double' || answer.ev.double !== undefined));
  const got = cells.filter((c) => known(store.drill, c, strategy)).length;

  const next = () => { setSaid(null); setQ(ask()); };
  const choose = (a) => {
    if (said || !choices.includes(a)) return;
    setSaid(a);
    setRun(a === answer.best ? run + 1 : 0);
    store.drillAnswer(cell, answer.best, a === answer.best);
  };

  // Right answers move on by themselves. A miss waits, so there's time to read why.
  useEffect(() => {
    if (!said) return undefined;
    if (!right) { nextButton.current.focus({ preventScroll: true }); return undefined; }
    const timer = setTimeout(next, 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [said]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const a = Object.keys(KEYS).find((k) => KEYS[k] === e.key.toUpperCase());
      if (a) choose(a);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const basic = { chart: cell.chart, row: cell.row };
  const set = sets.find((s) => s.chart === cell.chart && s.rows.includes(cell.row));
  const rule = rulesFor({ ...set, rows: [cell.row] }, strategy)[0];
  return (
    <div className="drill">
      <p className="tally"><span>{got === cells.length ? 'You know them all. Keep going to stay sharp.' : `${got} of ${cells.length} known`}</span><span>{run > 1 && `${run} right in a row`}</span></p>
      <Meter value={got} max={cells.length} />
      <div className="stage" key={q.id}>
        <div className="side"><Sample ranks={[q.up]} offset={3} /><span className="bubble">Dealer</span></div>
        <div className="side"><Sample ranks={q.cards} /><span className="bubble">You</span></div>
      </div>
      <p className="ask">{capital(handName(basic))} against {upText(cell.up)}</p>
      <div className="actions">
        {choices.map((a) => (
          <button key={a} type="button" className={`act${said && a === answer.best ? ' right' : a === said ? ' wrong' : ''}`} disabled={!!said && a !== said && a !== answer.best} onClick={() => choose(a)}>{ACTIONS[a]}<kbd>{KEYS[a]}</kbd></button>
        ))}
      </div>
      <div className="reply" aria-live="polite">
        {said && right && <p><b>Right.</b></p>}
        {said && !right && (
          <>
            <p><b>{ACTIONS[answer.best]}.</b> {reason(basic, answer.best, cell.up)}</p>
            <p>The rule for {rule.hand}: {rule.text}</p>
            <button ref={nextButton} type="button" className="act deal" onClick={next}>Next hand</button>
          </>
        )}
      </div>
    </div>
  );
}

export default function Strategy({ setId }) {
  const store = useStore();
  const [mode, setMode] = useState('read');
  const sets = setId === 'all' ? SETS : SETS.filter((s) => s.id === setId);
  const set = setId === 'all' ? MIX : sets[0];
  useEffect(() => { setMode(setId === 'all' ? 'drill' : 'read'); window.scrollTo(0, 0); }, [setId]);
  return (
    <div className={`page strategy${set && mode === 'drill' ? ' felted' : ''}`}>
      <header className="rail">
        <a className="quiet" href={set ? '#/strategy' : '#/'}>{set ? 'All sets' : 'Menu'}</a>
        <h1>Basic strategy</h1>
        <a className="quiet" href="#/play">Table</a>
      </header>
      {!set ? <Overview /> : (
        <main className="trainer">
          <div className="set-head">
            <h2>{set.name}</h2>
            <Seg label="Read or practice" options={[['read', 'Read'], ['drill', 'Practice']]} value={mode} onChange={(m) => { setMode(m); window.scrollTo(0, 0); }} />
          </div>
          {mode === 'read'
            ? <><Read key={setId} sets={sets} onPractice={() => { setMode('drill'); window.scrollTo(0, 0); }} /><RulesNote /></>
            : <Drill key={`${setId}-${JSON.stringify(store.game.rules)}`} sets={sets} />}
        </main>
      )}
    </div>
  );
}
