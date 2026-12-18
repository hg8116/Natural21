import { useEffect, useRef, useState } from 'react';
import { Sample } from '../components/Cards.jsx';
import CountInput from '../components/CountInput.jsx';
import Quiz from '../components/Quiz.jsx';
import Seg from '../components/Seg.jsx';
import { betQuestion, countRun, firstPlays, playQuestion, trueQuestion, valueQuestion } from '../engine/countdrill.js';
import { SETS, cellsOf, known } from '../engine/drill.js';
import { rankLabel } from '../engine/shoe.js';
import { ACTIONS, capital, handName, signed, upText } from '../engine/words.js';
import { useStore } from '../state/store.js';
import { LESSONS } from './lessons.js';
import { STEPS } from './countingSteps.js';

/* ---------- start page ---------- */

function Overview() {
  const store = useStore();
  const cells = cellsOf(SETS);
  const got = cells.filter((c) => known(store.drill, c, store.game.strategy)).length;
  const basics = LESSONS.filter((l, i) => !l.optional && store.lessons.includes(i)).length;
  const basicsAll = LESSONS.filter((l) => !l.optional).length;
  return (
    <main className="trainer course-home">
      <h2>Learn card counting</h2>
      <p>Counting means keeping track of which cards have gone, so you know when the rest of the shoe favors you. It takes no special memory: you keep one small number in your head.</p>

      <section>
        <h3>Before you start</h3>
        <dl className="needs">
          <div>
            <dt>Know how the game works</dt>
            <dd>Hit, stand, double, split and the dealer’s rules. {basics === basicsAll ? <span className="ready">Lessons finished.</span> : <a href="#/learn">Learn to play</a>}</dd>
          </div>
          <div>
            <dt>Know basic strategy by heart</dt>
            <dd>This matters most. Playing mistakes cost more than counting wins, and you can’t do both while still working out each hand. {got === cells.length ? <span className="ready">You know the whole chart.</span> : <><a href="#/strategy">Memorize basic strategy</a> ({got} of {cells.length} hands known)</>}</dd>
          </div>
          <div>
            <dt>Add and subtract small numbers quickly</dt>
            <dd>That’s all the math, plus one easy division. The drills build the speed.</dd>
          </div>
        </dl>
        <p>You can look through the steps at any time, but they’ll stick better in this order.</p>
      </section>

      <section className="course-steps">
        <h3>The steps</h3>
        <ol className="sets steps-list">
          {STEPS.map((s, i) => {
            const done = store.counting.includes(s.id);
            const isNext = !done && STEPS.findIndex((x) => !store.counting.includes(x.id)) === i;
            return (
              <li key={s.id}><a href={`#/counting/${s.id}`} className={done ? 'done' : isNext ? 'next' : undefined}><span className="num">{i + 1}</span><b>{s.title}</b><span className="state">{done ? 'Finished' : isNext ? 'Up next' : s.goal ? `Goal: ${s.goal} ${s.unit}` : s.quiz ? 'Read and quiz' : 'At the table'}</span></a></li>
            );
          })}
        </ol>
      </section>

      <section>
        <h3>What to expect</h3>
        <ul>
          <li>The edge is small, around 1% at best for a skilled counter with good rules. You can do everything right and still lose for many hours, so never count with money you need.</li>
          <li>It only works when cards stay out between hands. Continuous shuffling machines and most online games reshuffle all the time.</li>
          <li>Rules matter. A table that pays 6 to 5 for blackjack wipes out most of what counting gains.</li>
          <li>Counting in your head is legal in Nevada, for example, but casinos there can tell you to leave. Using a phone or any other device to help is a crime there. Rules differ by country, so check your own.</li>
        </ul>
      </section>
    </main>
  );
}

/* ---------- drills ---------- */

function Goal({ step, value }) {
  const { counting } = useStore();
  const done = counting.includes(step.id);
  return (
    <div className="goal">
      <p><span>{done ? 'Goal reached. Keep going if you like.' : `Goal: ${step.goal} ${step.unit}`}</span><span>{value} {value === 1 ? 'so far' : 'in a row'}</span></p>
      <span className="meter"><i style={{ width: `${Math.min(1, value / step.goal) * 100}%` }} /></span>
    </div>
  );
}

/** Quick questions. Right answers move on by themselves, a miss waits for you to read why. */
function Rapid({ step, make, pause = 700, children }) {
  const store = useStore();
  const [q, setQ] = useState(make);
  const [said, setSaid] = useState(null);
  const [run, setRun] = useState(0);
  const nextButton = useRef(null);
  const right = said === q.answer;

  const next = () => {
    let fresh = make();
    for (let i = 0; i < 5 && fresh.key === q.key; i++) fresh = make();
    setSaid(null);
    setQ(fresh);
  };
  const choose = (o) => {
    if (said || o === undefined) return;
    setSaid(o);
    const now = o === q.answer ? run + 1 : 0;
    setRun(now);
    if (now >= step.goal) store.finishCounting(step.id);
  };

  useEffect(() => {
    if (!said) return undefined;
    if (!right) { nextButton.current.focus({ preventScroll: true }); return undefined; }
    const timer = setTimeout(next, pause);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [said]);
  useEffect(() => {
    const onKey = (e) => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && /^[1-9]$/.test(e.key)) choose(q.options[e.key - 1]);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <Goal step={step} value={run} />
      {children(q)}
      <div className="try">
        {q.ask && <p className="ask">{q.ask}</p>}
        <div className="actions">
          {q.options.map((o, i) => (
            <button key={o} type="button" className={`act${said && o === q.answer ? ' right' : o === said ? ' wrong' : ''}`} disabled={!!said && o !== said && o !== q.answer} onClick={() => choose(o)}>{o}<kbd>{i + 1}</kbd></button>
          ))}
        </div>
        <div className="reply" aria-live="polite">
          {said && (right ? <b>Right.</b> : <p>{q.why}</p>)}
        </div>
        {said && !right && <button ref={nextButton} type="button" className="act deal" onClick={next}>Next</button>}
      </div>
    </>
  );
}

const PACE = { own: 0, slow: 1600, medium: 1000, fast: 600 };

/** Cards go by, then you say the count. */
function RunningDrill({ step }) {
  const store = useStore();
  const [length, setLength] = useState(10);
  const [pace, setPace] = useState('own');
  const [group, setGroup] = useState(1);
  const [cards, setCards] = useState(null);
  const [at, setAt] = useState(0);
  const [result, setResult] = useState(null);
  const [streak, setStreak] = useState(0);
  const started = useRef(0);
  const seconds = useRef(0);
  const button = useRef(null);

  const showing = cards && at < cards.length;
  const asking = cards && !showing && !result;
  const forward = () => {
    if (at + group >= cards.length) seconds.current = Math.round((Date.now() - started.current) / 1000);
    setAt(at + group);
  };
  const start = () => { setCards(countRun(length)); setAt(0); setResult(null); started.current = Date.now(); };

  useEffect(() => {
    if (!showing) return undefined;
    if (!PACE[pace]) { if (button.current) button.current.focus({ preventScroll: true }); return undefined; }
    const timer = setTimeout(forward, PACE[pace] * (group === 2 ? 1.5 : 1));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, at, cards]);

  const answer = (said) => {
    const real = cards.at(-1).count;
    const right = said === real;
    setResult({ said, real, right });
    if (!right) setStreak(0);
    else if (cards.length >= 20) {
      setStreak(streak + 1);
      if (streak + 1 >= step.goal) store.finishCounting(step.id);
    }
  };

  const now = showing ? cards.slice(at, at + group).map((c) => c.card) : [];
  return (
    <>
      <Goal step={step} value={streak} />
      {!showing && !asking && (
        <div className="options">
          <Seg label="How many cards" options={[[10, '10 cards'], [20, '20'], [44, '44']]} value={length} onChange={setLength} />
          <Seg label="Speed" options={[['own', 'My pace'], ['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast']]} value={pace} onChange={setPace} />
          <Seg label="Cards at a time" options={[[1, 'One at a time'], [2, 'Two']]} value={group} onChange={setGroup} />
        </div>
      )}
      {showing && <div className="stage"><Sample key={at} ranks={now.map((c) => c.rank)} offset={at} big spread /></div>}
      <div className="try">
        {showing && <p className="ask">{Math.min(at + group, cards.length)} of {cards.length} cards</p>}
        {showing && !PACE[pace] && <div className="actions"><button ref={button} type="button" className="act deal" onClick={forward}>{at + group >= cards.length ? 'Done' : group === 2 ? 'Next cards' : 'Next card'}</button></div>}
        {asking && <CountInput onSubmit={answer} />}
        {result && (
          <div aria-live="polite">
            <p className="ask">{result.right ? 'Right' : 'Not quite'}, it’s {signed(result.real)}. {!result.right && `You said ${signed(result.said)}. `}That was {cards.length} cards in {seconds.current} seconds.</p>
            {!result.right && (
              <>
                <p>Here’s the count after each card, so you can see where it slipped:</p>
                <ol className="review">{cards.map((c, i) => <li key={i}><b>{rankLabel(c.card.rank)}</b>{signed(c.count)}</li>)}</ol>
              </>
            )}
          </div>
        )}
        {!showing && !asking && <div className="actions"><button type="button" className="act deal" onClick={start}>{result ? 'Count again' : 'Start counting'}</button></div>}
      </div>
    </>
  );
}

function Practice({ step }) {
  const store = useStore();
  const { hitSoft17 } = store.game.rules;
  switch (step.id) {
    case 'values':
      return <Rapid step={step} make={valueQuestion} pause={220}>{(q) => <div className="stage"><Sample key={q.key} ranks={q.ranks} offset={q.key} big /></div>}</Rapid>;
    case 'running': return <RunningDrill step={step} />;
    case 'true':
      return <Rapid step={step} make={trueQuestion}>{(q) => <div className="stage facts"><div><b>{signed(q.running)}</b>Running count</div><div><b>{q.decks}</b>{q.decks === 1 ? 'Deck left' : 'Decks left'}</div></div>}</Rapid>;
    case 'bets': return <Rapid step={step} make={betQuestion}>{() => null}</Rapid>;
    case 'plays':
      return (
        <Rapid step={step} make={() => playQuestion(hitSoft17)}>
          {(q) => (
            <div className="stage">
              <div className="side"><Sample key={`d${q.key}`} ranks={[q.dealer]} offset={3} /><span className="bubble">Dealer</span></div>
              {q.ranks && <div className="side"><Sample key={`y${q.key}`} ranks={q.ranks} /><span className="bubble">You</span></div>}
            </div>
          )}
        </Rapid>
      );
    default:
      return (
        <div className="try">
          <p className="ask">Sets the table to Hi-Lo, hides the count and checks you after every round.</p>
          <div className="actions"><a className="act deal" href="#/play" onClick={() => { store.practiceCounting(); store.finishCounting('table'); }}>Practice at the table</a></div>
          <p className="reply">You can show the count again at any time in the coach.</p>
        </div>
      );
  }
}

function PlaysTable() {
  const { hitSoft17 } = useStore().game.rules;
  return (
    <>
      <table>
        <thead><tr><th scope="col">Hand</th><th scope="col">Do this</th><th scope="col">True count</th></tr></thead>
        <tbody>
          {firstPlays(hitSoft17).map((p) => (
            <tr key={p.id}>
              <th scope="row">{p.id === 'insurance' ? 'Insurance' : `${capital(handName(p)).replace('Hard ', '')} against ${upText(p.up)}`}</th>
              <td>{p.id === 'insurance' ? 'Take it' : ACTIONS[p.above]}</td>
              <td>{p.when}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="aside">Below that number, hit, and say no to insurance. These are for 4 to 8 decks where the dealer {hitSoft17 ? 'hits' : 'stands on'} soft 17, like your table. If surrender is offered, it comes first on 15 and 16 against a 10.</p>
    </>
  );
}

/* ---------- a step ---------- */

/** On phones the drill starts below the text. Using it moves it to the top, so answers aren't hidden. */
function bringUp(e) {
  if (!window.matchMedia('(max-width: 760px)').matches || !e.target.closest('button')) return;
  const { top } = e.currentTarget.getBoundingClientRect();
  if (Math.abs(top - 12) > 40) window.scrollBy({ top: top - 12, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

export default function Counting({ stepId }) {
  const store = useStore();
  const at = STEPS.findIndex((s) => s.id === stepId);
  const step = STEPS[at];
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (heading.current) heading.current.focus({ preventScroll: true });
  }, [at]);

  if (!step) {
    return (
      <div className="page strategy">
        <header className="rail"><a className="quiet" href="#/">Menu</a><h1>Card counting</h1><a className="quiet" href="#/terms">Basic terms</a></header>
        <Overview />
      </div>
    );
  }
  const done = store.counting.includes(step.id);
  const next = STEPS[at + 1];
  return (
    <div className="page learn course">
      <header className="rail"><a className="quiet" href="#/counting">All steps</a><h1>Card counting</h1><a className="quiet" href="#/terms">Basic terms</a></header>
      <nav className="steps" aria-label="Steps">
        <ol>
          {STEPS.map((s, i) => {
            const finished = store.counting.includes(s.id);
            return <li key={s.id}><a href={`#/counting/${s.id}`} className={finished ? 'done' : undefined} aria-current={i === at ? 'step' : undefined} aria-label={`Step ${i + 1}: ${s.title}${finished ? ', finished' : ''}`}>{i + 1}</a></li>;
          })}
        </ol>
      </nav>
      <main className="lesson">
        <div className="say">
          <h2 ref={heading} tabIndex={-1}>{step.title}</h2>
          {step.text.map((t) => <p key={t}>{t}</p>)}
          {step.list && <ul>{step.list.map((t) => <li key={t}>{t}</li>)}</ul>}
          {step.table && (
            <table>
              <thead><tr>{step.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>{step.table.rows.map(([first, ...rest], i) => <tr key={i}><th scope="row">{first}</th>{rest.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
            </table>
          )}
          {step.plays && <PlaysTable />}
          {step.aside && <p className="aside">{step.aside}</p>}
        </div>
        <div className="do" key={step.id} onClick={bringUp}>
          {step.quiz ? <Quiz quiz={step.quiz} onDone={() => store.finishCounting(step.id)} /> : <Practice step={step} />}
        </div>
        <footer>
          <a className="act" href={at ? `#/counting/${STEPS[at - 1].id}` : '#/counting'}>Back</a>
          {next && <a className={`act${done ? ' deal' : ''}`} href={`#/counting/${next.id}`}>{done ? 'Next step' : 'Skip'}</a>}
        </footer>
      </main>
    </div>
  );
}
