import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const compile=s=>ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const presentation=data(compile(read('src/lib/coinResultPresentation.ts')));
const {normalizeCoinCandidate,buildCoinProfile,savedCoinProfile,profileValuation}=await import(data(compile(read('src/lib/coinProfile.ts')).replace("'./coinResultPresentation'",JSON.stringify(presentation))));
const {marketSummary}=await import(presentation);
const fixtures=[
 ['50p',{canonicalTitle:'United Kingdom 50 Pence',confidence:.88,coinFields:{country:'United Kingdom',denomination:'50 Pence',period:'1997',obverseDescription:'Portrait',reverseDescription:'Britannia'}}],
 ['Roman',{canonicalTitle:'Gordian III antoninianus Securitas reverse',confidence:.62,coinFields:{issuer:'Gordian III',denomination:'Antoninianus',obverseDescription:'Radiate portrait',reverseDescription:'Seated figure'},candidateIdentification:{alternativeCandidates:['Pax','Apollo seated']}}],
 ['Hammered silver',{canonicalTitle:'British hammered silver',confidence:.61,coinFields:{country:'England',composition:'Silver',obverseDescription:'Crowned bust',reverseDescription:'Cross'}}],
 ['Islamic hammered',{canonicalTitle:'Islamic hammered coin',confidence:.52,coinFields:{obverseDescription:'Arabic or Persian script',reverseDescription:'Several lines',legendFragment:'?'}}],
 ['Non-Latin',{canonicalTitle:'Asian copper coin',confidence:.55,coinFields:{obverseDescription:'Non-Latin script',reverseDescription:'Inscription'},attributes:{obverseAnalysis:{transcription:'श्री'}}}],
 ['Unidentified',{canonicalTitle:'Unidentified coin',confidence:0,identificationState:'observation_only',coinFields:{obverseDescription:'Worn surface',reverseDescription:'Not legible'}}]
];
for(const [name,rawCandidate] of fixtures)test(name+' profile survives JSON persistence',()=>{
 const raw={identification:rawCandidate},candidate=normalizeCoinCandidate(rawCandidate,raw),valuation={valuation:{valuationLow:10,valuationMid:20,valuationHigh:30,currency:'GBP',primaryEvidenceSource:'browse_ai_blend'},_numispath_valued_at:'2026-12-19T00:00:00Z'};
 const item=JSON.parse(JSON.stringify({canonical_title:candidate.title,media:['obverse','reverse'],weight_grams:2,dimensions_mm:{diameter:20},attributes:{source_scan:{confirmed_candidate:candidate,all_candidates:raw},_numispath_profile:{valuation}}}));
 const saved=savedCoinProfile(item),p=buildCoinProfile(saved.candidate,saved.raw,saved.valuation,saved.weight,saved.diameter,saved.corrections);
 assert.equal(p.obverse.description,rawCandidate.coinFields.obverseDescription);
 assert.equal(p.market.display,'£10.00 – £30.00');assert.equal(item.media.length,2);
 assert.equal(p.specs.find(x=>x[0]==='Actual recorded weight')[1],'2 g');
 assert.equal(p.refs.length,0);
 if(name==='Roman'){assert.match(p.title,/Reverse attribution unconfirmed/);assert.ok(p.alternatives.includes('Apollo seated'));}
 if(name==='Unidentified')assert.match(p.status,/Unattributed/);
});
test('explicit range in SWISH response proves GBP; unknown currency remains unknown',()=>{
 const base={valuation:{valuationLow:10,valuationMid:20,valuationHigh:30,primaryEvidenceSource:'browse_ai_blend'}};
 assert.equal(marketSummary(profileValuation(base)).display,'');
 assert.equal(marketSummary(profileValuation({...base,recommendation:{keyFactors:['Valuation: £10–£30']}})).display,'£10.00 – £30.00');
 assert.equal(marketSummary(profileValuation({...base,recommendation:{keyFactors:['Valuation: £12–£30']}})).display,'');
});
test('only compatible verified catalogue outranks image guess, contradictions prevent confirmation',()=>{
 const c=fixtures[1][1],v={status:'verified',matchScore:90,physicalMatchGood:true,contradictions:[],title:'Catalogue type',numistaN:'N#123',numistaUrl:'https://en.numista.com/catalogue/pieces123.html',references:['RIC test fixture'],weight:4};
 const p=buildCoinProfile({...c,numistaVerification:v});assert.equal(p.title,'Catalogue type');assert.equal(p.refs[0],'N#123');assert.match(p.status,/Catalogue matched/);
 const unresolved=buildCoinProfile({...c,numistaVerification:{...v,contradictions:['Reverse legend mismatch']}});assert.match(unresolved.title,/unconfirmed/);assert.deepEqual(unresolved.refs,[]);
});
test('saved refinement persists measured dimensions without replacing original evidence',()=>{
 const original={title:'Silver coin',confidence:.5},refined={title:'Possible silver paisa',confidence:.6},item={weight_grams:2,dimensions_mm:{diameter:20},media:['obverse','reverse'],attributes:{source_scan:{confirmed_candidate:original,all_candidates:{identification:original}},_numispath_profile:{refinement:{candidate:refined,raw:{identification:refined},notes:'Measured by collector',measurements:{weight:'4.25',diameter:'22.5'}}}}};
 const before=JSON.stringify(item),saved=savedCoinProfile(JSON.parse(before));
 assert.equal(saved.candidate.title,refined.title);assert.equal(saved.weight,'4.25');assert.equal(saved.diameter,'22.5');assert.deepEqual(saved.original,original);assert.equal(JSON.stringify(item),before);
 const cleared=JSON.parse(before);cleared.attributes._numispath_profile.refinement.measurements={weight:'',diameter:''};assert.equal(savedCoinProfile(cleared).weight,'');assert.equal(savedCoinProfile(cleared).diameter,'');
});
test('measuring a coin or correcting its currency does not imply its attribution was manually edited',()=>{
 const p=buildCoinProfile({title:'Silver coin',confidence:.6},undefined,undefined,'4.25','22.5',{weight:'4.25',diameter:'22.5',currency:'GBP'});
 assert.equal(p.status,'Provisional attribution');assert.equal(p.specs.find(([key])=>key==='Actual recorded weight')[1],'4.25 g');
 assert.match(buildCoinProfile({title:'Silver coin'},{},undefined,undefined,undefined,{title:'Collector attribution'}).status,/Collector amended/);
});
test('corrections preserve scan and remain labelled as collector input',()=>{
 const original=fixtures[1][1],item={attributes:{source_scan:{confirmed_candidate:original,all_candidates:{identification:original}},_numispath_profile:{corrections:{fields:{reverse:'Possibly Apollo seated',valuation:'25',currency:'GBP'},source:'collector'}}}};
 const saved=savedCoinProfile(item),p=buildCoinProfile(saved.candidate,saved.raw,saved.valuation,saved.weight,saved.diameter,saved.corrections);assert.equal(p.reverse.description,'Possibly Apollo seated');assert.equal(saved.original.coinFields.reverseDescription,'Seated figure');assert.match(p.status,/Collector amended/);assert.equal(p.manual,25);
});
