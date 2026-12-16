import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const compiled=ts.transpileModule(read('src/lib/localHooverPersistence.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {localHooverPresentation}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const base='https://example.test/storage/v1/object/public/item-images/coin-a/';
const original=base+'123_obverse.jpg',enhancedUri=base+'hoover_'+'a'.repeat(20)+'_pixel-hoover-quad-1.8.0.png',whiteUri=enhancedUri.replace(/\.png$/,'_white.png');
const legacy={status:'ready',originalUri:original,enhancedUri,method:'pixel-hoover',background:'transparent',version:'pixel-hoover-quad-1.8.0',sourceHash:'a'.repeat(64)};
test('the saved white PNG is preferred only when it is the validated original-linked sibling',()=>{
 assert.equal(localHooverPresentation(original,legacy),enhancedUri);
 const metadata={...legacy,whiteUri,whiteCanvasVersion:'white-square-v1'};
 assert.equal(localHooverPresentation(original,metadata),whiteUri);
 assert.equal(localHooverPresentation(original,{...metadata,whiteUri:whiteUri.replace('example.test','other.test')}),enhancedUri);
 assert.equal(localHooverPresentation(original,{...metadata,whiteUri:whiteUri+'?spoof=yes'}),enhancedUri);
 assert.equal(localHooverPresentation(original,{...metadata,whiteUri:base+'another_white.png'}),enhancedUri);
 assert.equal(localHooverPresentation(original,{...metadata,originalUri:base+'wrong.png'}),undefined);
});
test('APK packages the coin-only build, uses a separate app ID and exposes no server-side photo calls',()=>{
 const workflow=read('.github/workflows/build-numispath-android.yml'),activity=read('android/app/src/main/java/com/numispath/android/MainActivity.java'),studio=read('scripts/apply-android-studio.mjs');
 assert.match(workflow,/npm run build -- --android/);assert.match(workflow,/apksigner.*verify/);
 assert.match(read('android/app/build.gradle'),/applicationId 'com\.numispath\.android'/);
 assert.match(activity,/getAssets\(\).open\("www\/"/);assert.match(activity,/RESOURCE_VIDEO_CAPTURE/);assert.match(activity,/onShowFileChooser/);
 assert.match(studio,/Apply NumisEdge/);assert.match(studio,/camera\.adjust\(\{zoom:/);
 assert.match(read('src/lib/localHooverPersistence.ts'),/fillStyle='#ffffff'/);
 assert.doesNotMatch(read('src/lib/localCoinPhoto.ts'),/functions\.invoke|swish-coin-image-enhance/);
});

test('Identify launches the shared Studio directly and never returns the legacy required-image form',()=>{
 const patch=read('scripts/apply-android-identify.mjs');
 assert.match(patch,/return <SharedCaptureCamera/);
 assert.match(patch,/autoStart coin disabled=\{false\}/);
 assert.match(patch,/canReview=\{canSubmit&&!recording\}/);
 assert.match(patch,/doneLabel="Identify Coin"/);
 assert.match(patch,/onDone=\{identify\}/);
 assert.match(patch,/activeSide:CoinSide=cameraSide\|\|\(!obverse\?'obverse':!reverse\?'reverse'/);
 assert.match(patch,/return s.slice\(0,captureStart\)\+captureView/);
 assert.match(patch,/setStudioClosed\(false\);setCameraSide\(null\)/);
 assert.match(patch,/optionalEvidence/);
 assert.match(read('scripts/apply-android-studio.mjs'),/applyAndroidIdentify\(edit,replaceOnce\)/);
});
