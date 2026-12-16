export interface StudioZoomRange { min:number;max:number;step:number }
export interface StudioFrame { x:number;y:number;width:number;height:number }
export const DIGITAL_ZOOM_RANGE:StudioZoomRange={min:1,max:4,step:0.1};
export function usableStudioZoom(value:unknown):StudioZoomRange|undefined {
 if(!value||typeof value!=='object')return undefined;
 const range=value as Partial<StudioZoomRange>;
 if(typeof range.min!=='number'||typeof range.max!=='number'||!Number.isFinite(range.min)||!Number.isFinite(range.max)||range.min<=0||range.max<=range.min)return undefined;
 return {min:range.min,max:range.max,step:typeof range.step==='number'&&Number.isFinite(range.step)&&range.step>0?range.step:0.1};
}
export function boundStudioZoom(value:number,range:StudioZoomRange):number {
 if(!Number.isFinite(value))return range.min;
 const clamped=Math.max(range.min,Math.min(range.max,value));
 return Number(Math.max(range.min,Math.min(range.max,range.min+Math.round((clamped-range.min)/range.step)*range.step)).toFixed(4));
}
/** Match the sensor still to the live preview, then use the same digital centre crop. */
export function studioFrame(width:number,height:number,previewWidth:number,previewHeight:number,zoom=1):StudioFrame {
 if([width,height,previewWidth,previewHeight].some(n=>!Number.isFinite(n)||n<=0))throw new Error('Wait for a usable camera frame.');
 const ratio=previewWidth/previewHeight,baseWidth=Math.min(width,height*ratio),baseHeight=Math.min(height,width/ratio);
 const factor=boundStudioZoom(zoom,DIGITAL_ZOOM_RANGE),cropWidth=baseWidth/factor,cropHeight=baseHeight/factor;
 return {x:(width-cropWidth)/2,y:(height-cropHeight)/2,width:cropWidth,height:cropHeight};
}
export function studioOutputSize(frame:StudioFrame):{width:number;height:number} {
 const scale=Math.min(1,Math.sqrt(12_000_000/(frame.width*frame.height)));
 return {width:Math.max(1,Math.floor(frame.width*scale)),height:Math.max(1,Math.floor(frame.height*scale))};
}
