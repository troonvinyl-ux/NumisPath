export interface HooverRaster { width:number; height:number; data:Uint8ClampedArray }
export interface HooverOptions { saturation:number; brightness:number; brush:number }
export const DEFAULT_HOOVER_OPTIONS:HooverOptions={saturation:38,brightness:45,brush:8};
export const PIXEL_HOOVER_VERSION='pixel-hoover-quad-1.0.0';
export interface HooverRegion { left:number; top:number; right:number; bottom:number }
export interface HooverRobot extends HooverRegion { id:number; x:number; y:number; vx:number; vy:number; radius:number; consumed:number; mode:'bounce'|'directed'|'idle'; steps:number; redeployments:number; memoryCells:number }
export type HooverStatus='cleaning'|'complete'|'no-background'|'no-foreground';
export interface HooverStats { status:HooverStatus; width:number; height:number; eligible:number; consumed:number; remaining:number; protectedInterior:number; retainedOpaque:number; radius:number; processingMs:number; activeMs:number; robots:HooverRobot[] }
export interface HooverSnapshot { stats:HooverStats; preview:HooverRaster }
export interface HooverSource { name:string; raster:HooverRaster; url:string }
export interface HooverArtifact { id:'transparent'|'centred'|'white'; label:string; width:number; height:number; blob:Blob; url:string }
export interface HooverResult { stats:HooverStats; artifacts:HooverArtifact[]; encodingMs:number }
export type HooverCommand={kind:'start';image:HooverRaster;options:HooverOptions;speed:number;animated:boolean}|{kind:'pause'}|{kind:'resume'}|{kind:'pace';speed:number;animated:boolean};
export type HooverMessage={kind:'progress';snapshot:HooverSnapshot}|{kind:'paused';stats:HooverStats}|{kind:'done';stats:HooverStats;mask:Uint8Array}|{kind:'error';message:string};
