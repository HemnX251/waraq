// h() builds elements with textContent only, so remote data can never inject markup.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== false) el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

// Rebuild untrusted HTML as plain paragraphs and headings.
export function cleanText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks = doc.body.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre');
  const out = [...blocks]
    .filter((b) => !b.querySelector('p,li'))
    .map((b) => h(/^H/.test(b.tagName) ? 'h2' : 'p', { dir: 'auto' }, b.textContent.trim()))
    .filter((e) => e.textContent);
  return out.length ? out : [h('p', { dir: 'auto' }, doc.body.textContent.trim())];
}
