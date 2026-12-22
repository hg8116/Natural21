import { useState } from 'react';
import Settings from '../components/Settings.jsx';
import { money, payText } from '../engine/words.js';
import { useStore } from '../state/store.js';
import { STEPS } from './countingSteps.js';
import { LESSONS } from './lessons.js';
import MuteButton from '../components/MuteButton.jsx';
import symbol from '../../brand/natural21-symbol.svg';
import appStore from '../assets/badges/app-store.svg';
import googlePlay from '../assets/badges/google-play.png';

export default function Menu() {
  const store = useStore();
  const { rules } = store.game;
  const [settings, setSettings] = useState(false);
  const done = store.lessons.length;
  const me = store.people[0];
  const fresh = done === 0 && store.stats.hands === 0;
  const drilled = Object.keys(store.drill).length;
  const next = LESSONS.findIndex((_, i) => !store.lessons.includes(i));

  const play = (
    <a key="play" href="#/play" className={fresh ? undefined : 'main'}>
      <b>{store.stats.hands ? 'Back to the table' : 'Play'}</b>
      <span>{rules.decks} {rules.decks === 1 ? 'deck' : 'decks'}, blackjack pays {payText(rules.blackjackPays)}{me && `, you have ${money(me.bankroll)}`}</span>
    </a>
  );
  const learn = (
    <a key="learn" href="#/learn" className={fresh ? 'main' : undefined}>
      <b>Learn to play</b>
      <span>{done === 0 ? 'New to blackjack? Start here. About ten minutes.' : next < 0 ? 'All lessons finished. Go over any of them again.' : `${done} of ${LESSONS.length} lessons finished`}</span>
    </a>
  );
  return (
    <main className="menu">
      <MuteButton className="quiet menu-mute" />
      <div className="hero">
        <img className="logo-symbol" src={symbol} alt="" width="256" height="256" />
        <h1>Natural 21</h1>
        <p>Learn blackjack, from your first hand to counting cards.</p>
      </div>
      <nav aria-label="Main menu">
        {fresh ? [learn, play] : [play, learn]}
        <a href="#/strategy"><b>Memorize basic strategy</b><span>{drilled ? `${drilled} hands practiced so far` : 'The best play for every hand, a few at a time'}</span></a>
        <a href="#/counting"><b>Learn card counting</b><span>{store.counting.length ? `${store.counting.length} of ${STEPS.length} steps finished` : 'For when basic strategy feels easy'}</span></a>
        <a href="#/terms" className="half"><b>Basic terms</b><span>What every blackjack word means</span></a>
        <button type="button" className="half" onClick={() => setSettings(true)}><b>Table settings</b><span>Casino presets, players, coaching</span></button>
        <p>Play money only.</p>
      </nav>
      <footer className="menu-soon">
        <p>Coming soon to</p>
        <div>
          <img src={appStore} alt="App Store" width="120" height="40" />
          <img src={googlePlay} alt="Google Play" width="135" height="40" />
        </div>
      </footer>
      {settings && <Settings onClose={() => setSettings(false)} />}
    </main>
  );
}
