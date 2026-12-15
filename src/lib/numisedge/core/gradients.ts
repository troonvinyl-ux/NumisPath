export function blur(input:Float32Array,w:number,h:number,radius:number):Float32Array {
 if(!radius)return input.slice();const temp=new Float32Array(input.length),out=new Float32Array(input.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0,n=0;for(let dx=-radius;dx<=radius;dx++)if(x+dx>=0&&x+dx<w){sum+=input[y*w+x+dx];n++;}temp[y*w+x]=sum/n;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0,n=0;for(let dy=-radius;dy<=radius;dy++)if(y+dy>=0&&y+dy<h){sum+=temp[(y+dy)*w+x];n++;}out[y*w+x]=sum/n;}return out;
}
export function sobel(input:Float32Array,w:number,h:number):Float32Array {
 const out=new Float32Array(input.length);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,gx=-input[i-w-1]+input[i-w+1]-2*input[i-1]+2*input[i+1]-input[i+w-1]+input[i+w+1],gy=-input[i-w-1]-2*input[i-w]-input[i-w+1]+input[i+w-1]+2*input[i+w]+input[i+w+1];out[i]=Math.hypot(gx,gy)/4;
 }return out;
}
/** Hysteresis connects only weak edges connected to strong edges. */
export function hysteresis(strength:Float32Array,w:number,h:number,low:number,high:number):Uint8Array {
 const mask=new Uint8Array(w*h),queue:number[]=[];for(let i=0;i<mask.length;i++)if(strength[i]>=high){mask[i]=1;queue.push(i);}
 for(let q=0;q<queue.length;q++){const i=queue[q],x=i%w,y=Math.floor(i/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&y+dy>=0&&x+dx<w&&y+dy<h){const n=(y+dy)*w+x+dx;if(!mask[n]&&strength[n]>=low){mask[n]=1;queue.push(n);}}}return mask;
}
/** Explicit square morphological closing, not a fallback detector. */
export function closeEdges(mask:Uint8Array,w:number,h:number,r:number):Uint8Array {
 if(!r)return mask.slice();const dilated=new Uint8Array(mask.length),out=new Uint8Array(mask.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let found=false;for(let dy=-r;dy<=r&&!found;dy++)for(let dx=-r;dx<=r;dx++)if(x+dx>=0&&y+dy>=0&&x+dx<w&&y+dy<h&&mask[(y+dy)*w+x+dx]){found=true;break;}dilated[y*w+x]=found?1:0;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let all=true;for(let dy=-r;dy<=r&&all;dy++)for(let dx=-r;dx<=r;dx++)if(x+dx<0||y+dy<0||x+dx>=w||y+dy>=h||!dilated[(y+dy)*w+x+dx]){all=false;break;}out[y*w+x]=all?1:0;}return out;
}
