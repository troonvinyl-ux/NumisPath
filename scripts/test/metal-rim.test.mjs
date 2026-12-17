import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {shrinkWrapToMetalRim}=await import(sdk.url('metalRim'));
const w=440,h=440,c={x:220,y:220},tau=2*Math.PI;
function fixture(kind='heptagon'){
 const n=kind==='heptagon'?7:kind==='round'?360:11;
 const corners=Array.from({length:n},(_,i)=>{const a=i*tau/n-.5*Math.PI,r=kind==='irregular'?142+12*Math.sin(i*2.3):142;return {x:c.x+r*Math.cos(a),y:c.y+r*Math.sin(a)};});
 // Exact corners and sides for the 50p. Radial scallops only cover the right
 // and bottom half; the upper-left half is already flush.
 const outer=[];
 for(let j=0;j<corners.length;j++){
  const p=corners[j],q=corners[(j+1)%corners.length],count=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/2));
  for(let k=0;k<count;k++){
   const x=p.x+(q.x-p.x)*k/count,y=p.y+(q.y-p.y)*k/count,dx=x-c.x,dy=y-c.y,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
   const sector=Math.max(0,Math.min(1,(a+.5)*8,(2.2-a)*8));
   const delta=sector*(12.5+2.5*Math.sin(a*34));
   outer.push({x:x+dx/r*delta,y:y+dy/r*delta});
  }
 }
 const truth=sdk.polygon.polygonMask(corners,w,h),initial=sdk.polygon.polygonMask(outer,w,h),data=new Uint8ClampedArray(w*h*4);
 for(let p=0;p<truth.length;p++){
  const x=p%w,y=Math.floor(p/w),grain=(x*17+y*23)%5-2;
  const rgb=truth[p]?[91,94,96]:initial[p]?[204+grain,183+grain,147+grain]:[220+grain,202+grain,164+grain];
  if(!truth[p]&&initial[p]&&x%17===0&&y%19===0)rgb.splice(0,3,105,91,71);
  data.set([...rgb,255],p*4);
 }
 return {corners,outer,truth,initial,image:{width:w,height:h,data}};
}
for(const kind of ['heptagon','round','irregular'])test('local LAB tracing removes scalloped '+kind+' halo while protecting known metal',()=>{
 const {outer,truth,initial,image}=fixture(kind),before=image.data.slice();
 const result=shrinkWrapToMetalRim(image,w,h,outer);
 assert.notEqual(result,outer);
 assert.ok(sdk.polygon.simplePolygon(result));
 const mask=sdk.polygon.polygonMask(result,w,h);
 let lost=0,halo=0,removed=0,flushChanged=0;
 for(let p=0;p<mask.length;p++){
  if(truth[p]&&!mask[p])lost++;
  if(initial[p]&&!truth[p]){halo++;if(!mask[p])removed++;}
  if((p%w<c.x&&Math.floor(p/w)<c.y)&&mask[p]!==initial[p])flushChanged++;
 }
 assert.equal(lost,0,'known metallic pixels must not be shaved');
 assert.equal(flushChanged,0,'flush upper-left must not be changed');
 assert.ok(removed/halo>.90,`removed ${removed}/${halo}`);
 assert.deepEqual(image.data,before);
});
test('a clean rim and clipped photograph remain unchanged',()=>{
 const {corners,image,truth}=fixture();
 for(let p=0;p<truth.length;p++)if(!truth[p])image.data.set([220,202,164,255],p*4);
 assert.equal(shrinkWrapToMetalRim(image,w,h,corners),corners);
 const clipped=corners.map(p=>({...p,x:p.x-100}));
 assert.equal(shrinkWrapToMetalRim(image,w,h,clipped),clipped);
});
test('analysis-space ray samples match the full-resolution source, not the distant frame border',()=>{
 const {outer,image}=fixture();
 const scaled={width:w*2,height:h*2,data:new Uint8ClampedArray(w*h*16)};
 for(let y=0;y<scaled.height;y++)for(let x=0;x<scaled.width;x++){
  const p=(Math.floor(y/2)*w+Math.floor(x/2))*4,q=(y*scaled.width+x)*4;
  scaled.data.set(x<20||y<20||x>=scaled.width-20||y>=scaled.height-20?[32,55,66,255]:image.data.subarray(p,p+4),q);
 }
 assert.deepEqual(shrinkWrapToMetalRim(scaled,w,h,outer),shrinkWrapToMetalRim(image,w,h,outer));
});
test('automatic protected detector retains the seven-sided source and its original colours',()=>{
 const {image,truth}=fixture(),original=image.data.slice();
 for(const cleanup of [true,false]){
  const result=sdk.detect.detectHooverCoin(image,true,cleanup);
  const output=sdk.render.isolateHoover(image,result.removal);
  for(let p=0;p<truth.length;p++)if(truth[p]){
   assert.equal(result.removal[p],0);
   assert.deepEqual(output.data.subarray(p*4,p*4+4),original.subarray(p*4,p*4+4));
  }
  assert.ok(sdk.polygon.simplePolygon(result.detection.fullPolygon));
 }
 assert.deepEqual(image.data,original);
});
