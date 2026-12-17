/*
 * The tutorial. A lesson has text, and either a quiz or a practice hand.
 * practice.deal lists ranks in order: you, dealer's face-up card, you, dealer's hole card, then each card drawn.
 */
export const LESSONS = [
  {
    title: 'Beat the dealer',
    text: [
      'You play against the dealer, not the other players. Whoever is closer to 21 wins.',
      'Go over 21 and you bust: you lose right away, even if the dealer busts later. If you tie, it’s a push and you get your bet back.',
    ],
    quiz: [
      { ask: 'Who wins this hand?', you: [10, 10], dealer: [10, 8], options: ['You', 'Dealer', 'Nobody'], answer: 'You', why: '20 is closer to 21 than 18.' },
      { ask: 'And this one?', you: [10, 6, 9], dealer: [9, 7, 10], options: ['You', 'Dealer', 'Nobody'], answer: 'Dealer', why: 'You both went over, but you busted first. This is where the house gets its advantage.' },
      { ask: 'Last one. Who wins?', you: [10, 9], dealer: [13, 9], options: ['You', 'Dealer', 'Nobody'], answer: 'Nobody', why: '19 against 19 is a push. Your bet comes back.' },
    ],
  },
  {
    title: 'Add up your cards',
    text: [
      'Cards 2 to 10 count as their number. Jacks, queens and kings count as 10. Suits don’t matter.',
      'An ace counts as 1 or 11, whichever helps you more. A hand where the ace can still be 11 is called soft, because one more card can’t bust it.',
    ],
    quiz: [
      { ask: 'What is this hand worth?', you: [13, 7], options: ['10', '17', '20'], answer: '17', why: 'The king is 10, plus 7.' },
      { ask: 'And with an ace?', you: [1, 6], options: ['7 only', '17 only', '7 or 17'], answer: '7 or 17', why: 'The ace can be 1 or 11. Players call this soft 17.' },
      { ask: 'Now with one more card?', you: [1, 6, 9], options: ['16', '26, bust', '7'], answer: '16', why: 'Counting the ace as 11 would make 26, so it drops to 1. No bust.' },
    ],
  },
  {
    title: 'Hit or stand',
    text: [
      'On your turn you can see both of your cards and one of the dealer’s. Hit to take another card. Stand to stop.',
      'You have 12 and the dealer shows a 10. The dealer will probably end up with a good total, so 12 won’t be enough.',
    ],
    practice: {
      deal: [7, 10, 5, 8, 7],
      net: 10,
      steps: [
        { want: 'hit', ask: 'Take another card.', nudge: 'Standing on 12 only wins if the dealer busts, which is unlikely with a 10 showing. Try hitting.' },
        { want: 'stand', ask: '19 is strong. Stop here.', nudge: 'Almost any card would bust 19. Try standing.' },
      ],
      done: 'Your 19 beats the dealer’s 18.',
    },
  },
  {
    title: 'What the dealer does',
    text: [
      'The dealer has no choices. They turn over their second card, then must hit on 16 or less and stand on 17 or more.',
      'That makes a dealer showing 2 to 6 weak: they often have to draw to a poor hand and bust. You have 13, which is bad, but you can let the dealer take the risk.',
    ],
    practice: {
      deal: [10, 6, 3, 13, 9],
      net: 10,
      steps: [{ want: 'stand', ask: 'The dealer shows a 6. Don’t risk busting first.', nudge: 'You could bust before the dealer even plays. Try standing.' }],
      done: 'The dealer had 16, had to hit, and bust. You win with just 13.',
    },
  },
  {
    title: 'Double down',
    text: [
      'When you’re in a great spot, you can double your bet. In return you get exactly one more card.',
      '11 is the best time to do it. Four ranks count as 10, so there’s a good chance of landing on 21.',
    ],
    practice: {
      deal: [6, 6, 5, 10, 13, 8],
      net: 20,
      steps: [{ want: 'double', ask: 'You have 11 against a weak 6. Put more money out.', nudge: 'That’s not a disaster, but it wins half as much. Try doubling.' }],
      done: 'You win double: $20 on a $10 bet.',
    },
  },
  {
    title: 'Split a pair',
    text: [
      'With two cards of the same value you can split them into two hands, each with its own bet.',
      'Two 8s make 16, the worst total in the game. Split, and each 8 gets a fresh start.',
    ],
    practice: {
      deal: [8, 6, 8, 10, 10, 3, 12, 9],
      net: 30,
      steps: [
        { want: 'split', ask: 'Turn one bad hand into two.', nudge: '16 is a poor total however you play it. Try splitting.' },
        { want: 'stand', ask: 'Your first hand has 18. Keep it.', nudge: '18 is good against a 6. Try standing.' },
        { want: 'double', ask: 'Your second hand has 11. You know this one.', nudge: 'You have 11 against a 6 again. Try doubling.' },
      ],
      done: 'Both hands win, and the second was doubled: $30 in all.',
    },
  },
  {
    title: 'Blackjack and side choices',
    text: [
      'An ace and a ten-value card as your first two cards is blackjack, also called a natural. It beats everything except a dealer blackjack and pays extra: $15 on a $10 bet at 3 to 2. Some tables pay only 6 to 5, which is $12. Avoid them.',
      'Insurance is offered when the dealer shows an ace. It’s a separate bet that the dealer has blackjack, and it usually loses money. Say no.',
      'Surrender, where it’s allowed, gives up half your bet to end a very bad hand, such as 16 against a 10.',
    ],
    practice: { deal: [1, 9, 11, 8], net: 15, steps: [], done: 'A natural! You’re paid $15 at once, without playing on.' },
  },
  {
    title: 'Know the right move',
    text: [
      'For every hand there’s one play that does best over time. Together these are called basic strategy. You don’t need to memorize it all today. Four ideas cover most hands:',
    ],
    list: [
      'Hit 11 or less, since you can’t bust. Double on 10 or 11 when the dealer shows something lower.',
      'With 12 to 16, stand when the dealer shows 2 to 6. Hit when they show 7 or more.',
      'Stand on hard 17 or more.',
      'Always split aces and 8s. Never split 10s or 5s.',
    ],
    quiz: [
      { ask: 'What’s your move?', you: [10, 5], dealer: [5], options: ['Hit', 'Stand', 'Double'], answer: 'Stand', why: 'A 5 is weak for the dealer. Let them take the risk.' },
      { ask: 'And here?', you: [9, 6], dealer: [7], options: ['Hit', 'Stand', 'Split'], answer: 'Hit', why: 'The dealer will usually make 17 or more, so 15 has to improve.' },
      { ask: 'One more.', you: [1, 1], dealer: [9], options: ['Hit', 'Stand', 'Split'], answer: 'Split', why: 'Two hands starting with an ace are far better than a total of 12.' },
    ],
  },
  {
    title: 'A first look at counting',
    optional: true,
    text: [
      'Cards that have been dealt stay out until the next shuffle. When lots of low cards are gone, more tens and aces are left, and that’s good for you. Counting keeps track of this.',
      'With the Hi-Lo system, start at 0. Add 1 for each 2 to 6, subtract 1 for each 10, face card or ace, and ignore 7, 8 and 9. The higher the count, the better for you.',
    ],
    quiz: [
      { ask: 'What’s the count after these cards?', cards: [5, 13, 3], options: ['−1', '0', '+1'], answer: '+1', why: '5 is +1, the king is −1, and 3 is +1.' },
      { ask: 'Start again from 0.', cards: [10, 1, 8, 4], options: ['−1', '0', '+2'], answer: '−1', why: '10 and ace are −1 each, 8 is 0, and 4 is +1.' },
      { ask: 'A longer one, from 0.', cards: [2, 6, 12, 9, 5, 3], options: ['+2', '+3', '+4'], answer: '+3', why: 'Four low cards make +4, the queen takes it to +3, and the 9 is 0.' },
    ],
  },
];
