/**
 * The short videos in the "Blackjack Basics" YouTube playlist, shown on the Videos page of Learn to play.
 * To add a video once it's on YouTube: add its line here with the video's id and a thumbnail in
 * src/assets/videos. The thumbnails live in the app, so nothing loads from YouTube until play.
 */
import v02 from '../assets/videos/02.webp';
import v03 from '../assets/videos/03.webp';
import v04 from '../assets/videos/04.webp';
import v05 from '../assets/videos/05.webp';
import v06 from '../assets/videos/06.webp';
import v07 from '../assets/videos/07.webp';
import v08 from '../assets/videos/08.webp';
import v09 from '../assets/videos/09.webp';
import v10 from '../assets/videos/10.webp';
import v11 from '../assets/videos/11.webp';
import v12 from '../assets/videos/12.webp';
import v13 from '../assets/videos/13.webp';
import v14 from '../assets/videos/14.webp';
import v15 from '../assets/videos/15.webp';
import v16 from '../assets/videos/16.webp';
import v17 from '../assets/videos/17.webp';
import v18 from '../assets/videos/18.webp';

export const PLANNED = 17; // videos made; the rest are still to be uploaded
export const PLAYLIST = 'https://www.youtube.com/playlist?list=PLEl5yLoarsYg';

// In playlist order. lesson: the lesson (1 to 9) each video goes with; null for none. Not shown on the page.
export const VIDEOS = [
  { id: '02', yt: 'XPhS5nikYA4', title: 'How to play in 60 seconds', secs: 58, lesson: 1, thumb: v02 },
  { id: '03', yt: '15RRVK4zkz0', title: 'Count your hand: soft and hard', secs: 59, lesson: 2, thumb: v03 },
  { id: '04', yt: 'R-k0Zd31fvc', title: 'The dealer’s rule', secs: 49, lesson: 4, thumb: v04 },
  { id: '05', yt: 'qSPcoFKIwAM', title: 'What a natural is, and why 3 to 2 matters', secs: 42, lesson: 7, thumb: v05 },
  { id: '06', yt: 'OyVXB9FRbOI', title: 'Hit or stand', secs: 53, lesson: 3, thumb: v06 },
  { id: '07', yt: 'Qz1buBNkxig', title: 'When to double down', secs: 44, lesson: 5, thumb: v07 },
  { id: '08', yt: 'znfB9YgIjHk', title: 'When to split pairs', secs: 54, lesson: 6, thumb: v08 },
  { id: '09', yt: 'CwTdM1-YbY0', title: 'Surrender and insurance', secs: 54, lesson: 7, thumb: v09 },
  { id: '10', yt: 'MuUqo7qibUs', title: 'The four ideas behind basic strategy', secs: 57, lesson: 8, thumb: v10 },
  { id: '11', yt: 'r_JXOZLuZDE', title: 'How to read a strategy chart', secs: 47, lesson: 8, thumb: v11 },
  { id: '12', yt: 'uo2Rp7JdiyQ', title: 'Memorize the chart in four sets', secs: 47, lesson: 8, thumb: v12 },
  { id: '13', yt: 'V7IRYoKmaso', title: 'How card counting works', secs: 46, lesson: 9, thumb: v13 },
  { id: '14', yt: 'bGnaDbFGLdY', title: 'Hi-Lo card values', secs: 45, lesson: 9, thumb: v14 },
  { id: '15', yt: 'cR7JfQW9ZU4', title: 'Running count and true count', secs: 49, lesson: 9, thumb: v15 },
  { id: '16', yt: '3inbtezM3y4', title: 'Can counting really beat the casino?', secs: 48, lesson: 9, thumb: v16 },
  { id: '17', yt: 'yUGYMx1udXs', title: 'Why 6 to 5 tables cost you', secs: 45, lesson: 7, thumb: v17 },
  { id: '18', yt: 'mMfXF5qPj_A', title: 'Practice with the coach', secs: 45, lesson: null, thumb: v18 },
];

// The Videos page shows them in the series' own sections, in playlist order, and Next follows the same order.
export const SERIES = [
  { title: 'Welcome to the Table', ids: ['02'] },
  { title: 'Know Your Cards', ids: ['03', '04', '05'] },
  { title: 'Make Your Move', ids: ['06', '07', '08', '09'] },
  { title: 'Play It Smart', ids: ['10', '11', '12'] },
  { title: 'Count Like a Pro', ids: ['13', '14', '15', '16'] },
  { title: 'Beat the House Edge', ids: ['17', '18'] },
].map((s) => ({ ...s, videos: s.ids.map((id) => VIDEOS.find((v) => v.id === id)).filter(Boolean) }))
  .filter((s) => s.videos.length);

// Every video, in the page's order. A video left out of SERIES still shows, at the end.
export const ORDERED = [...SERIES.flatMap((s) => s.videos), ...VIDEOS.filter((v) => !SERIES.some((s) => s.ids.includes(v.id)))];

export const length = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
export const spoken = (secs) => (secs < 60 ? `${secs} seconds` : `${Math.floor(secs / 60)} min ${secs % 60} s`);

// The words are already in the picture, so YouTube's own captions are turned off (cc_load_policy=0,
// and again through the player API once it's ready, which also covers muted autoplay).
export const embed = (yt, origin) => `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&playsinline=1&cc_load_policy=0&enablejsapi=1${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`;
