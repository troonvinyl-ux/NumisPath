export interface RawImageBuffer {width:number;height:number;data:Uint8ClampedArray}
export interface Point {x:number;y:number}
export interface CoinRemovalResult {image:RawImageBuffer;boundaryPolygon:Point[];centroid:Point;originalBounds:{left:number;top:number;right:number;bottom:number}}
export function removeCoinBackground(original:RawImageBuffer,paddingPx=16,maxOutputSize=512):CoinRemovalResult{
const {width:origW,height:origH,data:origData}=original;
const maxDim=380,scale=Math.min(1,maxDim/Math.max(origW,origH)),w=Math.max(32,Math.round(origW*scale)),h=Math.max(32,Math.round(origH*scale));
const smallData=downscaleBilinear(origData,origW,origH,w,h);
const rawLab=rgbaToLab(smallData,w,h),lab=blurLab3x3(rawLab,w,h),bgLab=sampleBorderLab(lab,w,h);
const signal=new Float32Array(w*h),bgDistances=new Float32Array(w*h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
const idx=y*w+x,l=lab[idx*3],a=lab[idx*3+1],b=lab[idx*3+2];
const rawDL=l-bgLab[0],dA=(a-bgLab[1])*1.7,dB=(b-bgLab[2])*1.7,chromaDist=Math.hypot(dA,dB);
const localTex=localLuminanceStd(lab,w,h,x,y);
const isCastShadow=rawDL< -4&&chromaDist<4.5&&localTex<2.2;
const effectiveDL=isCastShadow?0:Math.abs(rawDL)*.85;
const dist=Math.hypot(effectiveDL,dA,dB);bgDistances[idx]=dist;
let sobel=0;if(!isCastShadow&&x>0&&x<w-1&&y>0&&y<h-1){
const lum=(xx:number,yy:number)=>lab[(yy*w+xx)*3];
const gx=-lum(x-1,y-1)+lum(x+1,y-1)-2*lum(x-1,y)+2*lum(x+1,y)-lum(x-1,y+1)+lum(x+1,y+1);
const gy=-lum(x-1,y-1)-2*lum(x,y-1)-lum(x+1,y-1)+lum(x-1,y+1)+2*lum(x,y+1)+lum(x+1,y+1);
sobel=Math.hypot(gx,gy)*.25;
}signal[idx]=Math.max(dist,sobel);
}
const thresh=computeOtsuThreshold(signal),rawMask=new Uint8Array(w*h);
for(let i=0;i<w*h;i++)rawMask[i]=signal[i]>=thresh?1:0;
const openedMask=morphOpen(rawMask,w,h,4),coinMask=extractCentralComponent(openedMask,w,h),sealedMask=morphClose(fillInteriorHoles(coinMask,w,h),w,h,2);
const centroid=computeMaskCentroid(sealedMask,w,h),maxSearchR=Math.hypot(w,h)*.5,baseRadii=new Float32Array(360);
for(let deg=0;deg<360;deg++){
const rad=deg*Math.PI/180,ux=Math.cos(rad),uy=Math.sin(rad);let rMax=0;
for(let r=1;r<maxSearchR;r+=.5){const sx=Math.round(centroid.x+ux*r),sy=Math.round(centroid.y+uy*r);if(sx<0||sx>=w||sy<0||sy>=h)break;if(sealedMask[sy*w+sx]===1)rMax=r;}
baseRadii[deg]=rMax;
}
const bridgedRadii = closePolarRadiiSmart(baseRadii, lab, centroid, w, h, bgLab);
const bgTolerance = computeExteriorBgThreshold(bgDistances, sealedMask, w, h);
const snappedRadii = new Float32Array(360);
for (let deg = 0; deg < 360; deg++) {
  const roughR = bridgedRadii[deg];
  if (roughR < 8) {
    snappedRadii[deg] = roughR;
    continue;
  }
  const rad = (deg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const startR = Math.min(maxSearchR - 2, roughR + 2.5);
  const minR = Math.max(roughR - 11, roughR * 0.91);
  let lockedR = roughR;
  for (let r = startR; r >= minR; r -= 0.5) {
    const px = centroid.x + ux * r;
    const py = centroid.y + uy * r;
    const d0 = sampleBilinearScalar(bgDistances, w, h, px, py);
    const dInner = sampleBilinearScalar(bgDistances, w, h, px - ux * 1.8, py - uy * 1.8);
    if (d0 >= bgTolerance && dInner >= bgTolerance * 0.92) {
      lockedR = Math.max(minR, r - 0.9);
      break;
    }
  }
  snappedRadii[deg] = lockedR;
}
const smoothRadii=new Float32Array(360);
for(let i=0;i<360;i++){let sum=0,wSum=0;for(let k=-3;k<=3;k++){const idx=(i+k+360)%360,weight=Math.exp(-(k*k)/5);sum+=snappedRadii[idx]*weight;wSum+=weight;}smoothRadii[i]=sum/wSum;}
const scaleX=origW/w,scaleY=origH/h,fullPolygon:Point[]=[];let minX=origW,minY=origH,maxX=0,maxY=0;
for(let deg=0;deg<360;deg++){const rad=deg*Math.PI/180,fx=Math.max(0,Math.min(origW-1,(centroid.x+Math.cos(rad)*smoothRadii[deg])*scaleX)),fy=Math.max(0,Math.min(origH-1,(centroid.y+Math.sin(rad)*smoothRadii[deg])*scaleY));fullPolygon.push({x:fx,y:fy});if(fx<minX)minX=fx;if(fy<minY)minY=fy;if(fx>maxX)maxX=fx;if(fy>maxY)maxY=fy;}
const originalBounds={left:Math.floor(minX),top:Math.floor(minY),right:Math.ceil(maxX),bottom:Math.ceil(maxY)};
const coinW=originalBounds.right-originalBounds.left,coinH=originalBounds.bottom-originalBounds.top,rawSquareSize=Math.max(coinW,coinH)+paddingPx*2,outScale=Math.min(1,maxOutputSize/rawSquareSize),outSize=Math.round(rawSquareSize*outScale);
const coinCenterX=(originalBounds.left+originalBounds.right)/2,coinCenterY=(originalBounds.top+originalBounds.bottom)/2,offsetX=rawSquareSize/2-coinCenterX,offsetY=rawSquareSize/2-coinCenterY;
const croppedPolygon=fullPolygon.map(p=>({x:(p.x+offsetX)*outScale,y:(p.y+offsetY)*outScale})),interiorMask=rasterizePolygon(croppedPolygon,outSize,outSize),outData=new Uint8ClampedArray(outSize*outSize*4);
for(let y=0;y<outSize;y++){const srcY=Math.round(y/outScale-offsetY);if(srcY<0||srcY>=origH)continue;for(let x=0;x<outSize;x++){const pIdx=y*outSize+x;if(interiorMask[pIdx]===0)continue;const srcX=Math.round(x/outScale-offsetX);if(srcX<0||srcX>=origW)continue;const srcOffset=(srcY*origW+srcX)*4,dstOffset=pIdx*4;outData[dstOffset]=origData[srcOffset];outData[dstOffset+1]=origData[srcOffset+1];outData[dstOffset+2]=origData[srcOffset+2];outData[dstOffset+3]=255;}}
return {image:{width:outSize,height:outSize,data:outData},boundaryPolygon:croppedPolygon,centroid:{x:(centroid.x*scaleX+offsetX)*outScale,y:(centroid.y*scaleY+offsetY)*outScale},originalBounds};
}
function closePolarRadii(radii: Float32Array, windowDeg = 22): Float32Array {
  const n = radii.length;
  const dilated = new Float32Array(n);
  const closed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let maxR = 0;
    for (let k = -windowDeg; k <= windowDeg; k++) {
      const r = radii[(i + k + n) % n];
      if (r > maxR) maxR = r;
    }
    dilated[i] = maxR;
  }
  for (let i = 0; i < n; i++) {
    let minR = Infinity;
    for (let k = -windowDeg; k <= windowDeg; k++) {
      const r = dilated[(i + k + n) % n];
      if (r < minR) minR = r;
    }
    closed[i] = Math.max(radii[i], minR);
  }
  return closed;
}
function closePolarRadiiSmart(
  radii: Float32Array, lab: Float32Array, centroid: Point,
  w: number, h: number, bgLab: [number, number, number]
): Float32Array {
  const tightClosed = closePolarRadii(radii, 11);
  const wideClosed = closePolarRadii(radii, 24);
  const out = new Float32Array(360);
  for (let deg = 0; deg < 360; deg++) {
    if (wideClosed[deg] <= tightClosed[deg] + 0.5) {
      out[deg] = tightClosed[deg];
      continue;
    }
    const midR = (tightClosed[deg] + wideClosed[deg]) * 0.5;
    const rad = (deg * Math.PI) / 180;
    const sx = Math.max(2, Math.min(w - 3, Math.round(centroid.x + Math.cos(rad) * midR)));
    const sy = Math.max(2, Math.min(h - 3, Math.round(centroid.y + Math.sin(rad) * midR)));
    const idx = (sy * w + sx) * 3;
    const tex = localLuminanceStd(lab, w, h, sx, sy);
    const lDiff = Math.abs(lab[idx] - bgLab[0]);
    out[deg] = tex >= 3.0 || lDiff >= 9 ? wideClosed[deg] : tightClosed[deg];
  }
  return out;
}
function localLuminanceStd(lab:Float32Array,w:number,h:number,cx:number,cy:number):number{
let sum=0,sumSq=0,count=0;
for(let dy=-2;dy<=2;dy++){const y=cy+dy;if(y<0||y>=h)continue;for(let dx=-2;dx<=2;dx++){const x=cx+dx;if(x<0||x>=w)continue;const l=lab[(y*w+x)*3];sum+=l;sumSq+=l*l;count++;}}
const mean=sum/count;return Math.sqrt(Math.max(0,sumSq/count-mean*mean));
}
function downscaleBilinear(src:Uint8ClampedArray,srcW:number,srcH:number,dstW:number,dstH:number):Uint8ClampedArray{
const dst=new Uint8ClampedArray(dstW*dstH*4),xRatio=(srcW-1)/Math.max(1,dstW-1),yRatio=(srcH-1)/Math.max(1,dstH-1);
for(let y=0;y<dstH;y++){const sy=y*yRatio,y0=Math.floor(sy),y1=Math.min(srcH-1,y0+1),wy=sy-y0;
for(let x=0;x<dstW;x++){const sx=x*xRatio,x0=Math.floor(sx),x1=Math.min(srcW-1,x0+1),wx=sx-x0,i00=(y0*srcW+x0)*4,i10=(y0*srcW+x1)*4,i01=(y1*srcW+x0)*4,i11=(y1*srcW+x1)*4,out=(y*dstW+x)*4;
for(let c=0;c<3;c++){const top=src[i00+c]*(1-wx)+src[i10+c]*wx;const bot=src[i01+c]*(1-wx)+src[i11+c]*wx;dst[out+c]=Math.round(top*(1-wy)+bot*wy);}dst[out+3]=255;}}
return dst;
}
function rgbaToLab(rgba:Uint8ClampedArray,w:number,h:number):Float32Array{
const lab=new Float32Array(w*h*3);
for(let i=0;i<w*h;i++){let r=rgba[i*4]/255,g=rgba[i*4+1]/255,b=rgba[i*4+2]/255;
r=r>.04045?Math.pow((r+.055)/1.055,2.4):r/12.92;g=g>.04045?Math.pow((g+.055)/1.055,2.4):g/12.92;b=b>.04045?Math.pow((b+.055)/1.055,2.4):b/12.92;
let x=(r*.4124+g*.3576+b*.1805)/.95047,y=(r*.2126+g*.7152+b*.0722)/1.0,z=(r*.0193+g*.1192+b*.9505)/1.08883;
const f=(t:number)=>t>.008856?Math.cbrt(t):7.787*t+16/116,fx=f(x),fy=f(y),fz=f(z);
lab[i*3]=116*fy-16;lab[i*3+1]=500*(fx-fy);lab[i*3+2]=200*(fy-fz);}
return lab;}
function blurLab3x3(lab:Float32Array,w:number,h:number):Float32Array{
const out=new Float32Array(lab.length);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sL=0,sA=0,sB=0,count=0;
for(let dy=-1;dy<=1;dy++){const ny=y+dy;if(ny<0||ny>=h)continue;for(let dx=-1;dx<=1;dx++){const nx=x+dx;if(nx<0||nx>=w)continue;const idx=(ny*w+nx)*3;sL+=lab[idx];sA+=lab[idx+1];sB+=lab[idx+2];count++;}}
const o=(y*w+x)*3;out[o]=sL/count;out[o+1]=sA/count;out[o+2]=sB/count;}
return out;}
function sampleBorderLab(lab:Float32Array,w:number,h:number):[number,number,number]{
const ls:number[]=[],as:number[]=[],bs:number[]=[],margin=Math.max(4,Math.round(Math.min(w,h)*.04));
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const isBorder=x<margin||x>=w-margin||y<margin||y>=h-margin,isTopLeftGlareZone=x<w*.35&&y<h*.25;if(isBorder&&!isTopLeftGlareZone){const idx=(y*w+x)*3;ls.push(lab[idx]);as.push(lab[idx+1]);bs.push(lab[idx+2]);}}
const median=(arr:number[])=>{const sorted=arr.slice().sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]??0;};
return [median(ls),median(as),median(bs)];}
function computeOtsuThreshold(values:Float32Array):number{
let maxVal=1;for(let i=0;i<values.length;i++)if(values[i]>maxVal)maxVal=values[i];
const bins=256,hist=new Int32Array(bins);
for(let i=0;i<values.length;i++){const b=Math.min(bins-1,Math.floor((values[i]/maxVal)*(bins-1)));hist[b]++;}
let sum=0;for(let i=0;i<bins;i++)sum+=i*hist[i];let sumB=0,wB=0,maxVar=0,bestBin=0;const total=values.length;
for(let i=0;i<bins;i++){wB+=hist[i];if(wB===0)continue;const wF=total-wB;if(wF===0)break;sumB+=i*hist[i];const mB=sumB/wB,mF=(sum-sumB)/wF,variance=wB*wF*(mB-mF)*(mB-mF);if(variance>maxVar){maxVar=variance;bestBin=i;}}
return(bestBin/(bins-1))*maxVal;}
function morphDisk(mask:Uint8Array,w:number,h:number,radius:number,dilate:boolean):Uint8Array{
const out=new Uint8Array(w*h),r2=radius*radius,offsets:Array<[number,number]>=[];
for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(dx*dx+dy*dy<=r2)offsets.push([dx,dy]);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let result=dilate?0:1;for(let k=0;k<offsets.length;k++){const nx=x+offsets[k][0],ny=y+offsets[k][1];if(nx<0||nx>=w||ny<0||ny>=h){if(!dilate){result=0;break;}continue;}const val=mask[ny*w+nx];if(dilate&&val===1){result=1;break;}if(!dilate&&val===0){result=0;break;}}out[y*w+x]=result;}
return out;}
function morphOpen(mask:Uint8Array,w:number,h:number,radius:number):Uint8Array{return morphDisk(morphDisk(mask,w,h,radius,false),w,h,radius,true);}
function morphClose(mask:Uint8Array,w:number,h:number,radius:number):Uint8Array{return morphDisk(morphDisk(mask,w,h,radius,true),w,h,radius,false);}
function extractCentralComponent(mask:Uint8Array,w:number,h:number):Uint8Array{
const visited=new Uint8Array(w*h),queue=new Int32Array(w*h);let bestScore=-1,bestPixels:number[]=[];const cx=w/2,cy=h/2,maxDist=Math.hypot(cx,cy);
for(let i=0;i<w*h;i++){if(mask[i]===0||visited[i])continue;let head=0,tail=0;queue[tail++]=i;visited[i]=1;const component:number[]=[];let sumX=0,sumY=0;
while(head<tail){const curr=queue[head++];component.push(curr);const x=curr%w,y=(curr-x)/w;sumX+=x;sumY+=y;const neighbors=[curr-1,curr+1,curr-w,curr+w];for(let n=0;n<4;n++){const next=neighbors[n];if(next<0||next>=w*h||visited[next]||mask[next]===0)continue;const nx=next%w;if(Math.abs(nx-x)>1)continue;visited[next]=1;queue[tail++]=next;}}
const meanX=sumX/component.length,meanY=sumY/component.length,centerWeight=1-Math.min(.8,Math.hypot(meanX-cx,meanY-cy)/maxDist),score=component.length*centerWeight;if(score>bestScore){bestScore=score;bestPixels=component;}}
const out=new Uint8Array(w*h);for(let i=0;i<bestPixels.length;i++)out[bestPixels[i]]=1;return out;}
function fillInteriorHoles(mask:Uint8Array,w:number,h:number):Uint8Array{
const exterior=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
for(let x=0;x<w;x++){if(mask[x]===0&&!exterior[x]){exterior[x]=1;queue[tail++]=x;}const bot=(h-1)*w+x;if(mask[bot]===0&&!exterior[bot]){exterior[bot]=1;queue[tail++]=bot;}}
for(let y=0;y<h;y++){const left=y*w;if(mask[left]===0&&!exterior[left]){exterior[left]=1;queue[tail++]=left;}const right=y*w+(w-1);if(mask[right]===0&&!exterior[right]){exterior[right]=1;queue[tail++]=right;}}
while(head<tail){const curr=queue[head++],x=curr%w,neighbors=[curr-1,curr+1,curr-w,curr+w];for(let n=0;n<4;n++){const next=neighbors[n];if(next<0||next>=w*h||exterior[next]||mask[next]===1)continue;const nx=next%w;if(Math.abs(nx-x)>1)continue;exterior[next]=1;queue[tail++]=next;}}
const filled=new Uint8Array(w*h);for(let i=0;i<w*h;i++)filled[i]=exterior[i]===1?0:1;return filled;}
function computeMaskCentroid(mask:Uint8Array,w:number,h:number):Point{
let sumX=0,sumY=0,count=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]===1){sumX+=x;sumY+=y;count++;}
return count>0?{x:sumX/count,y:sumY/count}:{x:w/2,y:h/2};}
function computeExteriorBgThreshold(
  bgDistances: Float32Array, sealedMask: Uint8Array, w: number, h: number
): number {
  const exteriorDists: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (sealedMask[i] === 0) exteriorDists.push(bgDistances[i]);
  }
  if (exteriorDists.length === 0) return 15;
  exteriorDists.sort((a, b) => a - b);
  const p85 = exteriorDists[Math.floor(exteriorDists.length * 0.85)];
  return Math.max(12, Math.min(26, p85 * 0.95));
}
function sampleBilinearScalar(arr:Float32Array,w:number,h:number,x:number,y:number):number{
const cx=Math.max(0,Math.min(w-1.001,x)),cy=Math.max(0,Math.min(h-1.001,y)),x0=Math.floor(cx),y0=Math.floor(cy),wx=cx-x0,wy=cy-y0,v00=arr[y0*w+x0],v10=arr[y0*w+x0+1],v01=arr[(y0+1)*w+x0],v11=arr[(y0+1)*w+x0+1];
return(v00*(1-wx)+v10*wx)*(1-wy)+(v01*(1-wx)+v11*wx)*wy;}
function rasterizePolygon(polygon:Point[],w:number,h:number):Uint8Array{
const mask=new Uint8Array(w*h),n=polygon.length;if(n<3)return mask;
for(let y=0;y<h;y++){const py=y+.5,nodes:number[]=[];let j=n-1;for(let i=0;i<n;i++){const yi=polygon[i].y,yj=polygon[j].y,xi=polygon[i].x,xj=polygon[j].x;if((yi<py&&yj>=py)||(yj<py&&yi>=py))nodes.push(xi+((py-yi)/(yj-yi))*(xj-xi));j=i;}
nodes.sort((a,b)=>a-b);for(let i=0;i<nodes.length-1;i+=2){const startX=Math.max(0,Math.ceil(nodes[i]-.5)),endX=Math.min(w-1,Math.floor(nodes[i+1]-.5));for(let x=startX;x<=endX;x++)mask[y*w+x]=1;}}
return mask;}

