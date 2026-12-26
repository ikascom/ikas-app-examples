import { readJobResult, readJobStatusChecked, requestJobChecked } from './first-job/client.mjs';
import { basketsFor } from './pairs.mts';

const line = (id: string, name: string, quantity = 1) => ({
  id,
  quantity,
  variant: { id: name, name },
});

const response = (id: string, ...orderLineItems: ReturnType<typeof line>[]) => ({
  isSuccess: true,
  data: { listOrder: { data: [{ id, orderLineItems }] } },
});

// A duplicate line and multiple units must still count as one order.
const baskets = basketsFor(
  ['one', 'two', 'three'],
  [
    response('one', line('1', 'cup', 3), line('2', 'tea'), line('3', 'cup')),
    response('two', line('4', 'tea'), line('5', 'cup')),
    response('three', line('6', 'cup'), line('7', 'coffee')),
  ],
);

const mode = process.argv[2];
if (mode !== 'save' && mode !== 'read') throw new Error('Choose save or read.');

const id = 'pairs-demo';
const bytes = new TextEncoder().encode(JSON.stringify(baskets));
const reply = mode === 'save' ? await requestJobChecked(id, bytes) : await readJobStatusChecked(id, bytes);
if (!reply.ok) {
  throw new Error(`Request ${reply.outcome}. Stop and verify the original queue and input.`);
}

if (reply.receipt.status === 'pending') {
  console.log('pending');
} else {
  const result = await readJobResult(reply.receipt);
  if (!result.ok) throw new Error('Could not read the saved report.');
  console.log(JSON.stringify(result.value));
}
