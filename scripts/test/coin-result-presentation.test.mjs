import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/lib/coinResultPresentation.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { canAutoValue } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

 test('exports the helper used by the live identification flow', () => {
  const identify = readFileSync(new URL('../../src/pages/Identify.tsx', import.meta.url), 'utf8');
  assert.match(identify, /import\s*\{\s*canAutoValue\s*\}\s*from\s*['"]@\/lib\/coinResultPresentation['"]/);
  assert.equal(typeof canAutoValue, 'function');
});

test('automatically researches clearly attributed coin candidates', () => {
  assert.equal(canAutoValue({ title: 'Victoria silver shilling', confidence: 0.85 }), true);
  assert.equal(canAutoValue({ canonicalTitle: 'Roman denarius', confidence: 1 }), true);
  assert.equal(canAutoValue({ denomination: 'Sovereign', confidence: 0.95 }), true);
});

test('does not automatically value missing, unnamed or provisional candidates', () => {
  assert.equal(canAutoValue(), false);
  assert.equal(canAutoValue({}), false);
  assert.equal(canAutoValue({ title: '  ', confidence: 1 }), false);
  assert.equal(canAutoValue({ title: 'Unattributed coin', confidence: 1 }), false);
  for (const confidence of [undefined, '0.95', NaN, Infinity, -1, 0.84, 1.1]) {
    assert.equal(canAutoValue({ title: 'Roman denarius', confidence }), false);
  }
});

test('does not automatically research seller references or conflicting evidence', () => {
  const candidate = { title: 'Roman denarius', confidence: 0.95 };
  assert.equal(canAutoValue({ ...candidate, _numista_reference_source: 'seller_reference' }), false);
  assert.equal(canAutoValue({ ...candidate, warnings: ['Date uncertain'] }), false);
  assert.equal(canAutoValue({ ...candidate, contradictions: ['Metal conflicts with attribution'] }), false);
  assert.equal(canAutoValue({ ...candidate, missingInformation: ['Reverse inscription needed'] }), false);
  assert.equal(canAutoValue({ ...candidate, warnings: [] }), true);
});
