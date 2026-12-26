import { load, save } from './store.js';
import { countable, addTime } from './time.js';

export const getStats = () => load('stats', { total: 0, titles: {}, days: {} });

// Starts timing one title and returns a stop() function.
export function track(id, title) {
  let last = Date.now(), activity = last;
  const tick = () => {
    const now = Date.now();
    const ms = countable({ now, last, activity, visible: document.visibilityState === 'visible' });
    last = now;
    if (ms) save('stats', addTime(getStats(), id, title, ms));
  };
  const poke = () => { activity = Date.now(); };
  const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'wheel'];
  events.forEach((e) => addEventListener(e, poke, { passive: true }));
  document.addEventListener('visibilitychange', tick);
  addEventListener('pagehide', tick);
  const timer = setInterval(tick, 1000);
  return () => {
    tick();
    clearInterval(timer);
    events.forEach((e) => removeEventListener(e, poke));
    document.removeEventListener('visibilitychange', tick);
    removeEventListener('pagehide', tick);
  };
}
