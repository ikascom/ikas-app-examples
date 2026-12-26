import assert from 'node:assert/strict';
import { test } from 'node:test';
import { basketsFor, frequentPairs } from './pairs.mts';

function response(id: string, ...ids: string[]) {
  const order = {
    id,
    orderLineItems: ids.map((variant, index) => ({
      id: String(index),
      quantity: 2,
      variant: { id: variant, name: variant },
    })),
  };
  return { isSuccess: true, data: { listOrder: { data: [order] } } };
}

test('each order counts once and only variant IDs reach the worker', () => {
  const first = response('one', 'tea', 'cup', 'cup');
  const second = response('two', 'cup', 'tea', 'pot');
  const snapshot = basketsFor(['two', 'one'], [second, first]);
  assert.deepEqual(snapshot, [
    ['cup', 'tea'],
    ['cup', 'pot', 'tea'],
  ]);
  assert.deepEqual(frequentPairs(snapshot), [{ variants: ['cup', 'tea'], orders: 2 }]);
});

test('an incomplete or repeated selection cannot produce a report', () => {
  const first = response('one', 'cup');
  assert.throws(() => basketsFor(['one', 'two'], [first]));
  assert.throws(() => basketsFor(['one', 'one'], [first, first]));
  assert.throws(() => basketsFor(['two'], [first]));
  assert.throws(() => basketsFor(['one'], [response('one', '')]));
});

test('failed, empty, ambiguous and swapped order lookups reject the whole report', () => {
  const first = response('one', 'tea');
  const second = response('two', 'tea');
  const rows = first.data.listOrder.data;
  assert.throws(() => basketsFor(['one'], [{ ...first, isSuccess: false }]));
  assert.throws(() => basketsFor(['one'], [{ ...first, partial: true }]));
  assert.throws(() => basketsFor(['one'], [{ isSuccess: true, data: {} }]));
  assert.throws(() => basketsFor(['one'], [{ ...first, data: { listOrder: { data: [] } } }]));
  const duplicate = { ...first, data: { listOrder: { data: [...rows, ...rows] } } };
  assert.throws(() => basketsFor(['one'], [duplicate]));
  assert.throws(() => basketsFor(['one', 'two'], [second, first]));
});

test('the worker limit applies to UTF-8 bytes after deduplication', () => {
  const id = 'é'.repeat(131069);
  assert.deepEqual(basketsFor(['one'], [response('one', id, id)]), [[id]]);
  assert.throws(() => basketsFor(['one'], [response('one', id + 'x')]), /256 KiB/);
});
