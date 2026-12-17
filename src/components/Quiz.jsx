import { useState } from 'react';
import { Sample } from './Cards.jsx';

/** A few questions in a row, each with a second chance. Cards are optional. */
export default function Quiz({ quiz, onDone }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(null);
  const q = quiz[at];
  const right = picked === q.answer;
  const last = at === quiz.length - 1;
  return (
    <>
      {(q.dealer || q.you || q.cards) && <div className="stage">
        {q.dealer && <div className="side"><Sample key={`d${at}`} ranks={q.dealer} offset={1} /><span className="bubble">Dealer</span></div>}
        {q.you && <div className="side"><Sample key={`y${at}`} ranks={q.you} /><span className="bubble">You</span></div>}
        {q.cards && <div className="side"><Sample key={`c${at}`} ranks={q.cards} spread /></div>}
      </div>}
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
