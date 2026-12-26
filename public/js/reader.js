import { h } from './dom.js';
import { load, save } from './store.js';
import { track } from './tracker.js';
import { sources } from './sources/index.js';

export async function reader(view, sourceId, titleId, chapterId) {
  const source = sources[sourceId];
  const key = `${sourceId}:${titleId}`;
  const title = load('meta', {})[key]?.title || 'Untitled';
  const chapters = await source.chapters(titleId);
  const index = chapters.findIndex((c) => c.id === chapterId);
  if (index < 0) throw new Error('Chapter not found');
  const content = await source.content(titleId, chapterId);
  if (!view.isConnected) return () => {};

  const prefs = { mode: 'scroll', theme: 'dark', size: 19, ...load('prefs', {}) };
  const progress = load('progress', {});
  const saved = progress[key]?.chapter === chapterId ? progress[key].position : 0;
  let position = saved, page = 0;
  const remember = () => {
    const all = load('progress', {});
    all[key] = { chapter: chapterId, position, at: Date.now(), done: [...new Set([...(all[key]?.done || []), ...(position > 0.9 ? [chapterId] : [])])] };
    save('progress', all);
  };

  const go = (i) => { if (chapters[i]) location.replace(`#/read/${sourceId}/${encodeURIComponent(titleId)}/${encodeURIComponent(chapters[i].id)}`); };
  const bar = h('div', { class: 'bar' },
    h('a', { class: 'btn', href: `#/title/${sourceId}/${encodeURIComponent(titleId)}` }, '←'),
    h('small', {}, chapters[index].name));
  const body = h('div', { dir: 'ltr' });
  const foot = h('div', { class: 'foot' },
    index > 0 && h('button', { onclick: () => go(index - 1) }, 'Previous'),
    index < chapters.length - 1 && h('button', { class: 'primary', onclick: () => go(index + 1) }, 'Next chapter'));
  const update = (patch) => { Object.assign(prefs, patch); save('prefs', prefs); draw(); };
  const tools = h('div', {});
  bar.append(tools);

  function draw() {
    body.replaceChildren();
    tools.replaceChildren();
    if (content.type === 'images') {
      const pages = content.pages;
      const paged = prefs.mode !== 'scroll';
      tools.append(h('select', { 'aria-label': 'Reading mode', onchange: (e) => update({ mode: e.target.value }) },
        ...[['scroll', 'Webtoon'], ['rtl', 'Manga ←'], ['ltr', 'Paged →']].map(([v, n]) =>
          h('option', { value: v, selected: prefs.mode === v }, n))));
      if (!paged) {
        body.className = 'pages';
        // Pages up to the resume point load eagerly so the jump lands in the right place.
        const start = Math.round(position * (pages.length - 1));
        body.append(...pages.map((src, i) => h('img', { loading: i <= start ? 'eager' : 'lazy', alt: `Page ${i + 1}`, src })));
      } else {
        page = Math.round(position * (pages.length - 1));
        const img = h('img', { alt: '' });
        const show = (n) => {
          if (n >= pages.length) return go(index + 1);
          if (n < 0) return go(index - 1);
          page = n;
          position = pages.length > 1 ? n / (pages.length - 1) : 1;
          img.src = pages[n];
          img.alt = `Page ${n + 1} of ${pages.length}`;
          if (pages[n + 1]) new Image().src = pages[n + 1];
          remember();
        };
        const forward = prefs.mode === 'rtl' ? -1 : 1;
        img.addEventListener('click', (e) => {
          const x = e.clientX / innerWidth;
          if (x > 0.35 && x < 0.65) return bar.classList.toggle('hide');
          show(page + (x > 0.5 ? forward : -forward));
        });
        body.className = 'pages paged';
        body.turn = (side) => show(page + side * forward);
        body.append(img);
        show(page);
      }
    } else {
      body.className = `text ${prefs.theme}`;
      body.style.fontSize = `${prefs.size}px`;
      tools.append(
        h('button', { 'aria-label': 'Smaller text', onclick: () => update({ size: Math.max(14, prefs.size - 1) }) }, 'A−'),
        h('button', { 'aria-label': 'Larger text', onclick: () => update({ size: Math.min(30, prefs.size + 1) }) }, 'A+'),
        h('button', { 'aria-label': 'Change theme', onclick: () => update({ theme: { dark: 'sepia', sepia: 'light', light: 'dark' }[prefs.theme] }) }, '◐'));
      body.append(
        ...(content.images || []).map((src) => h('img', { src, alt: 'Illustration', style: 'max-width:100%' })),
        ...(content.nodes || content.paragraphs.map((p) => h('p', { dir: 'auto' }, p))));
    }
  }

  view.replaceChildren(bar, body, foot);
  view.style.padding = '0';
  view.style.maxWidth = 'none';
  draw();
  const imagePages = () => content.type === 'images' && prefs.mode === 'scroll';
  scrollTo(0, 0);
  // Webtoons resume by page number (image heights are unknown until loaded); text resumes by scroll ratio.
  if (imagePages()) {
    const target = body.children[Math.round(saved * (content.pages.length - 1))];
    if (saved > 0 && target) target.decode().catch(() => {}).then(() => view.isConnected && target.scrollIntoView());
  } else if (content.type === 'text') {
    requestAnimationFrame(() => scrollTo(0, saved * (document.body.scrollHeight - innerHeight)));
  }

  let lastY = 0, timer;
  const onScroll = () => {
    bar.classList.toggle('hide', scrollY > lastY && scrollY > 80);
    lastY = scrollY;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (content.type === 'images' && prefs.mode !== 'scroll') return;
      const max = document.body.scrollHeight - innerHeight;
      if (imagePages()) {
        const imgs = [...body.children];
        const top = imgs.findIndex((img) => img.getBoundingClientRect().bottom > 60);
        position = scrollY >= max - 100 ? 1 : Math.max(0, top) / Math.max(1, imgs.length - 1);
      } else position = max > 0 ? Math.min(1, scrollY / max) : 1;
      remember();
    }, 250);
  };
  const onKey = (e) => {
    if (prefs.mode !== 'scroll' && content.type === 'images') {
      if (e.key === 'ArrowRight') body.turn(1);
      if (e.key === 'ArrowLeft') body.turn(-1);
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('keydown', onKey);
  remember();
  const stop = track(key, title);
  return () => {
    clearTimeout(timer);
    removeEventListener('scroll', onScroll);
    removeEventListener('keydown', onKey);
    stop();
  };
}
