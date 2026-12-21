/** Independent, full-resolution alpha editor. No source RGB buffer is accepted or changed. */
export type Point = {x:number;y:number};
export type Refinement = {threshold:number;feather:number;choke:number};
export const DEFAULT_REFINEMENT: Refinement = {threshold:128,feather:0,choke:0};
export function checkDimensions(w:number,h:number) {
  if (!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8||w*h>13_000_000) throw Error('Unsupported original dimensions (maximum 13 megapixels).');
}
export function polygonSpans(points:readonly Point[],w:number,h:number,write:(y:number,start:number,end:number)=>void) {
  if(points.length<3)return;
  const minY=Math.max(0,Math.floor(Math.min(...points.map(p=>p.y))));
  const maxY=Math.min(h-1,Math.ceil(Math.max(...points.map(p=>p.y))));
  for(let y=minY;y<=maxY;y++){
    const xs:number[]=[];const py=y+.5;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[j],b=points[i];
      if((a.y<py&&b.y>=py)||(b.y<py&&a.y>=py))xs.push(a.x+(py-a.y)*(b.x-a.x)/(b.y-a.y));
    }
    xs.sort((a,b)=>a-b);
    for(let j=0;j+1<xs.length;j+=2){
      const start=Math.max(0,Math.ceil(xs[j]-.5)),end=Math.min(w-1,Math.floor(xs[j+1]-.5));
      if(start<=end)write(y,start,end);
    }
  }
}
export function rasterizeFence(points:readonly Point[],w:number,h:number) {
  checkDimensions(w,h);const mask=new Uint8Array(w*h);
  polygonSpans(points,w,h,(y,a,b)=>mask.fill(255,y*w+a,y*w+b+1));return mask;
}
type Tile={x:number;y:number;w:number;h:number;before:Uint8Array;after?:Uint8Array};
type Edit={tiles:Tile[]};
const TILE=64;
export class MaskEditorEngine {
  readonly width:number;readonly height:number;
  private readonly pixels:Uint8Array;
  private readonly raw:Uint8Array;
  private pending:Map<number,Tile>|null=null;
  private undoStack:Edit[]=[];private redoStack:Edit[]=[];
  constructor(w:number,h:number,prediction:Uint8Array){
    checkDimensions(w,h);if(prediction.length!==w*h)throw Error('Mask size mismatch');
    this.width=w;this.height=h;this.raw=prediction.slice();this.pixels=prediction.slice();
  }
  get canUndo(){return this.undoStack.length>0} get canRedo(){return this.redoStack.length>0}
  snapshot(){return this.pixels.slice()} baseline(){return this.raw.slice()}
  sample(x:number,y:number){return this.pixels[y*this.width+x]}
  begin(){if(this.pending)this.commit();this.pending=new Map()}
  private readTile(t:Tile){const a=new Uint8Array(t.w*t.h);for(let y=0;y<t.h;y++)a.set(this.pixels.subarray((t.y+y)*this.width+t.x,(t.y+y)*this.width+t.x+t.w),y*t.w);return a;}
  private capture(x:number,y:number){
    if(!this.pending)throw Error('Begin an edit first');
    const tx=Math.floor(x/TILE)*TILE,ty=Math.floor(y/TILE)*TILE,key=ty*this.width+tx;
    if(!this.pending.has(key)){const tile:Tile={x:tx,y:ty,w:Math.min(TILE,this.width-tx),h:Math.min(TILE,this.height-ty),before:new Uint8Array()};tile.before=this.readTile(tile);this.pending.set(key,tile);}
  }
  private set(x:number,y:number,value:number){const i=y*this.width+x;if(this.pixels[i]===value)return;this.capture(x,y);this.pixels[i]=value;}
  private stamp(p:Point,r:number,hardness:number,restore:boolean){
    const minX=Math.max(0,Math.floor(p.x-r)),maxX=Math.min(this.width-1,Math.ceil(p.x+r));
    const minY=Math.max(0,Math.floor(p.y-r)),maxY=Math.min(this.height-1,Math.ceil(p.y+r));
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const d=Math.hypot(x+.5-p.x,y+.5-p.y)/r;if(d>=1)continue;
      const amount=hardness>=1||d<=hardness?1:(1-d)/(1-hardness);
      const v=Math.round(255*amount),old=this.sample(x,y);
      this.set(x,y,restore?Math.max(old,v):Math.min(old,255-v));
    }
  }
  stroke(a:Point,b:Point,r:number,hardness:number,restore:boolean){
    r=Math.max(1,Math.min(512,r));hardness=Math.max(0,Math.min(1,hardness));
    const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1,r*.3)));
    for(let k=0;k<=n;k++)this.stamp({x:a.x+(b.x-a.x)*k/n,y:a.y+(b.y-a.y)*k/n},r,hardness,restore);
  }
  lasso(points:Point[],restore:boolean){this.begin();polygonSpans(points,this.width,this.height,(y,a,b)=>{for(let x=a;x<=b;x++)this.set(x,y,restore?255:0)});this.commit();}
  reset(){this.begin();for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++)this.set(x,y,this.raw[y*this.width+x]);this.commit();}
  commit(){
    if(!this.pending)return;
    const tiles=[...this.pending.values()].filter(t=>{t.after=this.readTile(t);return t.after.some((v,i)=>v!==t.before[i]);});
    this.pending=null;if(tiles.length){this.undoStack.push({tiles});this.redoStack=[];}
  }
  private apply(edit:Edit,after:boolean){for(const t of edit.tiles){const data=after?t.after!:t.before;for(let y=0;y<t.h;y++)this.pixels.set(data.subarray(y*t.w,(y+1)*t.w),(t.y+y)*this.width+t.x);}}
  undo(){this.commit();const e=this.undoStack.pop();if(e){this.apply(e,false);this.redoStack.push(e);}}
  redo(){this.commit();const e=this.redoStack.pop();if(e){this.apply(e,true);this.undoStack.push(e);}}
  preview(w:number,h:number){const out=new Uint8Array(w*h);for(let y=0;y<h;y++){const sy=Math.min(this.height-1,Math.floor((y+.5)*this.height/h));for(let x=0;x<w;x++)out[y*w+x]=this.sample(Math.min(this.width-1,Math.floor((x+.5)*this.width/w)),sy);}return out;}
}
/** Separable min filter (contract); box blur (feather), no RGB operations. */
function pass(src:Uint8Array,w:number,h:number,r:number,vertical:boolean,minimum:boolean){
  const out=new Uint8Array(src.length);const len=vertical?h:w,count=vertical?w:h,step=vertical?w:1;
  for(let l=0;l<count;l++){
    const base=vertical?l:l*w;
    if(minimum){
      const q=new Int32Array(len+2*r+1);let first=0,last=0;
      for(let pos=-r;pos<len+r;pos++){
        const value=pos<0||pos>=len?0:src[base+pos*step];
        while(last>first){const old=q[last-1],oldV=old<0||old>=len?0:src[base+old*step];if(oldV<value)break;last--;}
        q[last++]=pos;while(last>first&&q[first]<pos-2*r)first++;
        const x=pos-r;if(x>=0&&x<len){const p=q[first];out[base+x*step]=p<0||p>=len?0:src[base+p*step];}
      }
    }else{
      let sum=0;for(let j=-r;j<=r;j++)if(j>=0&&j<len)sum+=src[base+j*step];
      for(let x=0;x<len;x++){out[base+x*step]=Math.round(sum/(2*r+1));if(x-r>=0)sum-=src[base+(x-r)*step];if(x+r+1<len)sum+=src[base+(x+r+1)*step];}
    }
  }return out;
}
export function refineMask(src:Uint8Array,w:number,h:number,settings:Refinement){
  if(src.length!==w*h)throw Error('Mask dimensions mismatch');
  let a=src;const c=Math.max(0,Math.min(64,Math.round(settings.choke))),f=Math.max(0,Math.min(64,Math.round(settings.feather)));
  if(c)a=pass(pass(a,w,h,c,false,true),w,h,c,true,true);
  if(f)a=pass(pass(a,w,h,f,false,false),w,h,f,true,false);
  const out=new Uint8Array(a.length),t=Math.max(1,Math.min(255,Math.round(settings.threshold)));
  for(let i=0;i<a.length;i++)out[i]=a[i]>=t?255:0;return out;
}
export function maskStats(raw:Uint8Array,verified:Uint8Array){
  if(raw.length!==verified.length||!raw.length)throw Error('Mask dimensions mismatch');
  let changed=0,foreground=0;
  for(let i=0;i<raw.length;i++){if(verified[i]!==0&&verified[i]!==255)throw Error('Non-binary verified mask');if(verified[i]!==raw[i])changed++;if(verified[i]===255)foreground++;}
  return {changed,foreground,diffPercent:100*changed/raw.length,valid:foreground>0&&foreground<raw.length};
}
