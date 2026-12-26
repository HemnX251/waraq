import test from 'node:test';
import assert from 'node:assert/strict';
import { files } from '../public/js/store.js';
import { unzip } from '../public/js/zip.js';
import local from '../public/js/sources/local.js';

// Tiny stored ZIPs with text markers instead of image bytes.
const comic = new Blob([Buffer.from('UEsDBBQAAAAAADazml0jyjkeAwAAAAMAAAAGAAAAMTAuanBndGVuUEsDBBQAAAAAADazml1misoRAwAAAAMAAAAFAAAAMi5QTkd0d29QSwMEFAAAAAAANrOaXeLWiA0GAAAABgAAAAgAAABub3RlLnR4dGlnbm9yZVBLAQIUABQAAAAAADazml0jyjkeAwAAAAMAAAAGAAAAAAAAAAAAAACAAQAAAAAxMC5qcGdQSwECFAAUAAAAAAA2s5pdZorKEQMAAAADAAAABQAAAAAAAAAAAAAAgAEnAAAAMi5QTkdQSwECFAAUAAAAAAA2s5pd4taIDQYAAAAGAAAACAAAAAAAAAAAAAAAgAFNAAAAbm90ZS50eHRQSwUGAAAAAAMAAwCdAAAAeQAAAAAA', 'base64')]);
const book = new Blob([Buffer.from('UEsDBBQAAAAAADazml36YZq1UgAAAFIAAAAWAAAATUVUQS1JTkYvY29udGFpbmVyLnhtbDxjb250YWluZXI+PHJvb3RmaWxlcz48cm9vdGZpbGUgZnVsbC1wYXRoPSJPUFMvYm9vay5vcGYiLz48L3Jvb3RmaWxlcz48L2NvbnRhaW5lcj5QSwMEFAAAAAAANrOaXT6VCkFoAAAAaAAAAAwAAABPUFMvYm9vay5vcGY8cGFja2FnZT48bWFuaWZlc3Q+PGl0ZW0gaWQ9ImEiIGhyZWY9ImEueGh0bWwiLz48L21hbmlmZXN0PjxzcGluZT48aXRlbXJlZiBpZHJlZj0iYSIvPjwvc3BpbmU+PC9wYWNrYWdlPlBLAwQUAAAAAAA2s5pd53lfUAwAAAAMAAAACwAAAE9QUy9hLnhodG1sPHA+SGVsbG88L3A+UEsBAhQAFAAAAAAANrOaXfphmrVSAAAAUgAAABYAAAAAAAAAAAAAAIABAAAAAE1FVEEtSU5GL2NvbnRhaW5lci54bWxQSwECFAAUAAAAAAA2s5pdPpUKQWgAAABoAAAADAAAAAAAAAAAAAAAgAGGAAAAT1BTL2Jvb2sub3BmUEsBAhQAFAAAAAAANrOaXed5X1AMAAAADAAAAAsAAAAAAAAAAAAAAIABGAEAAE9QUy9hLnhodG1sUEsFBgAAAAADAAMAtwAAAE0BAAAAAA==', 'base64')]);

function provide(t, name, blob) {
  const get = files.get;
  files.get = async () => ({ name, blob });
  t.after(() => { files.get = get; });
}

test('CBZ filters non-images and orders page 2 before page 10', async (t) => {
  provide(t, 'comic.CBZ', comic);
  assert.equal((await local.chapters('id')).length, 1);
  const { pages } = await local.content('id', '0');
  t.after(() => pages.forEach((url) => URL.revokeObjectURL(url)));
  assert.deepEqual(await Promise.all(pages.map(async (url) => (await fetch(url)).text())), ['two', 'ten']);
});

test('EPUB container and package entries can be read by path', async () => {
  const zip = await unzip(book);
  assert.match(await (await zip.get('META-INF/container.xml')()).text(), /OPS\/book.opf/);
  assert.match(await (await zip.get('OPS/book.opf')()).text(), /itemref/);
});

test('rejects an EPUB missing its container and invalid ZIP data', async (t) => {
  provide(t, 'broken.epub', comic);
  await assert.rejects(local.chapters('id'), /EPUB is damaged/);
  await assert.rejects(unzip(new Blob(['bad'])), /valid ZIP/);
});
