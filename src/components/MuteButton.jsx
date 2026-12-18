import { useStore } from '../state/store.js';

/** Sound on or off, the same setting as "Sound effects" in Settings. */
export default function MuteButton({ className = 'quiet' }) {
  const store = useStore();
  const on = store.settings.sound;
  return (
    <button type="button" className={`${className} mute`} aria-pressed={!on} aria-label={on ? 'Mute sounds' : 'Turn sounds on'} title={on ? 'Mute sounds' : 'Turn sounds on'} onClick={() => store.set({ sound: !on })}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {on ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <><path d="M17 9l5 6" /><path d="M22 9l-5 6" /></>}
      </svg>
    </button>
  );
}
