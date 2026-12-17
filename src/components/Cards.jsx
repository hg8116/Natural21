import { COUNTS } from '../engine/counting.js';
import { isNatural } from '../engine/game.js';
import { handValue, rankLabel } from '../engine/shoe.js';
import { RESULTS, SUITS, money, signed, totalText } from '../engine/words.js';

export function Card({ card, index = 0, hidden, tags }) {
  const style = { '--n': index };
  if (hidden) return <span className="card back" style={style} role="img" aria-label="Face-down card" />;
  const suit = SUITS[card.suit];
  const rank = rankLabel(card.rank);
  return (
    <span className={`card${suit.red ? ' red' : ''}`} style={style} role="img" aria-label={`${rank} of ${suit.name}`}>
      <b className={card.rank === 10 ? 'ten' : undefined}>{rank}</b>
      <em>{suit.symbol}</em>
      <strong>{suit.symbol}</strong>
      {tags && <i>{signed(COUNTS[tags].tags[card.value])}</i>}
    </span>
  );
}

/** Overlapping cards. A card animates in when it first appears. */
export function Cards({ cards, hideSecond, tags }) {
  return (
    <span className="cards">
      {cards.map((c, i) => {
        const hidden = hideSecond && i === 1;
        return <Card key={`${c.id}${hidden ? '-back' : ''}`} card={c} index={i} hidden={hidden} tags={tags} />;
      })}
    </span>
  );
}

const SUIT_ORDER = ['S', 'H', 'C', 'D'];
/** Turn [10, 6] into drawable cards, for lessons and the terms sheet. */
export const sampleCards = (ranks, offset = 0) =>
  ranks.map((rank, i) => ({ id: `${rank}-${i}`, rank, suit: SUIT_ORDER[(i + offset) % 4], value: Math.min(rank, 10) }));

export function Sample({ ranks, offset, spread, big }) {
  return (
    <span className={`hand sample${spread ? ' spread' : ''}${big ? ' big' : ''}`} style={{ '--len': ranks.length }}>
      <Cards cards={sampleCards(ranks, offset)} />
    </span>
  );
}

export function Bubble({ hand }) {
  if (!hand.cards.length) return null;
  const { total } = handValue(hand.cards);
  if (hand.result) {
    const tone = hand.net > 0 ? 'good' : hand.net < 0 ? 'bad' : 'even';
    return (
      <span className={`bubble ${tone}`}>
        <b>{hand.result === 'blackjack' ? '' : `${total} `}{RESULTS[hand.result]}</b>
        {hand.net !== 0 && ` ${hand.net > 0 ? '+' : ''}${money(hand.net)}`}
      </span>
    );
  }
  if (total > 21) return <span className="bubble bad"><b>{total} Bust</b></span>;
  if (isNatural(hand)) return <span className="bubble good"><b>Blackjack</b></span>;
  if (hand.surrendered) return <span className="bubble even"><b>Surrendered</b></span>;
  return <span className="bubble">{totalText(hand.cards)}</span>;
}

export function Hand({ hand, active, tags }) {
  const n = hand.cards.length;
  return (
    <div className={`hand${active ? ' active' : ''}${n < 4 ? ' short' : ''}`} style={{ '--len': n }}>
      <Bubble hand={hand} />
      <Cards cards={hand.cards} tags={tags} />
    </div>
  );
}

export function DealerHand({ dealer, finished, tags }) {
  if (!dealer.cards.length) return <p className="idle">Dealer</p>;
  const shown = dealer.holeHidden ? dealer.cards.slice(0, 1) : dealer.cards;
  const { total } = handValue(shown);
  const text = total > 21 ? `${total} Bust` : shown.length === 2 && total === 21 ? 'Blackjack' : finished ? total : totalText(shown);
  return (
    <div className="hand" style={{ '--len': dealer.cards.length }}>
      <Cards cards={dealer.cards} hideSecond={dealer.holeHidden} tags={tags} />
      <span className="bubble">Dealer {text}</span>
    </div>
  );
}

const chipClass = (n) => (n >= 500 ? 'c500' : n >= 100 ? 'c100' : n >= 25 ? 'c25' : n >= 5 ? 'c5' : 'c1');
export function Chip({ amount, plain }) {
  return <span className={`chip ${chipClass(amount)}`}><span>{plain ? amount : money(amount)}</span></span>;
}
