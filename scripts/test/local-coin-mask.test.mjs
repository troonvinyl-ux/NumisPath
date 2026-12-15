import test from 'node:test';
import assert from 'node:assert/strict';
import { isolateCoin } from '../../src/lib/localCoinMask.mjs';

function fixture(shape = 'round') {
  const width = 128, height = 128, rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = Math.abs(x - 64), dy = Math.abs(y - 64);
    const inside = shape === 'round' ? dx * dx + dy * dy <= 34 * 34
      : shape === 'square' ? dx <= 32 && dy <= 32
      : dx <= 34 && dy <= 34 && dx + dy <= 56;
    rgba.set(inside ? [65 + (x % 5), 57 + (y % 7), 42, 255] : [244, 241, 230, 255], (y * width + x) * 4);
  }
  return { rgba, width, height };
}

test('round, square and polygonal cutouts retain every foreground pixel without changing the source', () => {
  for (const shape of ['round', 'square', 'polygon']) {
    const { rgba, width, height } = fixture(shape), before = rgba.slice();
    const result = isolateCoin(rgba, width, height);
    assert.equal(result.ok, true, result.reason);
    assert.deepEqual(rgba, before);
    assert.equal(result.width, result.height);
    assert.equal(result.pixels[3], 0, 'outer margin is transparent');
    let retained = 0, expected = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (rgba[i] === 244) continue;
      expected++;
      const ox = result.offset.x + x - result.bounds.left, oy = result.offset.y + y - result.bounds.top;
      const p = (oy * result.width + ox) * 4;
      assert.deepEqual(result.pixels.slice(p, p + 4), rgba.slice(i, i + 4));
    }
    for (let i = 3; i < result.pixels.length; i += 4) if (result.pixels[i]) retained++;
    assert.equal(retained, expected, 'no new coin pixels are invented');
  }
});

test('ambiguous, disconnected and unsupported photos fall back instead of inventing an outline', () => {
  const f = fixture();
  assert.equal(isolateCoin(f.rgba, 32, f.height).ok, false);
  assert.equal(isolateCoin(f.rgba.slice(4), f.width, f.height).ok, false);
  const transparent = f.rgba.slice(); transparent[3] = 0;
  assert.match(isolateCoin(transparent, f.width, f.height).reason, /opaque/);
  const plain = new Uint8ClampedArray(f.rgba.length);
  for (let i = 0; i < plain.length; i += 4) plain.set([244, 241, 230, 255], i);
  assert.equal(isolateCoin(plain, f.width, f.height).ok, false);
  const disconnected = f.rgba.slice();
  disconnected.set([65, 57, 42, 255], (25 * f.width + 25) * 4);
  const clean=isolateCoin(disconnected, f.width, f.height);
  assert.equal(clean.ok, true, clean.reason);
  assert.deepEqual(clean.bounds,isolateCoin(f.rgba,f.width,f.height).bounds);
});

test('Sobel-supported dark coin retains its rim and interior pixels while ignoring isolated dust',()=>{
 const width=160,height=160,rgba=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set((x-80)**2+(y-80)**2<=46**2?[59,54,49,255]:[45,40,35,255],(y*width+x)*4);
 rgba.set([250,250,250,255],(15*width+12)*4);rgba.set([250,250,250,255],(23*width+120)*4);
 const before=rgba.slice(),r=isolateCoin(rgba,width,height);
 assert.ok(r.ok,r.reason);assert.deepEqual(r.bounds,{left:34,top:34,right:126,bottom:126});assert.deepEqual(rgba,before);
 for(let y=r.bounds.top;y<=r.bounds.bottom;y++)for(let x=r.bounds.left;x<=r.bounds.right;x++){
  const d=((r.offset.y+y-r.bounds.top)*r.width+r.offset.x+x-r.bounds.left)*4,s=(y*width+x)*4;
  assert.equal(r.pixels[d+3],(x-80)**2+(y-80)**2<=46**2?255:0);
  if(r.pixels[d+3])assert.deepEqual(r.pixels.slice(d,d+4),rgba.slice(s,s+4));
 }
});
test('near-edge complete rim is accepted; clipped rim and second substantial object rejected',()=>{
 const width=160,height=160;
 const make=shape=>{const p=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)p.set(shape(x,y)?[130,130,130,255]:[190,150,100,255],(y*width+x)*4);return p;};
 assert.ok(isolateCoin(make((x,y)=>(x-111)**2+(y-80)**2<=47**2),width,height).ok);
 assert.equal(isolateCoin(make((x,y)=>(x-115)**2+(y-80)**2<=47**2),width,height).ok,false);
 assert.equal(isolateCoin(make((x,y)=>(x-80)**2+(y-80)**2<=46**2||(x-135)**2+(y-15)**2<=8**2),width,height).ok,false);
});

test('saturated paper with uneven brightness retains the coin without including background noise',()=>{
 const w=192,h=256,p=new Uint8ClampedArray(w*h*4);let count=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const inside=(x-94)**2+(y-140)**2<70**2,b=.75+.5*y/h+.025*((x*17+y*31)%7-3);
  p.set(inside?[95+x%5,86+y%5,70,255]:[190*b,157*b,52*b,255],(y*w+x)*4);if(inside)count++;
 }
 const r=isolateCoin(p,w,h);assert.ok(r.ok,r.reason);assert.deepEqual(r.bounds,{left:25,top:71,right:163,bottom:209});
 assert.equal(r.pixels.filter((v,i)=>i%4===3&&v>0).length,count);
});
