import { files } from '../store.js';
import { unzip } from '../zip.js';
import { cleanText } from '../dom.js';

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const IMAGE = /\.(jpe?g|png|webp|gif|avif)$/i;
let urls = [];

async function epubSpine(zip) {
  const xml = async (path) => {
    const entry = zip.get(path);
    if (!entry) throw new Error('This EPUB is damaged');
    return new DOMParser().parseFromString(await (await entry()).text(), 'application/xml');
  };
  const opfPath = (await xml('META-INF/container.xml')).querySelector('rootfile').getAttribute('full-path');
  const opf = await xml(opfPath);
  const items = new Map([...opf.getElementsByTagNameNS('*', 'item')].map((i) => [i.getAttribute('id'), i.getAttribute('href')]));
  return [...opf.getElementsByTagNameNS('*', 'itemref')]
    .map((r) => items.get(r.getAttribute('idref'))).filter(Boolean)
    .map((href) => decodeURIComponent(new URL(href, 'http://z/' + opfPath).pathname.slice(1)));
}

async function openFile(id) {
  const file = await files.get(id);
  if (!file) throw new Error('This file is no longer in your library');
  return { file, zip: await unzip(file.blob) };
}

export default {
  id: 'local', name: 'My files',
  async search(query = '') {
    return (await files.all())
      .filter((f) => f.name.toLowerCase().includes(query.toLowerCase()))
      .map((f) => ({ source: 'local', id: f.id, title: f.name.replace(/\.(epub|cbz)$/i, ''), description: 'Imported file', cover: '' }));
  },
  async chapters(id) {
    const { file, zip } = await openFile(id);
    if (/\.cbz$/i.test(file.name)) return [{ id: '0', name: 'Read', note: '' }];
    return (await epubSpine(zip)).map((_, i) => ({ id: String(i), name: `Section ${i + 1}`, note: '' }));
  },
  async content(id, chapterId) {
    const { file, zip } = await openFile(id);
    urls.forEach(URL.revokeObjectURL);
    urls = [];
    if (/\.cbz$/i.test(file.name)) {
      for (const name of [...zip.keys()].filter((n) => IMAGE.test(n)).sort(natural)) {
        urls.push(URL.createObjectURL(await zip.get(name)()));
      }
      return { type: 'images', pages: urls };
    }
    const path = (await epubSpine(zip))[Number(chapterId)];
    const html = await (await zip.get(path)()).text();
    // Image-based light novel pages (illustrations, covers)
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const sources = [...doc.querySelectorAll('img, image')]
      .map((i) => i.getAttribute('src') || i.getAttribute('xlink:href')).filter(Boolean);
    const images = [];
    for (const src of sources) {
      const entry = zip.get(decodeURIComponent(new URL(src, 'http://z/' + path).pathname.slice(1)));
      if (entry) { const u = URL.createObjectURL(await entry()); urls.push(u); images.push(u); }
    }
    return { type: 'text', images, nodes: cleanText(html) };
  }
};
