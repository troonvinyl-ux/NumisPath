/// <reference lib="webworker" />
import { PixelHooverQuad } from '@/lib/pixelhoover/engine';
import { ContourHooverQuad } from '@/lib/pixelhoover/contourEngine';
import type { HooverCommand, HooverMessage, HooverSnapshot } from '@/lib/pixelhoover/types';
const worker=self as unknown as DedicatedWorkerGlobalScope;
let engine:PixelHooverQuad|ContourHooverQuad|undefined,paused=false,speed=4,animated=true,timer:ReturnType<typeof setTimeout>|undefined,lastPreview=0,active=0,started=0,finished=false;
const post=(message:HooverMessage,transfer:Transferable[]=[])=>worker.postMessage(message,transfer);
const elapsed=()=>active+(paused?0:performance.now()-started);
function snapshot():HooverSnapshot{if(!engine)throw new Error('Local engine is unavailable.');return engine instanceof ContourHooverQuad?engine.snapshot(elapsed()):{stats:engine.stats(elapsed()),preview:engine.preview()};}
function sendPreview(){const value=snapshot(),transfer:Transferable[]=[value.preview.data.buffer];if(value.dust)transfer.push(value.dust.buffer);post({kind:'progress',snapshot:value},transfer);}
function fail(error:unknown){if(timer)clearTimeout(timer);finished=true;engine=undefined;post({kind:'error',message:error instanceof Error?error.message:String(error)});}
function tick(){if(!engine||paused||finished)return;const begin=performance.now();if(animated)engine.advance(Math.min(200,speed*15));else do{engine.advance(200);}while(!engine.done&&performance.now()-begin<16);
 if(engine.done){finished=true;const stats=engine.stats(elapsed()),mask=engine.mask;sendPreview();post({kind:'done',stats,mask},[mask.buffer]);engine=undefined;return;}
 if(animated&&performance.now()-lastPreview>100){lastPreview=performance.now();sendPreview();}
 timer=setTimeout(()=>{void Promise.resolve().then(tick).catch(fail);},animated?Math.max(4,36-speed*3):0);
}
worker.onmessage=(event:MessageEvent<HooverCommand>)=>{const command=event.data;
 if(command.kind==='start'){if(timer)clearTimeout(timer);void Promise.resolve().then(()=>{started=performance.now();active=0;finished=false;paused=false;lastPreview=0;speed=Math.max(1,Math.min(10,command.speed));animated=command.animated;engine=command.options.mode==='hsv'?new PixelHooverQuad(command.image,command.options):new ContourHooverQuad(command.image,command.options);console.log('[Pixel Hoover] Local mode',command.options.mode??'contour',engine.stats().detection);sendPreview();tick();}).catch(fail);}
 else if(command.kind==='pause'&&!paused&&!finished){active=elapsed();paused=true;if(timer)clearTimeout(timer);if(engine)post({kind:'paused',stats:engine.stats(active)});}
 else if(command.kind==='resume'&&paused&&!finished){paused=false;started=performance.now();void Promise.resolve().then(tick).catch(fail);}
 else if(command.kind==='pace'){speed=Math.max(1,Math.min(10,command.speed));animated=command.animated;}
};
