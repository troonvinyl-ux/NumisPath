import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Exercise the actual pure TypeScript adapter without browser/backend access.
const source = readFileSync(new URL('../../src/lib/inventoryNative.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { parseCanonicalCounts, projectInventoryRows, inventoryCountsInView } =
  await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
const counts = { total: 5, units: 6, stock: 1, draft: 1, live: 1, sold: 1, archived: 1, live_listings: 1 };
const row = (id = 'coin-1', tab = 'stock') => ({
  item_id: id, specialist_id: 'coins', inventory_tab: tab,
  item: { id, tenant_id: 'tenant-a', canonical_title: 'Test coin', created_at: '2026-12-14' },
  listing: null,
});
const project = rows => projectInventoryRows(rows, 'tenant-a', ['coins']);

test('all three shared inventory adapter exports are callable', () => {
  for (const fn of [parseCanonicalCounts, projectInventoryRows, inventoryCountsInView])
    assert.equal(typeof fn, 'function');
});
test('accepts reconciled canonical counts including revision and status totals', () => {
  const revision = 'a'.repeat(32);
  const parsed = parseCanonicalCounts({ ...counts, revision, status_counts: { identified: 5 } });
  assert.equal(parsed.total, 5);
  assert.equal(parsed.units, 6);
  assert.equal(parsed.liveListings, 1);
  assert.equal(parsed.revision, revision);
});
test('rejects missing, non-numeric, negative, fractional and inconsistent counts', () => {
  for (const value of [null, [], {}, { ...counts, total: 6 }, { ...counts, stock: -1 },
    { ...counts, stock: '1' }, { ...counts, units: 1.5 }, { ...counts, units: Infinity }])
    assert.throws(() => parseCanonicalCounts(value));
});
test('rejects malformed revisions and inconsistent status totals', () => {
  for (const extra of [{ revision: 'invalid' }, { status_counts: [] },
    { status_counts: { identified: 4 } }, { status_counts: { identified: '5' } }])
    assert.throws(() => parseCanonicalCounts({ ...counts, ...extra }));
});
test('preserves item identity, listing and timestamp without mutating the source', () => {
  const original = { ...row(), sort_at: '2026-12-15', listing: {
    id: 'listing-1', item_id: 'coin-1', tenant_id: 'tenant-a',
  } };
  const [entry] = project([original]);
  assert.equal(entry.id, 'coin-1');
  assert.deepEqual(entry.item, original.item);
  assert.notEqual(entry.item, original.item);
  assert.equal(entry.listing.id, 'listing-1');
  assert.equal(entry.sortAt, '2026-12-15');
});
test('rejects duplicate records, other specialists and mismatched identities', () => {
  assert.throws(() => project([row(), row()]));
  for (const invalid of [null, { ...row(), inventory_tab: 'unknown' },
    { ...row(), specialist_id: 'motocross' },
    { ...row(), item: { id: 'another-coin' } },
    { ...row(), item: { id: 'coin-1', tenant_id: 'tenant-b' } },
    { ...row(), listing: {} },
    { ...row(), listing: { id: 'listing-1', item_id: 'another-coin' } },
    { ...row(), listing: { id: 'listing-1', tenant_id: 'tenant-b' } }])
    assert.throws(() => project([invalid]));
});
test('counts each permanent record in exactly one canonical category', () => {
  const tabs = ['stock', 'draft', 'live', 'sold', 'archived'];
  assert.deepEqual(inventoryCountsInView(project(tabs.map((tab, i) => row('coin-' + i, tab)))),
    { stock: 1, draft: 1, live: 1, sold: 1, archived: 1 });
  assert.deepEqual(inventoryCountsInView(project([])),
    { stock: 0, draft: 0, live: 0, sold: 0, archived: 0 });
});
