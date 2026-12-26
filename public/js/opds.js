// Minimal OPDS 1.x (Atom) feed reader.
const attr = (el, name) => el.getAttribute(name) || '';
const FORMATS = [[/epub/i, 'epub'], [/cbz|comicbook\+zip|x-zip|application\/zip/i, 'cbz']];

export function parseFeed(xml, base) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'feed') {
    throw new Error('This link is not an OPDS catalog');
  }
  const abs = (href) => new URL(href, base).href;
  const kids = (el, name) => [...el.children].filter((c) => c.localName === name);
  const text = (el, name) => kids(el, name)[0]?.textContent.trim() || '';
  const entries = kids(doc.documentElement, 'entry').map((e) => {
    const links = kids(e, 'link');
    const image = links.find((l) => attr(l, 'rel').includes('opds-spec.org/image'));
    const files = links.filter((l) => attr(l, 'rel').startsWith('http://opds-spec.org/acquisition'))
      .map((l) => ({ url: abs(attr(l, 'href')), ext: FORMATS.find(([re]) => re.test(attr(l, 'type')))?.[1] }));
    const folder = links.find((l) => attr(l, 'type').includes('application/atom+xml'));
    return {
      title: text(e, 'title') || 'Untitled',
      cover: image ? abs(attr(image, 'href')) : '',
      file: files.find((f) => f.ext),
      unsupported: files.length > 0 && !files.some((f) => f.ext),
      folder: !files.length && folder ? abs(attr(folder, 'href')) : ''
    };
  });
  const next = kids(doc.documentElement, 'link').find((l) => attr(l, 'rel') === 'next');
  return { title: text(doc.documentElement, 'title'), entries, next: next ? abs(attr(next, 'href')) : '' };
}
