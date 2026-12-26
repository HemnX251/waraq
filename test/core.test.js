import test from 'node:test';
import assert from 'node:assert/strict';
import { countable, addTime, format, IDLE_MS } from '../public/js/time.js';
import { splitText } from '../public/js/sources/text.js';
import { isAllowed } from '../server.js';
import { setCatalogs, catalogAuth } from '../catalogs.js';

test('only added catalog origins are reachable', () => {
  setCatalogs([{ url: 'http://192.168.1.5:25600/opds/v1.2/catalog', auth: 'Basic x' }]);
  assert.equal(catalogAuth('http://192.168.1.5:25600/book/1'), 'Basic x');
  assert.equal(catalogAuth('http://192.168.1.5:80/'), undefined);
  assert.equal(catalogAuth('https://example.com/'), undefined);
  setCatalogs([]);
  assert.equal(catalogAuth('http://192.168.1.5:25600/'), undefined);
});

test('time counts only while visible and active', () => {
  const base = { now: 10000, last: 9000, activity: 9500, visible: true };
  assert.equal(countable(base), 1000);
  assert.equal(countable({ ...base, visible: false }), 0);
  assert.equal(countable({ ...base, now: 10000 + IDLE_MS }), 0);
  assert.equal(countable({ ...base, last: 0 }), 0);
});

test('time adds up per title, per day and overall', () => {
  const s = { total: 0, titles: {}, days: {} };
  addTime(s, 'a', 'A', 1000, '2026-01-01');
  addTime(s, 'b', 'B', 2000, '2026-01-01');
  addTime(s, 'a', 'A', 500, '2026-01-02');
  assert.equal(s.titles.a.ms, 1500);
  assert.equal(s.days['2026-01-01'], 3000);
  assert.equal(s.total, 3500);
  assert.equal(format(3_660_000), '1h 1m');
});

test('book text is cleaned and split', () => {
  const raw = 'x\n*** START OF BOOK ***\nOne\nline.\n\nTwo.\n*** END OF BOOK ***\nlegal';
  assert.deepEqual(splitText(raw), [['One line.', 'Two.']]);
  assert.equal(splitText(raw, 3).length, 2);
});

test('proxy only reaches allowed hosts', () => {
  assert.ok(isAllowed('https://api.mangadex.org/manga'));
  assert.ok(isAllowed('https://abc.mangadex.network/data/x'));
  for (const bad of ['http://api.mangadex.org', 'https://localhost', 'https://api.mangadex.org.evil.com',
    'https://user@gutendex.com', 'file:///etc/passwd', '']) assert.equal(isAllowed(bad), false, bad);
});
