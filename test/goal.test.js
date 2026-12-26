import test from 'node:test';
import assert from 'node:assert/strict';
import { goalStatus } from '../public/js/goal.js';

test('goals use today’s milliseconds and cap progress at the goal', () => {
  for (const n of [0, -1, 1.5, 1441]) assert.equal(goalStatus(n, 0), null);
  assert.deepEqual(goalStatus(1, 0), { value: 0, max: 60000, reached: false });
  assert.equal(goalStatus(1, 60000).reached, true);
  assert.deepEqual(goalStatus(1, 90000), { value: 60000, max: 60000, reached: true });
});
