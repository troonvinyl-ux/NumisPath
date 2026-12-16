/// <reference lib="webworker" />
import { PixelHooverQuad } from '@/lib/pixelhoover/engine';
import type { HooverCommand, HooverMessage } from '@/lib/pixelhoover/types';
const worker=self as unknown as DedicatedWorkerGlobalScope;
let engine:PixelHooverQuad|undefined,paused=false,speed=4,animated=true,timer:ReturnType<typeof setTimeout>|undefined,lastPreview=0,active=0,started=0,finished=false;
const post=(message:HooverMessage,transfer:Transferable[]=[])=>worker.postMessage(message,transfer);
const elapsed=()=>active+(paused?0:performance.now()-started);
function fail(error:unknown){if(timer)clearTimeout(timer);finished=true;post({kind:'error',message:error instanceof Error?error.message:String(error)});}
function tick(){if(!engine||paused||finished)return;const begin=performance.now();do{engine.advance(animated?Math.min(200,speed*15):200);}while(!engine.done&&performance.now()-begin<(animated?8:16));
 if(engine.done){finished=true;const stats=engine.stats(elapsed()),mask=engine.mask;post({kind:'progress',snapshot:{stats,preview:engine.preview()}});post({kind:'done',stats,mask},[mask.buffer]);engine=undefined;return;}
 if(animated&&performance.now()-lastPreview>100){lastPreview=performance.now();const preview=engine.preview();post({kind:'progress',snapshot:{stats:engine.stats(elapsed()),preview}},[preview.data.buffer]);}
 timer=setTimeout(()=>{void Promise.resolve().then(tick).catch(fail);},animated?Math.max(4,36-speed*3):0);
}
worker.onmessage=(event:MessageEvent<HooverCommand>)=>{const command=event.data;
 if(command.kind==='start'){void Promise.resolve().then(()=>{started=performance.now();active=0;finished=false;paused=false;speed=Math.max(1,Math.min(10,command.speed));animated=command.animated;engine=new PixelHooverQuad(command.image,command.options);post({kind:'progress',snapshot:{stats:engine.stats(elapsed()),preview:engine.preview()}});tick();}).catch(fail);}
 else if(command.kind==='pause'&&!paused&&!finished){active=elapsed();paused=true;if(timer)clearTimeout(timer);if(engine)post({kind:'paused',stats:engine.stats(active)});}
 else if(command.kind==='resume'&&paused&&!finished){paused=false;started=performance.now();void Promise.resolve().then(tick).catch(fail);}
 else if(command.kind==='pace'){speed=Math.max(1,Math.min(10,command.speed));animated=command.animated;}
};
