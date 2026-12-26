import { get, proxied } from './http.js';
import { load } from '../store.js';

const API = 'https://api.mangadex.org';
const pick = (o = {}) => o.en || o.ar || Object.values(o)[0] || '';
const lang = () => load('lang', 'en');

export function toTitle(m) {
  const cover = m.relationships.find((r) => r.type === 'cover_art')?.attributes?.fileName;
  return {
    source: 'mangadex', id: m.id, title: pick(m.attributes.title),
    description: pick(m.attributes.description),
    cover: cover ? proxied(`https://uploads.mangadex.org/covers/${m.id}/${cover}.256.jpg`) : ''
  };
}

export default {
  id: 'mangadex', name: 'MangaDex (manga and manhwa)',
  async search(query) {
    // Licensed titles often stay listed after their chapters are removed, so ask for readable ones only.
    const p = new URLSearchParams({ limit: 30, hasAvailableChapters: 'true' });
    p.append('includes[]', 'cover_art');
    p.append('availableTranslatedLanguage[]', lang());
    ['safe', 'suggestive'].forEach((r) => p.append('contentRating[]', r));
    if (query) p.set('title', query); else p.set('order[latestUploadedChapter]', 'desc');
    return (await get(`${API}/manga?${p}`)).data.map(toTitle);
  },
  async chapters(id) {
    const all = [];
    for (let offset = 0; offset < 10000; offset += 500) {
      const p = new URLSearchParams({ limit: 500, offset, 'order[chapter]': 'asc' });
      p.append('translatedLanguage[]', lang());
      p.append('includes[]', 'scanlation_group');
      ['safe', 'suggestive'].forEach((r) => p.append('contentRating[]', r));
      const res = await get(`${API}/manga/${encodeURIComponent(id)}/feed?${p}`);
      all.push(...res.data);
      if (offset + 500 >= res.total) break;
    }
    // Chapters hosted on an official external site have no pages here.
    return all.filter((c) => !c.attributes.externalUrl && c.attributes.pages > 0).map((c) => ({
      id: c.id,
      name: c.attributes.chapter ? `Chapter ${c.attributes.chapter}` : c.attributes.title || 'Oneshot',
      note: c.relationships.find((r) => r.type === 'scanlation_group')?.attributes?.name || ''
    }));
  },
  async content(_titleId, chapterId) {
    const r = await get(`${API}/at-home/server/${encodeURIComponent(chapterId)}`);
    return { type: 'images', pages: r.chapter.data.map((f) => proxied(`${r.baseUrl}/data/${r.chapter.hash}/${f}`)) };
  }
};
