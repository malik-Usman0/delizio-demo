import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initial,
  quote,
  place,
  transition,
  editCatalog,
} from '../supabase/functions/_shared/menu.mjs';
const wrap = (size, extra, qty = 1) => ({
  qty,
  id: 'of1',
  picks: { format: 'rollo', size, meat: extra },
});
test('the offer price applies once per unit with choices on the ticket', () => {
  const c = initial(true);
  for (const [size, extra, cents] of [
    ['normal', '', 700],
    ['xxl', '', 800],
    ['xxl', 'solo', 900],
  ])
    assert.equal(quote(c, wrap(size, extra, 2)).total, 2 * cents);
  const lines = [
    quote(c, wrap('xxl', 'solo')),
    ...['of2', 'sample'].map((id) => quote(c, { id, qty: 1, picks: {} })),
  ];
  const o = place(c, { lines, mode: 'mesa', table: '04' });
  assert.equal(o.total, 2100);
  assert.deepEqual(
    o.lines[0].choices.map((v) => v.label),
    ['Rollo', 'XXL', 'Solo carne'],
  );
  assert.throws(() =>
    place(c, { lines: [{ ...lines[0], unit: 1 }], mode: 'mesa', table: '04' }),
  );
  assert.throws(() => place(c, { lines, mode: 'mesa', table: '99' }));
});
test('pending deals, missing choices and unpriced drafts stay out of checkout', () => {
  const c = initial(true);
  for (const id of ['of1', 'of3', 'of7', 'of8', 'pizza0'])
    assert.throws(() => quote(c, { id, qty: 1, picks: {} }));
  assert.throws(() =>
    editCatalog(c, { version: 1, action: 'publish', product: c.drafts[0] }),
  );
  assert.equal(
    initial(false).products.some((p) => p.sample),
    false,
  );
});
test('a later price revision preserves sold orders and requires fresh review', () => {
  const c = initial(true),
    line = quote(c, wrap('xxl', 'solo')),
    input = { mode: 'recogida', alias: 'Prueba', lines: [line] };
  const order = place(c, input);
  const updated = editCatalog(c, {
    version: 1,
    action: 'publish',
    product: { ...c.products[0], price: 900 },
  });
  assert.throws(() => place(updated, input));
  assert.equal(order.total, 900);
  assert.throws(() => editCatalog(updated, { version: 1, action: 'open' }));
});
test('duplicate state updates and unauthorised transitions fail', () => {
  const o = { status: 'Recibido', events: [] },
    cmd = { expected: 'Recibido', action: 'advance' };
  assert.throws(() => transition(o, cmd, 'kitchen'));
  const accepted = transition(o, cmd, 'counter', 'counter-1');
  assert.throws(() => transition(accepted, cmd, 'counter'));
  assert.throws(() => transition(o, { ...cmd, action: 'cancel' }, 'owner'));
});
