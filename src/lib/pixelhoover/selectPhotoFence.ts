import { detectCoinFence, type Point, type RawImageBuffer } from '@/lib/pixelhoover/removeCoinBackground';
import { locateRimSeed, type RimSeed } from '@/lib/pixelhoover/locateRimSeed';
import { recoverSevenFoldRim, type SymmetricFence } from '@/lib/pixelhoover/sevenFoldRim';
interface FenceResult { fence:RimSeed; symmetric:boolean }
interface FenceDetectors {
 primary:(image:RawImageBuffer)=>RimSeed;
 material:(image:RawImageBuffer)=>RimSeed|undefined;
 recover:(image:RawImageBuffer,polygon:readonly Point[],centroid:Point)=>SymmetricFence|undefined;
}
const DETECTORS:FenceDetectors={primary:detectCoinFence,material:locateRimSeed,recover:recoverSevenFoldRim};
/** An expected failure of the primary detector must not skip independent rim evidence.
 * A material seed alone is NEVER sufficient to export a coin or regularize its outline. */
export function selectPhotoFence(image:RawImageBuffer,detectors:FenceDetectors=DETECTORS):FenceResult {
 let primary:RimSeed|undefined,primaryFailure:unknown;
 try { primary=detectors.primary(image); } catch(error) { primaryFailure=error; }
 if(primary){
  const recovered=detectors.recover(image,primary.originalPolygon,primary.originalCentroid);
  if(recovered)return {fence:recovered,symmetric:true};
 }
 let material:RimSeed|undefined;
 try { material=detectors.material(image); } catch { /* Ambiguous region segmentation is an expected photo failure. */ }
 if(material){
  const recovered=detectors.recover(image,material.originalPolygon,material.originalCentroid);
  if(recovered)return {fence:recovered,symmetric:true};
 }
 if(primary)return {fence:primary,symmetric:false};
 throw primaryFailure instanceof Error?primaryFailure:new Error('No reliable coin outline found. Retake with a contrasting background.');
}
