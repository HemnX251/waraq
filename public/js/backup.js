import { h } from './dom.js';
import { load } from './store.js';

const record = (x) => x && typeof x === 'object' && !Array.isArray(x);
const duration = (x) => Number.isFinite(x) && x >= 0;
const key = (k) => /^(mangadex|gutenberg|local):[^/]+$/.test(k);

export function backup() {
  return { version: 1, library: load('library', []), meta: load('meta', {}),
    stats: load('stats', { total: 0, days: {}, titles: {} }) };
}

export function restore(data, storage = localStorage) {
  const { version, library, meta, stats } = data ?? {};
  if (version !== 1 || !Array.isArray(library) || !record(meta)
    || !library.every((k) => typeof k === 'string' && Object.hasOwn(meta, k))
    || !Object.entries(meta).every(([k, t]) => key(k) && record(t) && typeof t.id === 'string'
      && k === t.source + ':' + t.id && typeof t.title === 'string' && typeof t.description === 'string'
      && (t.cover === '' || (typeof t.cover === 'string' && t.cover.startsWith('/proxy?url='))))
    || !record(stats) || !duration(stats.total) || !record(stats.days) || !record(stats.titles)
    || !Object.entries(stats.days).every(([day, ms]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && duration(ms))
    || !Object.entries(stats.titles).every(([k, t]) => key(k) && record(t)
      && typeof t.title === 'string' && duration(t.ms))) throw new Error('Invalid Waraq backup');

  const previous = [];
  try {
    for (const [name, value] of Object.entries({ library, meta, stats })) {
      const k = 'waraq:' + name;
      const old = storage.getItem(k);
      storage.setItem(k, JSON.stringify(value));
      previous.push([k, old]);
    }
  } catch (error) {
    for (const [k, old] of previous.reverse()) {
      if (old === null) storage.removeItem(k);
      else storage.setItem(k, old);
    }
    throw error;
  }
}

export function backupControls(refresh) {
  const download = () => {
    const href = URL.createObjectURL(new Blob([JSON.stringify(backup())], { type: 'application/json' }));
    h('a', { href, download: 'waraq.json' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };
  const picker = h('input', { type: 'file', hidden: true, accept: '.json', onchange: async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file || !confirm('Replace saved titles, title information and reading time with this backup?')) return;
    try {
      restore(JSON.parse(await file.text()));
      refresh();
    } catch { alert('Could not restore. Check the backup file and available storage.'); }
  } });
  return h('section', {}, h('h2', {}, 'Backup'),
    h('p', {}, 'Includes saved titles, title information and reading time. Book files and reading positions stay on this device.'),
    h('div', { class: 'row' }, h('button', { onclick: download }, 'Export JSON'),
      h('button', { onclick: () => picker.click() }, 'Restore JSON'), picker));
}
