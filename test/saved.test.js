import test from 'node:test';
import assert from 'node:assert/strict';
import { selectSaved } from '../public/js/saved.js';

test('search and natural sort leave the original saved order intact', () => {
  const titles = ['Book 10', 'Apple', 'Book 2'].map((title) => ({ title }));
  assert.deepEqual(selectSaved(titles, ' BOOK ', 'asc'), [titles[2], titles[0]]);
  assert.deepEqual(selectSaved(titles, '', 'desc'), [titles[0], titles[2], titles[1]]);
  assert.deepEqual(selectSaved(titles, '', 'saved'), titles);
  assert.deepEqual(selectSaved(titles, 'none', 'asc'), []);
});
