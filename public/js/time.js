// Pure time-accounting helpers (no DOM), so they can be unit tested.
export const IDLE_MS = 3 * 60 * 1000;

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Count a tick only if the screen is visible, the reader was recently active,
// and the gap is small (a large gap means the device was asleep).
export const countable = ({ now, last, activity, visible }) => {
  const gap = now - last;
  return visible && now - activity < IDLE_MS && gap > 0 && gap < 5000 ? gap : 0;
};

export function addTime(stats, id, title, ms, day = dayKey()) {
  const t = (stats.titles[id] ??= { title, ms: 0 });
  t.title = title;
  t.ms += ms;
  stats.days[day] = (stats.days[day] || 0) + ms;
  stats.total += ms;
  return stats;
}

export function format(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
}
