/* Tutorial hands: a real one-player game with the cards stacked in a known order. */
import { Game } from './game.js';

const SUITS = ['S', 'H', 'C', 'D'];

/** ranks: player, dealer's face-up card, player, dealer's hole card, then every card drawn. */
export function practiceGame(ranks) {
  const seat = { id: 0, type: 'human', name: 'You', bankroll: 1000, bet: 10 };
  const game = new Game({}, [seat]);
  ranks.forEach((rank, i) => {
    game.shoe.cards[game.shoe.pos + i] = { id: `practice-${i}`, rank, suit: SUITS[i % 4], value: Math.min(rank, 10) };
  });
  game.startRound();
  return game;
}
