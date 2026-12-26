import { get, proxied } from './http.js';
import { splitText } from './text.js';

const cache = new Map();

export function toTitle(b) {
  const cover = b.formats['image/jpeg'];
  return {
    source: 'gutenberg', id: String(b.id), title: b.title,
    description: b.authors.map((a) => a.name).join(', '),
    cover: cover ? proxied(cover) : ''
  };
}

async function parts(id) {
  if (!cache.has(id)) {
    const book = await get(`https://gutendex.com/books/${encodeURIComponent(id)}`);
    const url = Object.entries(book.formats).find(([k]) => k.startsWith('text/plain'))?.[1];
    if (!url) throw new Error('This book has no plain-text edition');
    cache.set(id, splitText(await get(url, 'text')));
  }
  return cache.get(id);
}

export default {
  id: 'gutenberg', name: 'Project Gutenberg (classic novels)',
  async search(query) {
    const p = new URLSearchParams(query ? { search: query } : {});
    return (await get(`https://gutendex.com/books/?${p}`)).results.map(toTitle);
  },
  async chapters(id) {
    return (await parts(id)).map((_, i) => ({ id: String(i), name: `Part ${i + 1}`, note: '' }));
  },
  async content(id, chapterId) {
    return { type: 'text', paragraphs: (await parts(id))[Number(chapterId)] };
  }
};
