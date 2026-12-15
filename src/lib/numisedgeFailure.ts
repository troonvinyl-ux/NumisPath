import { NUMISEDGE_VERSION, type AlgorithmId, type Parameters } from '@/lib/numisedge';
import type { LabResult, LabSource } from '@/types/numisedgeLab';
export function failedExperiment(id:AlgorithmId,source:LabSource,parameters:Parameters,cleanup:boolean,error:string):LabResult {
 const {width,height}=source.processing,mask=new Uint8Array(width*height);
 return {result:{algorithmId:id,algorithmVersion:NUMISEDGE_VERSION,processingTimeMs:0,timings:{algorithmMs:0,maskGenerationMs:0},imageWidth:width,imageHeight:height,foregroundMask:mask,rawForegroundMask:mask.slice(),boundaryCoordinates:[],contours:[],boundingBox:null,foregroundPixelCount:0,foregroundCoverage:0,confidence:0,warnings:[error,'Execution failed; zero timings are unavailable measurements, not a benchmark. No fallback was run.'],diagnosticImages:[],success:false,statistics:{regions:0,holes:0,boundaryClosed:false,boundaryValid:false}},images:[],parameters:{...parameters},cleanup,timings:{decodingMs:source.decodingMs,algorithmMs:0,maskGenerationMs:0,projectionMs:0,renderingMs:0,pngMs:0},error,executionFailed:true};
}
