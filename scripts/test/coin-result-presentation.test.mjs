import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync(new URL('../../src/lib/coinResultPresentation.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {marketSummary,canAutoValue,catalogueLink}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
test('uses SWISH nested GBP range with honest source labelling',()=>{
 const s=marketSummary({valuation:{valuationLow:.53,valuationMid:.65,valuationHigh:.78,primaryEvidenceSource:'browse_ai_blend',insufficientSoldEvidence:true}});
 assert.equal(s.display,'£0.53 – £0.78');assert.match(s.evidence,/not verified sales/);assert.equal(s.verified,false);
 const verified=marketSummary({valuation:{valuationLow:10,valuationHigh:20,primaryEvidenceSource:'terapeak'},verifiedSoldResearch:{available:true}});assert.equal(verified.verified,true);
});
test('zero sentinel, missing currency, and unavailable values never appear as prices',()=>{
 assert.equal(marketSummary({valuation:{valuationLow:0,valuationHigh:0,valuationMid:0,primaryEvidenceSource:'none'}}).display,'');
 assert.equal(marketSummary({low:12,high:20}).display,'');
 assert.equal(marketSummary({data_unavailable:true,valuation:{valuationLow:10,valuationHigh:20}}).display,'');
 assert.equal(marketSummary({currency:'USD',low:10,high:20}).display,'US$10.00 – US$20.00');
});
test('vague attribution and seller-supplied reference require deliberate research',()=>{
 assert.equal(canAutoValue({title:'South Asian coin — denomination not established',confidence:.5}),false);
 assert.equal(canAutoValue({title:'Roman denarius',confidence:.9,warnings:['No candidate scored above threshold']}),false);
 assert.equal(canAutoValue({title:'Roman denarius',confidence:.9,_numista_reference_source:'seller_reference'}),false);
 assert.equal(canAutoValue({title:'United Kingdom 50 pence 2006',confidence:.9}),true);
 assert.equal(catalogueLink({numista_url:'javascript:alert(1)'}),'');
});
