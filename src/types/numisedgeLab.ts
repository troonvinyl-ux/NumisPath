import type { Accuracy, AlgorithmId, AlgorithmResult, Parameters, Raster } from '@/lib/numisedge';
export interface LabSource { name:string; image:Raster; processing:Raster; originalUrl:string; truth?:Uint8Array; truthVerified:boolean; provenance:string; decodingMs:number }
export interface LabSettings { version:string; parameters:Record<AlgorithmId,Parameters>; cleanup:boolean; resolution:number; tolerance:number }
export interface LabImage { id:string; label:string; url:string; width:number; height:number }
export interface LabResult { variant?:'baseline'|'analysis'; result:AlgorithmResult; images:LabImage[]; output?:LabImage; rawOutput?:LabImage; accuracy?:Accuracy; sourceAccuracy?:Accuracy; parameters:Parameters; cleanup:boolean; timings:{decodingMs:number;algorithmMs:number;maskGenerationMs:number;projectionMs:number;renderingMs:number;pngMs:number}; error?:string; executionFailed?:boolean }
export interface LabRequest { id:AlgorithmId; original:Raster; processing:Raster; truth?:Uint8Array; parameters:Parameters; cleanup:boolean; tolerance:number }
export interface LabWorkerOutput { result:AlgorithmResult; rendered:Raster|null; rawRendered:Raster|null; accuracy?:Accuracy; sourceAccuracy?:Accuracy; projectionMs:number; renderingMs:number; error?:string }
