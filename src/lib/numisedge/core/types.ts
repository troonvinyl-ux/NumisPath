export const NUMISEDGE_VERSION = '0.4.0-experimental';
export type AlgorithmId = 'colour' | 'region' | 'gradient' | 'texture' | 'radial' | 'outline' | 'threshold' | 'outside';
export interface Raster { width:number; height:number; data:Uint8ClampedArray }
export interface Point { x:number; y:number }
export interface Bounds { left:number; top:number; right:number; bottom:number }
export type Parameters = Record<string,number|string|boolean>;
export interface DiagnosticImage extends Raster { id:string; label:string }
export interface RadialCandidate { radius:number; score:number; gradient:number; highlight:number; shadow:number }
export interface RadialProfile { angle:number; intensities:number[]; candidates:RadialCandidate[]; selectedRadius:number|null; confidence:number }
export interface RawDetection { mask:Uint8Array; confidence:number; warnings:string[]; diagnostics:DiagnosticImage[]; profiles?:RadialProfile[]; failed?:boolean }
export interface MaskStatistics { regions:number; holes:number; boundaryClosed:boolean; boundaryValid:boolean }
export interface AlgorithmResult {
 algorithmId:AlgorithmId; algorithmVersion:string; processingTimeMs:number;
 timings:{algorithmMs:number;maskGenerationMs:number}; imageWidth:number; imageHeight:number;
 foregroundMask:Uint8Array; rawForegroundMask:Uint8Array; boundaryCoordinates:Point[]; contours:Point[][];
 boundingBox:Bounds|null; foregroundPixelCount:number; foregroundCoverage:number; confidence:number;
 warnings:string[]; diagnosticImages:DiagnosticImage[]; success:boolean; statistics:MaskStatistics; profiles?:RadialProfile[];
}
export interface Accuracy { iou:number; dice:number; precision:number; recall:number; falsePositive:number; falseNegative:number; boundaryAccuracy:number; boundaryTolerancePx:number }
export interface Algorithm { id:AlgorithmId; version:string; run:(image:Raster,parameters:Parameters)=>RawDetection }
export interface ParameterDefinition { key:string; label:string; value:number|string|boolean; min?:number; max?:number; step?:number; options?:string[] }
export interface RenderedImage extends Raster { sourceBounds:Bounds }
