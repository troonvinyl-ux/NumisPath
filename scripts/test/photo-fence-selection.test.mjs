import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {selectPhotoFence}=await import(sdk.url('selectPhotoFence'));
const image={width:64,height:64,data:new Uint8ClampedArray(64*64*4)};
const primary={originalPolygon:[{x:1,y:1}],originalCentroid:{x:20,y:20}};
const material={originalPolygon:[{x:2,y:2}],originalCentroid:{x:32,y:32}};
const recovered={...material,support:.96};
test('independent reverse rim recovery still runs after the primary detector throws',()=>{
 const order=[];
 const result=selectPhotoFence(image,{
  primary(){order.push('primary');throw new Error('Relief confused gradient voting');},
  material(){order.push('material');return material;},
  recover(source,polygon,center){order.push('recover');assert.equal(source,image);assert.equal(polygon,material.originalPolygon);assert.equal(center,material.originalCentroid);return recovered;},
 });
 assert.deepEqual(order,['primary','material','recover']);assert.equal(result.fence,recovered);assert.equal(result.symmetric,true);
});
test('an unsupported material seed cannot invent an export after primary failure',()=>{
 const failure=new Error('Original detector failed');
 assert.throws(()=>selectPhotoFence(image,{primary(){throw failure;},material:()=>material,recover:()=>undefined}),error=>error===failure);
});
test('unsupported or ambiguous material recovery preserves the existing primary outline',()=>{
 for(const materialDetector of [()=>material,()=>{throw new Error('Ambiguous substrate');}]){
  const result=selectPhotoFence(image,{primary:()=>primary,material:materialDetector,recover:()=>undefined});
  assert.equal(result.fence,primary);assert.equal(result.symmetric,false);
 }
});
test('a supported primary recovery does not run an unnecessary second detector',()=>{
 const result=selectPhotoFence(image,{primary:()=>primary,material(){assert.fail('Unexpected second detector');},recover:()=>recovered});
 assert.equal(result.fence,recovered);assert.equal(result.symmetric,true);
});
