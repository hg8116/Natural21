import { useEffect, useRef, useState } from 'react';
import { DealerHand, Hand, Sample } from '../components/Cards.jsx';
import { practiceGame } from '../engine/practice.js';
import { ACTIONS } from '../engine/words.js';
import { useStore } from '../state/store.js';
import { LESSONS } from './lessons.js';

function Quiz({ quiz, onDone }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(null);
  const q = quiz[at];
  const right = picked === q.answer;
  const last = at === quiz.length - 1;
  return (
    <>
      <div className="stage">
        {q.dealer && <div className="side"><Sample key={`d${at}`} ranks={q.dealer} offset={1} /><span className="bubble">Dealer</span></div>}
        {q.you && <div className="side"><Sample key={`y${at}`} ranks={q.you} /><span className="bubble">You</span></div>}
        {q.cards && <div className="side"><Sample key={`c${at}`} ranks={q.cards} spread /></div>}
      </div>
      <div className="try">
        <p className="ask">{q.ask}</p>
        <div className="actions">
          {q.options.map((o) => (
            <button key={o} type="button" className={`act${picked === o ? (right ? ' right' : ' wrong') : ''}`} disabled={right && o !== picked} aria-pressed={picked === o} onClick={() => { setPicked(o); if (o === q.answer && last) onDone(); }}>{o}</button>
          ))}
        </div>
        <p className="reply" aria-live="polite">{picked === null ? '' : right ? <><b>Right.</b> {q.why}</> : <><b>Not quite.</b> Have another go.</>}</p>
        {right && !last && <button type="button" className="act deal" onClick={() => { setAt(at + 1); setPicked(null); }}>Next question</button>}
      </div>
    </>
  );
}

const PAUSE = { card: 450, play: 500, reveal: 900, peek: 500 };

function Practice({ practice, onDone }) {
  const [game, setGame] = useState(null);
  const [step, setStep] = useState(0);
  const [nudge, setNudge] = useState('');
  const [, redraw] = useState(0);
  const over = game && game.phase === 'betting';

  // Deal and play on until the learner has to decide or the hand is over.
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!game) return undefined;
    let timer;
    const next = () => {
      if (game.waiting || game.phase === 'betting') return;
      const e = game.step();
      redraw((n) => n + 1);
      if (game.phase === 'betting') onDone();
      else timer = setTimeout(next, e ? PAUSE[e.type] || 0 : 0);
    };
    timer = setTimeout(next, beat ? 500 : 100);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, beat]);

  const start = () => { setStep(0); setNudge(''); setBeat(0); setGame(practiceGame(practice.deal)); };
  const now = game && game.waiting ? practice.steps[step] : null;
  const choose = (a) => {
    if (a !== now.want) return setNudge(now.nudge);
    setNudge('');
    game.act(a);
    setStep(step + 1);
    setBeat(beat + 1);
  };
  const seat = game && game.seats[0];
  const active = game && game.phase === 'players' ? game.activeHand() : null;
  const legal = now ? game.legal(game.waiting.seat, game.waiting.hand) : [];
  return (
    <>
      <div className="stage live">
        {game ? (
          <>
            <div className="dealer"><DealerHand dealer={game.dealer} finished={over} /></div>
            <div className={`seat n${seat.hands.length}`}><div className="hands">{seat.hands.map((h, i) => <Hand key={i} hand={h} active={active && active.hand === h} />)}</div></div>
          </>
        ) : <p className="idle">Your practice hand, with a $10 bet</p>}
      </div>
      <div className="try">
        <p className="ask" aria-live="polite">{!game ? 'Ready?' : over ? practice.done : now ? now.ask : 'Watch the table.'}</p>
        <div className="actions">
          {!game || over
            ? <button type="button" className={`act${game ? '' : ' deal'}`} onClick={start}>{game ? 'Play it again' : 'Deal the cards'}</button>
            : Object.entries(ACTIONS).filter(([a]) => ['hit', 'stand'].includes(a) || practice.steps.some((s) => s.want === a)).map(([a, label]) => (
              <button key={a} type="button" className="act" disabled={!legal.includes(a)} onClick={() => choose(a)}>{label}</button>
            ))}
        </div>
        <p className="reply" aria-live="polite">{nudge}</p>
      </div>
    </>
  );
}

export default function Tutorial({ start }) {
  const store = useStore();
  const asked = parseInt(start, 10) - 1;
  const unfinished = LESSONS.findIndex((_, i) => !store.lessons.includes(i));
  const [resume] = useState(Math.max(0, unfinished));
  const at = start === 'done' ? LESSONS.length : asked >= 0 && asked < LESSONS.length ? asked : resume;
  const lesson = LESSONS[at];
  const heading = useRef(null);
  const moved = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (moved.current && heading.current) heading.current.focus({ preventScroll: true });
    moved.current = true;
  }, [at]);

  const rail = (
    <header className="rail">
      <a className="quiet" href="#/">Menu</a><h1>Learn to play</h1><a className="quiet" href="#/terms">Terms</a>
    </header>
  );

  if (!lesson) {
    return (
      <div className="page learn">
        {rail}
        <main className="finish">
          <h2 ref={heading} tabIndex={-1}>You’re ready to play</h2>
          <p>At the table, the coach shows the best play for every hand and tells you why. Once that feels easy, set it to speak up only when you make a mistake.</p>
          <p>It’s play money, so take your time and try things.</p>
          <div className="actions"><a className="act deal" href="#/play">Go to the table</a><a className="act" href="#/strategy">Memorize basic strategy</a></div>
        </main>
      </div>
    );
  }

  const done = store.lessons.includes(at);
  const nextLink = `#/learn/${at + 1 < LESSONS.length ? at + 2 : 'done'}`;
  return (
    <div className="page learn">
      {rail}
      <nav className="steps" aria-label="Lessons">
        <ol>
          {LESSONS.map((l, i) => (
            <li key={l.title}><a href={`#/learn/${i + 1}`} className={store.lessons.includes(i) ? 'done' : undefined} aria-current={i === at ? 'step' : undefined} aria-label={`Lesson ${i + 1}: ${l.title}${store.lessons.includes(i) ? ', finished' : ''}`}>{i + 1}</a></li>
          ))}
        </ol>
      </nav>
      <main className="lesson">
        <div className="say">
          <h2 ref={heading} tabIndex={-1}>{lesson.title}</h2>
          {lesson.optional && <p className="aside">You can skip this one and come back to it later.</p>}
          {lesson.text.map((t) => <p key={t}>{t}</p>)}
          {lesson.list && <ul>{lesson.list.map((t) => <li key={t}>{t}</li>)}</ul>}
        </div>
        <div className="do" key={at}>
          {lesson.quiz ? <Quiz quiz={lesson.quiz} onDone={() => store.finishLesson(at)} /> : <Practice practice={lesson.practice} onDone={() => store.finishLesson(at)} />}
        </div>
        <footer>
          {at > 0 && <a className="act" href={`#/learn/${at}`}>Back</a>}
          <a className={`act${done ? ' deal' : ''}`} href={nextLink}>{done ? (at + 1 < LESSONS.length ? 'Next lesson' : 'Finish') : 'Skip'}</a>
        </footer>
      </main>
    </div>
  );
}
