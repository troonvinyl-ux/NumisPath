import type { TraceOptions, TracePoint, TraceRaster, TraceState } from '@/pages/studio/fence-engine';
export type { TracePoint, TraceRaster };
export const TRACEPATH_VERSION='0.2.0';
export interface TighteningOptions { passes:number; searchBand:number; minimumSignal:number; minimumSupport:number; maximumUnresolvedLength:number; stability:number }
export const DEFAULT_TIGHTENING:TighteningOptions={passes:8,searchBand:6,minimumSignal:2.2,minimumSupport:.97,maximumUnresolvedLength:6,stability:.12};
export interface BoundaryEvidence { point:TracePoint; strength:number; confidence:number; score:number; reliable:boolean; representation:string; displacement:number; inferred:boolean; rejected:boolean; reason:string }
export interface RefinementPass { index:number; band:number; meanMovement:number; maximumMovement:number; supportedFraction:number; inferredFraction:number; unresolvedLength:number; rejected:number; points:TracePoint[]; evidence:BoundaryEvidence[]; elapsedMs:number }
export interface PerimeterValidation { closed:boolean; simple:boolean; withinFrame:boolean; area:number; perimeter:number; supportedFraction:number; inferredFraction:number; longestUnresolved:number; intersections:[number,number][]; approved:boolean; reasons:string[] }
export interface TracePathResult { version:string; initial:TraceState; initialTimeMs:number; refinementTimeMs:number; processingTimeMs:number; passes:RefinementPass[]; points:TracePoint[]; evidence:BoundaryEvidence[]; validation:PerimeterValidation; seedMode:'manual'|'automatic'; seedAttempts:number; initialRepresentation:string; warnings:string[] }
export interface TracePathRequest { processing:TraceRaster; original:TraceRaster; mode:'manual'|'automatic'|'refine'; guide:TracePoint[]; traceOptions:TraceOptions; options:TighteningOptions; initial?:TraceState; initialTimeMs?:number; truth?:Uint8Array; sourceName:string; decodingMs:number }
export interface TraceArtifact { id:string; label:string; blob:Blob; width:number; height:number }
export interface ReferenceAccuracy { iou:number; precision:number; recall:number; dice:number; boundaryPrecision:number; boundaryRecall:number; tolerance:number; falsePositive:number; falseNegative:number }
export interface TracePathOutput { configuration:{options:TighteningOptions;traceOptions:TraceOptions;guide:TracePoint[]}; result:TracePathResult; artifacts:TraceArtifact[]; renderingTimeMs:number; maskTimeMs:number; pngTimeMs:number; totalTimeMs:number; accuracy?:ReferenceAccuracy; sourceName:string; decodingMs:number; originalWidth:number; originalHeight:number; processingWidth:number; processingHeight:number; referenceVerified:boolean }
export interface TraceProgress { stage:string; pass?:number; passes?:number; movement?:number }
export type TraceWorkerMessage={kind:'progress';progress:TraceProgress}|{kind:'result';output:TracePathOutput}|{kind:'error';message:string};
