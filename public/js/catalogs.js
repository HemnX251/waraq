import { h } from './dom.js';
import { load, save, files } from './store.js';
import { get, proxied } from './sources/http.js';
import { parseFeed } from './opds.js';

// Tell the proxy (the Android app or server.js) which catalog hosts the user added.
export async function register() {
  const list = load('catalogs', []);
  if (window.WaraqNative) return window.WaraqNative.setCatalogs(JSON.stringify(list));
  const r = await fetch('/catalogs', { method: 'POST', headers: { 'X-Waraq': '1' }, body: JSON.stringify(list) });
  if (!r.ok) throw new Error('Catalogs can only be used on the computer running Waraq');
}

async function download(entry) {
  const id = 'opds:' + entry.file.url;
  if (!(await files.get(id))) {
    const blob = await get(entry.file.url, 'blob');
    await files.put({ id, name: `${entry.title}.${entry.file.ext}`, blob });
  }
  location.hash = `#/title/local/${encodeURIComponent(id)}`;
}

function add(view) {
  const url = h('input', { type: 'url', placeholder: 'Paste your OPDS link', required: true });
  const user = h('input', { placeholder: 'Username (optional)', autocomplete: 'off' });
  const pass = h('input', { type: 'password', placeholder: 'Password (optional)', autocomplete: 'off' });
  const message = h('p', { class: 'muted' });
  view.append(h('form', { class: 'row', onsubmit: async (e) => {
    e.preventDefault();
    message.textContent = 'Checking…';
    const before = load('catalogs', []);
    const auth = user.value ? 'Basic ' + btoa(String.fromCharCode(...new TextEncoder().encode(`${user.value}:${pass.value}`))) : '';
    const entry = { url: url.value.trim(), auth };
    try {
      save('catalogs', [...before.filter((c) => c.url !== entry.url), entry]);
      await register();
      entry.name = parseFeed(await get(entry.url, 'text'), entry.url).title || new URL(entry.url).host;
      save('catalogs', [...before.filter((c) => c.url !== entry.url), entry]);
      location.reload();
    } catch (err) {
      save('catalogs', before);
      await register().catch(() => {});
      message.textContent = err.message;
    }
  } }, url, user, pass, h('button', { class: 'primary' }, 'Add catalog')), message);
}

export async function catalogs(view, feedUrl) {
  view.append(h('h1', {}, 'My catalogs'));
  if (!feedUrl) {
    add(view);
    view.append(h('div', { class: 'list' }, load('catalogs', []).map((c) => h('div', { class: 'row' },
      h('a', { class: 'btn', href: `#/catalogs/${encodeURIComponent(c.url)}` }, c.name || c.url),
      h('button', { onclick: async () => {
        save('catalogs', load('catalogs', []).filter((x) => x.url !== c.url));
        await register().catch(() => {});
        location.reload();
      } }, 'Remove')))));
    return;
  }
  const status = h('p', { class: 'muted' }, 'Loading…');
  view.append(h('a', { class: 'btn', href: '#/catalogs' }, '← All catalogs'), status);
  await register();
  const feed = parseFeed(await get(feedUrl, 'text'), feedUrl);
  const open = (url) => `#/catalogs/${encodeURIComponent(url)}`;
  status.textContent = feed.entries.length ? feed.title : 'This folder is empty.';
  view.append(h('div', { class: 'list' }, feed.entries.map((e) => {
    const label = [e.cover && h('img', { src: proxied(e.cover), alt: '', loading: 'lazy', style: 'width:44px;border-radius:6px' }),
      h('span', { dir: 'auto', style: 'flex:1' }, e.title)];
    if (e.folder) return h('a', { href: open(e.folder) }, label, h('small', {}, '›'));
    const button = h('button', { disabled: !e.file, onclick: async () => {
      button.disabled = true;
      button.textContent = 'Downloading…';
      try { await download(e); } catch (err) { button.disabled = false; button.textContent = 'Retry'; alert(err.message); }
    } }, e.file ? 'Read' : e.unsupported ? 'Unsupported format' : 'Unavailable');
    return h('div', { class: 'row' }, label, button);
  })));
  if (feed.next) view.append(h('div', { class: 'foot' }, h('a', { class: 'btn', href: open(feed.next) }, 'Next page')));
}
