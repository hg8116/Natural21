/* The counting course, in order. Text only: the drills are matched by id in Counting.jsx. */
export const STEPS = [
  {
    id: 'why', title: 'Why counting works',
    text: [
      'Dealt cards stay out until the shuffle, so what’s left in the shoe keeps changing. Counting tells you when it has changed in your favor.',
      'A shoe rich in tens and aces is good for you. You get more blackjacks, and those pay extra. Your doubles land on better totals. And the dealer, who has to hit 16 or less, busts more often.',
      'A shoe rich in low cards is good for the dealer. You never know the next card. You only know when the odds lean your way, and bet more then.',
    ],
    quiz: [
      { ask: 'Lots of 4s, 5s and 6s have just been dealt. Who does that help?', options: ['You', 'The dealer'], answer: 'You', why: 'Those cards are gone, so the rest of the shoe has more tens and aces.' },
      { ask: 'Why do extra aces help you more than the dealer?', options: ['Only you get paid extra for blackjack', 'Aces go to players first'], answer: 'Only you get paid extra for blackjack', why: 'You’re both as likely to get one, but the dealer’s blackjack wins only your bet.' },
      { ask: 'The shoe is shuffled after every hand. Does counting help?', options: ['Yes', 'No'], answer: 'No', why: 'Every hand starts from a full shoe, so there’s nothing to keep track of.' },
    ],
  },
  {
    id: 'values', title: 'Learn the card values', goal: 20, unit: 'right in a row',
    text: [
      'This course uses Hi-Lo, the most popular system. Every card is worth +1, 0 or −1.',
      'Low cards are +1 because you’re glad to see them go. High cards are −1 because you wanted them to stay.',
    ],
    table: { head: ['Card', 'Count'], rows: [['2, 3, 4, 5, 6', '+1'], ['7, 8, 9', '0'], ['10, J, Q, K, A', '−1']] },
    aside: 'You’re done when you don’t have to think about it. Aim for less than a second a card.',
  },
  {
    id: 'running', title: 'Keep a running count', goal: 3, unit: 'right in a row',
    text: [
      'Start at 0 after every shuffle. Add or subtract each card you see: yours, the other players’ and the dealer’s.',
      'Count in pairs where you can. A low card and a high card cancel out, so a king and a 5 are 0 and you can skip them both.',
      'A full deck always comes back to 0, so you can check yourself with real cards too. A common goal is one deck in about 30 seconds.',
    ],
    aside: 'Start slowly and get it right. Speed comes by itself. Runs of 20 cards or more count toward the goal.',
  },
  {
    id: 'true', title: 'Work out the true count', goal: 8, unit: 'right in a row',
    text: [
      'A running count of +6 means a lot with one deck left and little with five. Divide by the decks left to get the true count, and use that for every decision.',
      'Look at the discard tray to judge how many decks have gone. The nearest half deck is close enough.',
      'Round down to a whole number: 2.7 becomes +2, and −1.5 becomes −2.',
    ],
    table: { head: ['Running count', 'Decks left', 'True count'], rows: [['+6', '6', '+1'], ['+6', '3', '+2'], ['+6', '1', '+6']] },
  },
  {
    id: 'bets', title: 'Bet with the count', goal: 6, unit: 'right in a row',
    text: [
      'With good rules the house starts about half a percent ahead. Each point of true count moves things about half a percent your way. So it’s roughly even at +1, and from +2 you’re ahead.',
      'Bet the minimum until then, and more as the count climbs. This is where nearly all of a counter’s profit comes from.',
    ],
    table: { head: ['True count', 'Bet'], rows: [['+1 or lower', 'Minimum'], ['+2', '2 times'], ['+3', '4 times'], ['+4', '6 times'], ['+5 or higher', '8 times']] },
    aside: 'This is one common pattern, the same one the coach uses. Bigger jumps win more, swing more and get noticed sooner.',
  },
  {
    id: 'plays', title: 'Change a few plays', goal: 10, unit: 'right in a row',
    text: [
      'Basic strategy is right for an average shoe. When the count is high or low, a few close decisions flip. These matter most, so learn them first and play everything else by basic strategy.',
    ],
    plays: true,
  },
  {
    id: 'table', title: 'Put it together at the table',
    text: [
      'Now do it all at once: play each hand, keep the count, and size your next bet. The table can hide the count and ask you for it after each round.',
      'Take it in stages:',
    ],
    list: [
      'Sit alone and deal slowly until your count is right nearly every round.',
      'Work out the true count before each bet.',
      'Add computer players, then speed up the dealing.',
      'Set advice to “On mistakes”, so you get no hints.',
    ],
    aside: 'If you lose the count, don’t guess. Bet the minimum until the next shuffle and start again from 0.',
  },
];
