import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store.js';
import { embed, length, PLANNED, PLAYLIST, spoken, VIDEOS } from '../screens/videos.js';
import { LESSONS } from '../screens/lessons.js';
import Dialog from './Dialog.jsx';

const Play = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>
);
const Tick = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
);

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  return online;
}

/** Every video in the playlist, in order, as a grid of thumbnails. */
export default function Videos() {
  const store = useStore();
  const online = useOnline();
  const [open, setOpen] = useState(-1);
  const play = (i) => { setOpen(i); store.watchVideo(VIDEOS[i].id); };
  const total = VIDEOS.reduce((t, v) => t + v.secs, 0);
  return (
    <main className="videos-page">
      <div className="videos-top">
        <a className="back" href="#/learn">Back to the lessons</a>
        <h2>Videos</h2>
        <p>Short videos, about a minute each, that go with the lessons. Watch them in order or pick one. {VIDEOS.length} videos, {Math.round(total / 60)} minutes in all.</p>
        {!online && (
          <p className="videos-offline">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M3 3l18 18" /></svg>
            <span>The videos need an internet connection. The lessons still work without them.</span>
          </p>
        )}
      </div>
      <ol className="vgrid">
        {VIDEOS.map((v, i) => {
          const seen = store.watched.includes(v.id);
          return (
            <li key={v.id}>
              <button type="button" className="video" disabled={!online} onClick={() => play(i)} aria-label={`Play video ${i + 1}: ${v.title}, ${spoken(v.secs)}${seen ? ', watched' : ''}`}>
                <span className="thumb"><img src={v.thumb} alt="" width="480" height="270" /><span className="play"><Play /></span></span>
                <span className="name">{v.title}</span>
                <span className="meta">
                  <span>{v.lesson ? `Lesson ${v.lesson} · ${LESSONS[v.lesson - 1].title}` : 'After the lessons'}</span>
                  <span className={seen ? 'time seen' : 'time'}>{seen ? <><Tick />Watched</> : length(v.secs)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="videos-more">{VIDEOS.length < PLANNED && 'More videos are on the way. '}You can also <a href={PLAYLIST} target="_blank" rel="noreferrer">watch the playlist on YouTube</a>.</p>
      {open >= 0 && <Player list={VIDEOS} at={open} onPick={play} onClose={() => setOpen(-1)} />}
    </main>
  );
}

// Ask the player to drop captions a few times while it starts up: the words are burned into the videos.
function noCaptions(frame) {
  let n = 0;
  const send = () => {
    const w = frame && frame.contentWindow;
    if (!w) return;
    w.postMessage(JSON.stringify({ event: 'listening' }), '*');
    w.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: ['captions'] }), '*');
    w.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: ['cc'] }), '*');
    if (++n < 8) timer = setTimeout(send, 500);
  };
  let timer = setTimeout(send, 300);
  return () => clearTimeout(timer);
}

function Player({ list, at, onPick, onClose }) {
  const v = list[at];
  const next = list[at + 1];
  const frame = useRef(null);
  const stop = useRef(null);
  useEffect(() => () => stop.current && stop.current(), [at]);
  const origin = /^https?:$/.test(location.protocol) ? location.origin : '';
  return (
    <Dialog className="video-player" label={v.title} onClose={onClose}>
      <div className="vp-head">
        <h3>{v.title}</h3>
        {list.length > 1 && <span className="vp-count">Video {at + 1} of {list.length}</span>}
        <button type="button" className="vp-close" aria-label="Close video" onClick={onClose}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" /></svg>
        </button>
      </div>
      <div className="vp-frame">
        <iframe
          key={v.yt}
          ref={frame}
          src={embed(v.yt, origin)}
          onLoad={() => { if (stop.current) stop.current(); stop.current = noCaptions(frame.current); }}
          title={`Video: ${v.title}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <div className="vp-foot">
        <p>
          <span className="vp-tip">Turn your phone sideways or use the player’s full-screen button for a bigger picture. </span>
          Not playing? <a href={`https://www.youtube.com/watch?v=${v.yt}`} target="_blank" rel="noreferrer">Watch it on YouTube</a>
        </p>
        {next ? (
          <>
            <button type="button" className="act ghost" onClick={onClose}>Close</button>
            <button type="button" className="act deal" onClick={() => onPick(at + 1)}>Next: {next.title}</button>
          </>
        ) : <button type="button" className="act deal" onClick={onClose}>Close</button>}
      </div>
    </Dialog>
  );
}
