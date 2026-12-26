// Hosts of the catalogs the user added, with their optional sign-in.
const catalogs = new Map(); // origin -> Authorization header or ''

export function setCatalogs(list) {
  catalogs.clear();
  for (const c of Array.isArray(list) ? list : []) {
    try {
      const u = new URL(c.url);
      if (u.protocol === 'http:' || u.protocol === 'https:') catalogs.set(u.origin, String(c.auth || ''));
    } catch { /* skip bad entries */ }
  }
}
export const catalogAuth = (raw) => {
  try { const u = new URL(raw); return u.username ? undefined : catalogs.get(u.origin); } catch { return undefined; }
};
