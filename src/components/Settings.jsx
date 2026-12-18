import { useEffect, useId, useState } from 'react';
import { COUNTS } from '../engine/counting.js';
import { DEFAULT_RULES } from '../engine/game.js';
import { PAYOUTS, PRESETS } from '../engine/presets.js';
import { strategySoon } from '../engine/strategy.js';
import { STYLES } from '../engine/words.js';
import { useStore } from '../state/store.js';
import Dialog from './Dialog.jsx';

const same = (a, b) => Object.keys(DEFAULT_RULES).every((k) => a[k] === b[k]);

/** A select that keeps its values' real types (numbers and booleans included). */
function Choice({ label, options, value, onChange, hint, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      <select value={options.findIndex((o) => o[0] === value)} onChange={(e) => onChange(options[+e.target.value][0])}>
        {options.map(([v, text], i) => <option key={String(v)} value={i}>{text}</option>)}
      </select>
      {hint && <small>{hint}</small>}
    </label>
  );
}
const Check = ({ label, value, onChange }) => (
  <label className="check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>
);
const Num = ({ label, value, onChange }) => (
  <label className="field"><span>{label}</span><input type="number" inputMode="numeric" min="1" step="1" required value={value} onChange={(e) => onChange(e.target.value === '' ? '' : +e.target.value)} /></label>
);

function HouseEdge({ rules }) {
  const key = JSON.stringify(rules);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let off = false;
    const timer = setTimeout(async () => {
      const s = await strategySoon(JSON.parse(key), () => off);
      if (s && !off) setResult({ key, edge: s.edge * 100 });
    }, 120);
    return () => { off = true; clearTimeout(timer); };
  }, [key]);
  if (!result || result.key !== key) return <p aria-live="polite">Working out the house edge</p>;
  return <p aria-live="polite">{result.edge >= 0 ? 'House' : 'Player'} edge with basic strategy: <b>{Math.abs(result.edge).toFixed(2)}%</b></p>;
}

export default function Settings({ onClose }) {
  const store = useStore();
  const [draft, setDraft] = useState(() => structuredClone({ ...store.settings, ...store.pending, resetBankrolls: false }));
  const [presetName, setPresetName] = useState('');
  const [error, setError] = useState('');
  const titleId = useId();
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const { rules: r, presets } = draft;
  const rule = (key) => (v) => { setError(''); setDraft((d) => ({ ...d, rules: { ...d.rules, [key]: v } })); };
  const seat = (i, patch) => set({ seats: draft.seats.map((s, k) => (k === i ? { ...s, ...patch } : s)) });

  const all = [...PRESETS, ...presets];
  const current = all.find((p) => same(p.rules, r));
  const size = r.decks * 52;

  const keepPresets = (next) => { set({ presets: next }); store.set({ presets: next }); };
  const savePreset = () => {
    const name = presetName.trim();
    if (!name) return setError('Type a name for the preset first.');
    setError('');
    setPresetName('');
    keepPresets([...presets.filter((p) => p.name !== name && !same(p.rules, r)), { id: `own-${Date.now()}`, name, rules: r }]);
  };

  const submit = (e) => {
    e.preventDefault();
    if (r.maxBet < r.minBet) return setError('The table maximum must be at least the minimum.');
    if (draft.seats.every((s) => s.type === 'empty')) return setError('Fill at least one seat.');
    if (draft.bankroll < r.minBet) return setError('The starting bankroll must cover the table minimum.');
    store.saveSettings({ ...draft, seats: draft.seats.map((s, i) => ({ ...s, name: s.name.trim() || `Seat ${i + 1}` })) });
    onClose();
  };

  return (
    <Dialog onClose={onClose} className="settings" label="Table settings">
      <form onSubmit={submit} aria-labelledby={titleId}>
        <header><h2 id={titleId}>Table settings</h2><HouseEdge rules={r} /></header>
        <div className="body">
          <fieldset>
            <legend>Casino rules</legend>
            <label className="field wide">
              <span>Preset</span>
              <select value={current ? current.id : ''} onChange={(e) => { const p = all.find((x) => x.id === e.target.value); if (p) set({ rules: { ...p.rules } }); }}>
                <option value="" disabled>Custom rules</option>
                <optgroup label="Typical casinos">{PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
                {presets.length > 0 && <optgroup label="Saved by you">{presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
              </select>
              <small>{(current && current.note) || ''}</small>
            </label>
            <div className="grid">
              <Choice label="Decks in the shoe" value={r.decks} onChange={rule('decks')} options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, n === 1 ? '1 deck (52 cards)' : `${n} decks (${n * 52} cards)`])} />
              <label className="field">
                <span>Dealt before shuffling</span>
                <span className="range"><input type="range" min="40" max="95" step="5" value={Math.round(r.penetration * 100)} onChange={(e) => rule('penetration')(+e.target.value / 100)} /><output>{Math.round(r.penetration * 100)}%</output></span>
                <small>Shuffles after about {Math.round(size * r.penetration)} of {size} cards</small>
              </label>
              <Choice label="Blackjack pays" value={r.blackjackPays} onChange={rule('blackjackPays')} options={PAYOUTS.map(([v, l, n]) => [v, n ? `${l} (${n})` : l])} />
              <Choice label="Dealer on soft 17" value={r.hitSoft17} onChange={rule('hitSoft17')} options={[[false, 'Stands'], [true, 'Hits']]} />
              <Choice label="Dealer’s hole card" value={r.holeCard} onChange={rule('holeCard')} options={[['peek', 'Dealt and checked'], ['none', 'None, all bets at risk'], ['original', 'None, first bet at risk']]} hint="What a late dealer blackjack can take" />
              <Choice label="Double down on" value={r.doubleOn} onChange={rule('doubleOn')} options={[['any', 'Any two cards'], ['9-11', 'Hard 9, 10 or 11'], ['10-11', 'Hard 10 or 11']]} />
              <Choice label="Split up to" value={r.maxHands} onChange={rule('maxHands')} options={[2, 3, 4].map((n) => [n, `${n} hands`])} />
              <Num label="Table minimum" value={r.minBet} onChange={rule('minBet')} />
              <Num label="Table maximum" value={r.maxBet} onChange={rule('maxBet')} />
            </div>
            <div className="checks">
              <Check label="Double after splitting" value={r.doubleAfterSplit} onChange={rule('doubleAfterSplit')} />
              <Check label="Late surrender" value={r.surrender} onChange={rule('surrender')} />
              <Check label="Insurance (pays 2 to 1)" value={r.insurance} onChange={rule('insurance')} />
              <Check label="Split aces again" value={r.resplitAces} onChange={rule('resplitAces')} />
              <Check label="Draw more cards to split aces" value={r.hitSplitAces} onChange={rule('hitSplitAces')} />
            </div>
            <div className="save-preset">
              <label className="field"><span>Keep these rules as a preset</span>
                <input type="text" maxLength="40" placeholder="My local casino" value={presetName} onChange={(e) => setPresetName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); savePreset(); } }} /></label>
              <button type="button" onClick={savePreset}>Save preset</button>
              {current && presets.includes(current) && <button type="button" onClick={() => keepPresets(presets.filter((p) => p !== current))}>Delete preset</button>}
            </div>
          </fieldset>
          <fieldset>
            <legend>Players</legend>
            <p>Seat 1 is dealt first, on the right. Choose “Person” for each hand you want to play, or to pass the screen around.</p>
            <ol className="seat-list">
              {draft.seats.map((s, i) => (
                <li key={i}>
                  <input type="text" aria-label={`Name for seat ${i + 1}`} maxLength="14" value={s.name} onChange={(e) => seat(i, { name: e.target.value })} />
                  <select aria-label={`Who sits in seat ${i + 1}`} value={s.type === 'bot' ? s.style : s.type} onChange={(e) => { const v = e.target.value; seat(i, v in STYLES ? { type: 'bot', style: v } : { type: v, style: 'basic' }); }}>
                    <option value="empty">Empty seat</option><option value="human">Person</option>
                    {Object.entries(STYLES).map(([k, v]) => <option key={k} value={k}>Computer: {v.toLowerCase()}</option>)}
                  </select>
                </li>
              ))}
            </ol>
            <div className="grid"><Num label="Starting bankroll" value={draft.bankroll} onChange={(bankroll) => set({ bankroll })} /></div>
            <Check label="Reset everyone to the starting bankroll" value={draft.resetBankrolls} onChange={(resetBankrolls) => set({ resetBankrolls })} />
          </fieldset>
          <fieldset>
            <legend>Learning</legend>
            <div className="grid">
              <Choice label="Strategy advice" value={draft.advice} onChange={(advice) => set({ advice })} options={[['before', 'Show the best play first'], ['after', 'Only tell me about mistakes'], ['off', 'Off']]} />
              <Choice label="Counting system" value={draft.system} onChange={(system) => set({ system })} options={Object.entries(COUNTS).map(([k, v]) => [k, v.name])} />
              <Choice label="Running count" value={draft.countMode} onChange={(countMode) => set({ countMode })} options={[['show', 'Always show it'], ['quiz', 'Hide it and let me check mine']]} />
              <Choice label="Remind me to check my count" value={draft.quizEvery} onChange={(quizEvery) => set({ quizEvery })} options={[[0, 'Never'], [1, 'Every round'], [3, 'Every 3 rounds'], [5, 'Every 5 rounds']]} />
              <Choice label="Dealing speed" value={draft.speed} onChange={(speed) => set({ speed })} options={[[2, 'Slow'], [1, 'Normal'], [0.4, 'Fast'], [0, 'Instant']]} />
            </div>
            <Check label="Mark each card with its count value" value={draft.tags} onChange={(tags) => set({ tags })} />
            <Check label="Sound effects" value={draft.sound} onChange={(sound) => set({ sound })} />
          </fieldset>
        </div>
        <footer>
          <p role="alert" className={error ? 'fail' : undefined}>{error || (store.betting ? '' : 'Rule and seat changes start after this hand.')}</p>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary">Save settings</button>
        </footer>
      </form>
    </Dialog>
  );
}
