import { h } from './dom.js';
import { load, save, files } from './store.js';
import { sources } from './sources/index.js';
import { getStats } from './tracker.js';
import { format, dayKey } from './time.js';
import { reader } from './reader.js';

const link = (t) => `#/title/${t.source}/${encodeURIComponent(t.id)}`;
const keyOf = (t) => `${t.source}:${t.id}`;
const cover = (t) => t.cover ? h('img', { class: 'cover', src: t.cover, alt: '', loading: 'lazy' }) : h('div', { class: 'cover' }, t.title);
const grid = (list) => h('div', { class: 'grid' }, list.map((t) =>
  h('a', { class: 'card', href: link(t), onclick: () => keep(t) }, cover(t), h('p', { dir: 'auto' }, t.title))));
const keep = (t) => save('meta', { ...load('meta', {}), [keyOf(t)]: t });

import { selectSaved } from './saved.js';

async function library(view) {
  const saved = load('library', []), meta = load('meta', {});
  const recent = Object.entries(load('progress', {})).sort((x, y) => y[1].at - x[1].at)
    .map(([k]) => meta[k]).filter(Boolean).slice(0, 6);
  view.append(h('h1', {}, 'Library'));
  if (recent.length) view.append(h('h2', {}, 'Continue reading'), grid(recent));
  view.append(h('h2', {}, 'Saved'));
  if (saved.length) {
    const titles = saved.map((k) => meta[k]).filter(Boolean);
    const results = h('div', {});
    const refresh = () => {
      const matches = selectSaved(titles, search.value, order.value);
      results.replaceChildren(matches.length ? grid(matches) : h('p', { role: 'status' }, 'No matching titles.'));
    };
    const search = h('input', { type: 'search', dir: 'auto', placeholder: 'Search saved titles',
      'aria-label': 'Search saved titles', oninput: refresh });
    const order = h('select', { 'aria-label': 'Sort saved titles', onchange: refresh },
      h('option', { value: 'saved' }, 'Saved order'), h('option', { value: 'asc' }, 'Title A–Z'),
      h('option', { value: 'desc' }, 'Title Z–A'));
    view.append(h('div', { class: 'row' }, search, order), results);
    refresh();
  } else view.append(h('p', { class: 'muted' }, 'Nothing saved yet. Open Browse to find something.'));

  const picker = h('input', { type: 'file', accept: '.epub,.cbz', multiple: true, hidden: true, onchange: async (e) => {
    try {
      for (const f of e.target.files) await files.put({ id: crypto.randomUUID(), name: f.name, blob: f });
      render();
    } catch { alert('Could not save the file. Your storage may be full.'); }
  } });
  const mine = await sources.local.search();
  view.append(h('h2', {}, 'My files'),
    h('div', { class: 'row' }, h('button', { onclick: () => picker.click() }, 'Import EPUB / CBZ'), picker),
    grid(mine));
}

function browse(view) {
  const results = h('div', {});
  const chosen = load('source', 'mangadex');
  const select = h('select', { 'aria-label': 'Source', onchange: () => { save('source', select.value); run(); } },
    ['mangadex', 'gutenberg'].map((id) => h('option', { value: id, selected: id === chosen }, sources[id].name)));
  const language = h('select', { 'aria-label': 'Language', onchange: () => { save('lang', language.value); run(); } },
    [['en', 'English'], ['ar', 'العربية'], ['es', 'Español'], ['fr', 'Français']].map(([v, n]) =>
      h('option', { value: v, selected: v === load('lang', 'en') }, n)));
  const input = h('input', { type: 'search', placeholder: 'Search titles', dir: 'auto' });
  let latest = 0;
  async function run() {
    const mine = ++latest;
    language.hidden = select.value !== 'mangadex';
    results.replaceChildren(h('p', { class: 'muted' }, 'Loading…'));
    try {
      const list = await sources[select.value].search(input.value.trim());
      if (mine === latest) results.replaceChildren(list.length ? grid(list) : h('p', {}, 'No results.'));
    } catch (e) {
      if (mine === latest) results.replaceChildren(h('p', {}, e.message));
    }
  }
  view.append(h('h1', {}, 'Browse'),
    h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); run(); } }, select, language, input, h('button', { class: 'primary' }, 'Search')),
    results);
  run();
}

async function details(view, sourceId, id) {
  const key = `${sourceId}:${id}`;
  const t = load('meta', {})[key] || (sourceId === 'local' && (await sources.local.search()).find((x) => x.id === id));
  if (!t) throw new Error('Open this title from Browse first.');
  keep(t);
  const progress = load('progress', {})[key];
  const chapterLink = (c) => `#/read/${sourceId}/${encodeURIComponent(id)}/${encodeURIComponent(c.id)}`;
  const toggle = h('button', { onclick: () => {
    const lib = load('library', []);
    save('library', lib.includes(key) ? lib.filter((k) => k !== key) : [...lib, key]);
    label();
  } });
  const label = () => { toggle.textContent = load('library', []).includes(key) ? '★ Saved' : '☆ Save'; };
  label();
  const actions = h('div', { class: 'row' }, toggle);
  if (sourceId === 'local') actions.append(h('button', { onclick: async () => {
    if (!confirm('Remove this file? Your reading time is kept.')) return;
    await files.remove(id);
    save('library', load('library', []).filter((k) => k !== key));
    for (const name of ['meta', 'progress']) { const all = load(name, {}); delete all[key]; save(name, all); }
    location.hash = '#/library';
  } }, 'Remove'));
  const list = h('div', { class: 'list' }, h('p', { class: 'muted' }, 'Loading chapters…'));
  view.append(h('div', { class: 'hero' }, cover(t), h('div', {},
    h('h1', { dir: 'auto' }, t.title),
    h('p', { class: 'muted' }, `Time spent: ${format(getStats().titles[key]?.ms || 0)}`),
    actions)),
    h('p', { dir: 'auto' }, (t.description || '').slice(0, 600)), h('h2', {}, 'Chapters'), list);
  const chapters = await sources[sourceId].chapters(id);
  const resume = chapters.find((c) => c.id === progress?.chapter) || chapters[0];
  if (resume) actions.prepend(h('a', { class: 'btn primary', href: chapterLink(resume) }, progress ? 'Continue' : 'Start reading'));
  list.replaceChildren(...(chapters.length ? chapters.map((c) =>
    h('a', { href: chapterLink(c), class: progress?.done?.includes(c.id) ? 'read' : '' }, h('span', {}, c.name), h('small', {}, c.note)))
    : [h('p', {}, 'No readable chapters in this language.')]));
}

function stats(view) {
  const s = getStats();
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return d; });
  const week = days.reduce((sum, d) => sum + (s.days[dayKey(d)] || 0), 0);
  const titles = Object.entries(s.titles).sort((a, b) => b[1].ms - a[1].ms);
  const meta = load('meta', {});
  view.append(h('h1', {}, 'Reading time'),
    h('div', { class: 'stats' }, [['Today', s.days[dayKey()] || 0], ['Last 7 days', week], ['All time', s.total]].map(([n, v]) =>
      h('div', { class: 'stat' }, h('small', {}, n), h('b', {}, format(v))))),
    h('h2', {}, 'By title'),
    titles.length ? h('div', { class: 'list' }, titles.map(([k, v]) =>
      h('a', { href: meta[k] ? link(meta[k]) : '#/stats' }, h('span', { dir: 'auto' }, v.title), h('small', {}, format(v.ms)))))
      : h('p', { class: 'muted' }, 'Start reading and your time appears here.'));
}

const pages = { library, browse, stats, title: details, read: reader };
let cleanup = () => {}, turn = 0;

async function render() {
  const mine = ++turn;
  cleanup();
  cleanup = () => {};
  const [name = 'library', ...args] = location.hash.slice(2).split('/').filter(Boolean).map(decodeURIComponent);
  const view = h('main', { id: 'view' });
  document.getElementById('view').replaceWith(view);
  document.body.classList.toggle('reading', name === 'read');
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.hash === `#/${name}`));
  if (name !== 'read') scrollTo(0, 0);
  else view.append(h('p', {}, 'Loading…'));
  try {
    const done = await (pages[name] || library)(view, ...args);
    if (typeof done === 'function') { if (mine === turn) cleanup = done; else done(); }
  } catch (e) {
    if (mine === turn) view.replaceChildren(h('p', {}, e.message), h('a', { class: 'btn', href: '#/library' }, 'Back to library'));
  }
}

addEventListener('hashchange', render);
render();
// The Android app already has every file on the device, so it needs no service worker.
if ('serviceWorker' in navigator && location.hostname !== 'appassets.androidplatform.net') navigator.serviceWorker.register('/sw.js');
