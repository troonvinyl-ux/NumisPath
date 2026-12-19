import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../../src/lib/coinResultPresentation.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { canAutoValue, marketSummary, friendlyCoinError } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('live identification and candidate changes use the same valuation request as the manual action', () => {
  const identify = readFileSync(new URL('../../src/pages/Identify.tsx', import.meta.url), 'utf8');
  assert.match(identify, /import\s*\{\s*canAutoValue\s*\}\s*from\s*['"]@\/lib\/coinResultPresentation['"]/);
  assert.match(identify, /if\(canAutoValue\(identified.candidates\[0\]\)\)void requestValue/);
  assert.match(identify, /if\(canAutoValue\(result.candidates\[i\]\)\)void requestValue/);
  assert.match(identify, /void requestValue\(attempt.current.scope,candidate,result.specialistId\)/);
});
test('automatically researches named candidates, including provisional results', () => {
  for(const c of [
    {title:'United Kingdom 2 Pence, 1996',confidence:0.68,warnings:['Provisional identification']},
    {title:'United Kingdom 2 Pounds 1997 Technology',confidence:0.83},
    {title:'Provisional Byzantine Empire, Anonymous Follis, Class A2',confidence:0.45,missingInformation:['Date range uncertain']},
    {title:'South Asian coin — denomination not established',confidence:0.32},
    {canonicalTitle:'Roman denarius',confidence:1},
    {denomination:'Sovereign'}
  ]) assert.equal(canAutoValue(c),true);
});
test('no automatic research for blank, unattributed or seller-reference-only records', () => {
  for(const c of [undefined,{}, {title:'  '},{title:'Unattributed coin',confidence:1},{title:'Unknown coin'},{title:'Unidentified coin'},{title:'Roman denarius',_numista_reference_source:'seller_reference'}]) assert.equal(canAutoValue(c),false);
});
test('provisional research remains indicative and a no-data response cannot invent a valuation',()=>{
 const valuation={valuation:{valuationLow:2,valuationHigh:4,currency:'GBP',primaryEvidenceSource:'browse_ai_blend'}};
 assert.equal(marketSummary(valuation).display,'£2.00 – £4.00');
 assert.equal(marketSummary(valuation).verified,false);
 assert.equal(marketSummary({...valuation,data_unavailable:true}).display,'');
});

test('identification quota distinguishes daily reset, unknown periods and valuation',()=>{
 const daily=friendlyCoinError('Your free identify allowance has been reached. Try again after the daily limit resets.');
 assert.match(daily,/daily identification allowance/);
 assert.match(daily,/record the coin without identification/);
 assert.doesNotMatch(friendlyCoinError('COLLECTOR_RATE_LIMIT'),/daily|monthly|hourly/);
 assert.match(friendlyCoinError('Your free value allowance has been reached. Try again after the monthly limit resets.','value'),/monthly valuation allowance/);
});
