/* Screens live in the address after #, so the phone's back button works. */
import { useSyncExternalStore } from 'react';

const read = () => window.location.hash.replace(/^#\/?/, '');
const subscribe = (fn) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};
export const useRoute = () => useSyncExternalStore(subscribe, read);
