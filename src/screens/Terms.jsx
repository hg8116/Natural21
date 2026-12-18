import { useState } from 'react';
import { Sample } from '../components/Cards.jsx';
import { TERMS } from './terms.js';

export function TermsList() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const groups = TERMS.map(([title, terms]) => [
    title,
    terms.filter(([t, d]) => !q || `${t} ${d}`.toLowerCase().includes(q)).sort((a, b) => b[0].toLowerCase().includes(q) - a[0].toLowerCase().includes(q)),
  ]).filter((g) => g[1].length);
  return (
    <div className="terms-list">
      <label className="search"><span>Find a word</span><input type="search" value={query} placeholder="For example, soft hand" onChange={(e) => setQuery(e.target.value)} /></label>
      {groups.length === 0 && <p>No match for “{query}”. Try a shorter word.</p>}
      {groups.map(([title, terms]) => (
        <section key={title}>
          <h3>{title}</h3>
          <dl>
            {terms.map(([term, meaning, cards]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{meaning}{cards && <Sample ranks={cards} />}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

export default function Terms() {
  return (
    <div className="page">
      <header className="rail"><a className="quiet" href="#/">Menu</a><h1>Basic terms</h1><a className="quiet" href="#/learn">Learn to play</a></header>
      <main><TermsList /></main>
    </div>
  );
}
