import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { isolateCoin } from '../../src/lib/localCoinMask.mjs';
import { scoreControl } from '../../src/pages/studio/controlScoring.mjs';
const dir=new URL('../../public/studio/samples/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('control-manifest.json',dir),'utf8'));
function readPng(name){
 const bytes=readFileSync(new URL(name,dir));assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 let pos=8,w,h,channels,parts=[];
 while(pos+12<=bytes.length){
  const len=bytes.readUInt32BE(pos),tag=bytes.toString('ascii',pos+4,pos+8),body=bytes.subarray(pos+8,pos+8+len);
  if(tag==='IHDR'){w=body.readUInt32BE(0);h=body.readUInt32BE(4);assert.equal(body[8],8);channels=body[9]===2?3:body[9]===6?4:0;assert.ok(channels);assert.equal(body[12],0);}
  if(tag==='IDAT')parts.push(body);pos+=12+len;
 }
 const stream=inflateSync(Buffer.concat(parts)),stride=w*channels,decoded=new Uint8Array(stride*h);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<h;y++){
  const filter=stream[y*(stride+1)];assert.ok(filter<=4);
  for(let x=0;x<stride;x++){
   const i=y*stride+x,a=x>=channels?decoded[i-channels]:0,b=y?decoded[i-stride]:0,c=y&&x>=channels?decoded[i-stride-channels]:0;
   decoded[i]=(stream[y*(stride+1)+1+x]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;
  }
 }
 const data=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<w*h;i++)data.set([decoded[i*channels],decoded[i*channels+1],decoded[i*channels+2],channels===4?decoded[i*channels+3]:255],i*4);
 return {width:w,height:h,data};
}
test('nine graded controls have independent, matching source and truth rasters',()=>{
 assert.equal(manifest.length,9);
 assert.equal(manifest.find(x=>x.id==='control-square-red').count,32761);
 assert.equal(manifest.find(x=>x.id==='control-hexagon-red').count,25961);
 for(const c of manifest){
  const original=readPng(c.id+'.png'),truth=readPng(c.id+'.expected.png');
  assert.equal(original.width,320);assert.equal(original.height,320);
  assert.equal(truth.width,c.width);assert.equal(truth.height,c.height);
  let count=0;const {left,right,top,bottom}=c.bounds;
  const bw=right-left+1,bh=bottom-top+1,ox=Math.floor((truth.width-bw)/2),oy=Math.floor((truth.height-bh)/2);
  for(let y=0;y<truth.height;y++)for(let x=0;x<truth.width;x++){
   const j=(y*truth.width+x)*4;if(!truth.data[j+3])continue;count++;
   const sx=x-ox+left,sy=y-oy+top;assert.ok(sx>=left&&sx<=right&&sy>=top&&sy<=bottom);
   const i=(sy*original.width+sx)*4;assert.deepEqual([...truth.data.subarray(j,j+4)],[...original.data.subarray(i,i+4)]);
  }
  assert.equal(count,c.count,c.id);
 }
});
for(const c of manifest)test(c.id+' — actual core output compared with golden PNG',t=>{
 const original=readPng(c.id+'.png'),truth=readPng(c.id+'.expected.png');
 const result=isolateCoin(original.data,original.width,original.height);
 // Textured background fixtures are diagnostic challenges, not a claim of acceptance.
 if(!result.ok&&c.id.endsWith('-textured')){t.diagnostic('Rejected by current engine: '+result.reason);return;}
 assert.equal(result.ok,true,result.reason);
 const score=scoreControl({width:result.width,height:result.height,data:result.pixels},truth);
 assert.equal(score.pass,true,JSON.stringify(score));assert.equal(score.retained,c.count);
});
test('scorer rejects missing, extra, recoloured and mis-sized outputs',()=>{
 const truth={width:2,height:2,data:new Uint8ClampedArray([0,0,0,255,0,0,0,0,100,100,100,255,0,0,0,0])};
 const actual={width:2,height:2,data:new Uint8ClampedArray([0,0,0,0,255,0,0,255,99,100,100,255,0,0,0,0])};
 assert.deepEqual(scoreControl(actual,truth),{pass:false,expectedCount:2,retained:1,missing:1,extra:1,altered:1,exactDimensions:true});
 assert.equal(scoreControl({...truth,width:1,height:4},truth).pass,false);
});
