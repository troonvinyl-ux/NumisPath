export interface ControlRaster { width:number; height:number; data:Uint8ClampedArray|Uint8Array }
export interface ControlCheck { pass:boolean; expectedCount:number; retained:number; missing:number; extra:number; altered:number; exactDimensions:boolean }
export function scoreControl(actual:ControlRaster,expected:ControlRaster):ControlCheck;
