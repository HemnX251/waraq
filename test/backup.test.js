import test from 'node:test';
import assert from 'node:assert/strict';
import { restore } from '../public/js/backup.js';

const data = { version: 1, library: ['local:a'],
  meta: { 'local:a': { id: 'a', source: 'local', title: 'Book', description: 'Imported file', cover: '' } },
  stats: { total: 100, days: { '2026-01-01': 100 }, titles: { 'local:a': { title: 'Book', ms: 100 } } } };

test('only validated library and stats records are written', () => {
  const values = new Map();
  const storage = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
  for (const bad of [{ version: 2 }, { meta: {} }, { stats: { ...data.stats, total: -1 } }]) {
    assert.throws(() => restore({ ...data, ...bad }, storage), /Invalid/);
  }
  assert.equal(values.size, 0);
  restore(JSON.parse(JSON.stringify(data)), storage);
  for (const k of ['library', 'meta', 'stats']) assert.deepEqual(JSON.parse(values.get('waraq:' + k)), data[k]);
});

test('quota errors roll back earlier writes', () => {
  const values = new Map([['waraq:library', '[]']]);
  assert.throws(() => restore(data, {
    getItem: (k) => values.get(k) ?? null, removeItem: (k) => values.delete(k),
    setItem(k, v) {
      if (k === 'waraq:stats') throw new Error('quota');
      values.set(k, v);
    }
  }), /quota/);
  assert.deepEqual([...values], [['waraq:library', '[]']]);
});
