import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('standalone identification opens the existing shared SWISH Studio camera, not the alternate scanner',()=>{
 const page=read('src/pages/Identify.tsx'),adapter=read('src/components/features/NumisSharedScan.tsx');
 assert.match(page,/<NumisSharedScan/);assert.doesNotMatch(page,/import StudioCamera from/);
 assert.match(adapter,/<SharedCaptureCamera/);assert.match(adapter,/canReview=\{!p.singleRetake&&!!p.front&&!!p.back&&!busy\}/);
 assert.match(adapter,/prepareOriginal\(file\)/);assert.match(adapter,/if\(p.singleRetake\)\{p.onDone\(\);return;\}/);assert.match(page,/useCoinStudio\(back\?\.file\)/);assert.match(read('src/hooks/useCoinStudio.ts'),/if\(source instanceof Blob\)file=source/);assert.match(read('src/hooks/useCoinStudio.ts'),/prepareLocalCoin\(file,signal\)/);assert.match(page,/useCoinStudio\(front\?\.file\)/);
});
test('automatic cutouts use the frozen evidence-gated algorithm; legacy attachment cleanup stays opt-in',()=>{
 const source=read('src/lib/pixelhoover/detect.ts');
 assert.match(source,/experimentalAttachment=false/);assert.match(source,/protectRim&&rimCleanup&&experimentalAttachment\?/);
 assert.match(read('src/lib/pixelhoover/studio.ts'),/removeCoinBackground\(\{width,height,data:pixels\}\)/); 
 assert.match(read('src/lib/pixelhoover/removeCoinBackground.ts'),/closePolarRadiiSmart\(baseRadii, lab, centroid, w, h, bgLab\)/);
 assert.match(read('public/photo-engine.json'),/pixel-hoover-quad-1\.9\.0/);
});
test('result image is constrained to its square regardless of portrait or landscape intrinsic dimensions',()=>{
 const css=read('src/components/features/coin-result.css');
 assert.match(css,/\.np-photo img\{position:absolute;inset:0;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain/);
});
