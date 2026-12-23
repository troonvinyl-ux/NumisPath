import {test,expect} from '@playwright/test';
const fixture='/scripts/browser/fixtures/coin-photo.html';
test('both sides export matching PNGs on direct and worker paths without bitmap decoding',async({page})=>{
 await page.goto(fixture);
 const results=await page.evaluate(async()=>{
  const {prepareLocalCoin}=await import('/src/lib/localCoinPhoto.ts');
  const {whiteCanvasPng,thumbnailPng}=await import('/src/lib/preparedPhotoExports.ts');
  Object.defineProperty(window,'createImageBitmap',{value:undefined,configurable:true});
  const output=[];
  for(const reverse of [false,true]){
   const c=document.createElement('canvas');c.width=320;c.height=320;const ctx=c.getContext('2d');ctx.fillStyle='rgb(212,195,157)';ctx.fillRect(0,0,320,320);
   ctx.beginPath();for(let i=0;i<504;i++){const a=i*Math.PI*2/504,r=96*(1+.019*Math.cos(7*a+.4)),x=160+r*Math.cos(a),y=160+r*Math.sin(a);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.closePath();ctx.fillStyle='rgb(65,84,121)';ctx.fill();
   if(reverse){ctx.fillStyle='rgb(185,190,205)';ctx.fillRect(153,105,6,110);ctx.fillRect(115,170,90,6);}
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));let directBytes;
   for(const mode of ['direct','worker']){
    const photo=await prepareLocalCoin(blob,new AbortController().signal,mode);
    if(photo.status!=='ready'){output.push({reverse,mode,status:photo.status,message:photo.message});continue;}
    const bytes=Array.from(new Uint8Array(await photo.blob.arrayBuffer()));
    if(mode==='direct')directBytes=bytes;
    const white=await whiteCanvasPng(photo),thumb=await thumbnailPng(photo);
    output.push({reverse,mode,status:photo.status,square:photo.width===photo.height,size:photo.width,signature:bytes.slice(0,8),sameAsDirect:mode==='direct'||JSON.stringify(bytes)===JSON.stringify(directBytes),white: white.type,thumb:thumb.size});
    URL.revokeObjectURL(photo.url);
   }
   c.width=1;c.height=1;
  }
  return output;
 });
 expect(results).toHaveLength(4);
 for(const result of results){expect(result.status,JSON.stringify(result)).toBe('ready');expect(result.square).toBe(true);expect(result.size).toBeLessThanOrEqual(512);expect(result.signature).toEqual([137,80,78,71,13,10,26,10]);expect(result.sameAsDirect).toBe(true);expect(result.white).toBe('image/png');expect(result.thumb).toBeLessThanOrEqual(100*1024);}
});
test('reported reverse screenshot region can be prepared independently of the damaged obverse',async({page},info)=>{
 await page.goto(fixture);
 const result=await page.evaluate(async()=>{
  const asset=await import('/src/assets/regression/50p-collection-report.jpg?url');
  const {prepareLocalCoin}=await import('/src/lib/localCoinPhoto.ts');
  const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Regression screenshot unavailable'));image.src=asset.default;});
  const canvas=document.createElement('canvas');canvas.width=474;canvas.height=510;
  canvas.getContext('2d').drawImage(image,image.naturalWidth*595/1125,image.naturalHeight*676/2436,image.naturalWidth*474/1125,image.naturalHeight*510/2436,0,0,474,510);
  const source=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  const photo=await prepareLocalCoin(source,new AbortController().signal,'direct');
  if(photo.status!=='ready')return {status:photo.status,message:photo.message};
  const png=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(photo.blob);});
  URL.revokeObjectURL(photo.url);canvas.width=1;canvas.height=1;
  return {status:photo.status,width:photo.width,height:photo.height,png,warnings:photo.warnings};
 });
 expect(result.status,JSON.stringify(result)).toBe('ready');expect(result.width).toBe(result.height);expect(result.width).toBeLessThanOrEqual(512);
 await info.attach('reported-reverse-cutout',{body:Buffer.from(result.png.split(',')[1],'base64'),contentType:'image/png'});
 await info.attach('acceptance-scope',{body:'Screenshot-region smoke test only. The damaged obverse is excluded. Original-photo fidelity, physical iPhone and live storage acceptance are not established by this test.',contentType:'text/plain'});
});
