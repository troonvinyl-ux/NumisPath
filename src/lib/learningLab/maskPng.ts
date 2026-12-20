/** Actual single-channel, 8-bit lossless grayscale PNG (PNG color type 0). */
function crc32(data:Uint8Array){let c=0xffffffff;for(const b of data){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name:string,bytes:Uint8Array){const out=new Uint8Array(bytes.length+12),v=new DataView(out.buffer);v.setUint32(0,bytes.length);for(let i=0;i<4;i++)out[4+i]=name.charCodeAt(i);out.set(bytes,8);v.setUint32(bytes.length+8,crc32(out.subarray(4,bytes.length+8)));return out;}
export async function encodeMaskPng(mask:Uint8Array,w:number,h:number):Promise<Blob>{
  if(mask.length!==w*h)throw Error('Mask dimensions mismatch');
  const lines=new Uint8Array((w+1)*h);for(let y=0;y<h;y++)lines.set(mask.subarray(y*w,(y+1)*w),y*(w+1)+1);
  const compressed=new Uint8Array(await new Response(new Blob([lines]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const ihdr=new Uint8Array(13),v=new DataView(ihdr.buffer);v.setUint32(0,w);v.setUint32(4,h);ihdr[8]=8;ihdr[9]=0;
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',compressed),chunk('IEND',new Uint8Array())],{type:'image/png'});
}
