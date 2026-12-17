import { useEffect } from 'react';
import { useRoute } from './state/route.js';
import Menu from './screens/Menu.jsx';
import Table from './screens/Table.jsx';
import Tutorial from './screens/Tutorial.jsx';
import Counting from './screens/Counting.jsx';
import Strategy from './screens/Strategy.jsx';
import Terms from './screens/Terms.jsx';

const TITLES = { play: 'Table', learn: 'Learn to play', strategy: 'Basic strategy', counting: 'Card counting', terms: 'Blackjack terms' };

export default function App() {
  const [screen, detail] = useRoute().split('/');
  useEffect(() => {
    document.title = TITLES[screen] ? `${TITLES[screen]} - Natural 21` : 'Natural 21';
    window.scrollTo(0, 0);
  }, [screen]);
  if (screen === 'play') return <Table />;
  if (screen === 'learn') return <Tutorial start={detail} />;
  if (screen === 'strategy') return <Strategy setId={detail} />;
  if (screen === 'counting') return <Counting stepId={detail} />;
  if (screen === 'terms') return <Terms />;
  return <Menu />;
}
