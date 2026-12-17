import { useId, useState } from 'react';

/** Type a count, or step it up and down: phone number pads often have no minus key. */
export default function CountInput({ onSubmit, label = 'What’s the running count?' }) {
  const id = useId();
  const [guess, setGuess] = useState('');
  return (
    <form className="check-count" onSubmit={(e) => {
      e.preventDefault();
      if (guess.trim() !== '' && Number.isFinite(+guess)) onSubmit(Math.round(+guess));
      setGuess('');
    }}>
      <label htmlFor={id}>{label}</label>
      <button type="button" aria-label="One lower" onClick={() => setGuess(String((+guess || 0) - 1))}>−</button>
      <input id={id} type="text" pattern="[+\-]?[0-9]+" title="A whole number, such as -3 or 4" required autoComplete="off" value={guess} onChange={(e) => setGuess(e.target.value.replace('−', '-'))} />
      <button type="button" aria-label="One higher" onClick={() => setGuess(String((+guess || 0) + 1))}>+</button>
      <button type="submit">Check</button>
    </form>
  );
}
