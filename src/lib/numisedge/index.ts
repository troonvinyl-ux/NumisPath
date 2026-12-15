import type { Algorithm, AlgorithmId, AlgorithmResult, Raster, Parameters } from './core/types';
import { NUMISEDGE_VERSION } from './core/types';
import { colourSegmentation } from './algorithms/colour-segmentation';
import { backgroundRegionGrowing } from './algorithms/background-region-growing';
import { gradientContour } from './algorithms/gradient-contour';
import { textureSegmentation } from './algorithms/texture-segmentation';
import { adaptiveThresholdContour } from './algorithms/adaptive-threshold-contour';
import { outsideInBoundary } from './algorithms/outside-in-boundary';
import { outlineFill } from './algorithms/outline-fill';
import { radialOpticalBoundary } from './algorithms/radial-optical-boundary';
import { validateRaster, binary } from './core/image-data';
import { components, bounds, keepCentral } from './core/mask';
import { contours, overlay } from './core/contour';
import { validateParameters } from './parameters';
export * from './core/types';
export { defaults, allDefaults, ALGORITHM_LABELS, PARAMETER_DEFINITIONS, FOCUSED_ALGORITHMS } from './parameters';
export { validateParameters };
export { accuracy } from './core/metrics';
export { render, projectMask } from './core/renderer';
export const ALGORITHMS:Record<AlgorithmId,Algorithm>={colour:colourSegmentation,region:backgroundRegionGrowing,gradient:gradientContour,texture:textureSegmentation,radial:radialOpticalBoundary,outline:outlineFill,threshold:adaptiveThresholdContour,outside:outsideInBoundary};
export function processImage(id:AlgorithmId,image:Raster,parameters:Parameters={},cleanup=false):AlgorithmResult {
 validateRaster(image);if(!ALGORITHMS[id])throw new Error('Unknown NumisEdge algorithm.');const p=validateParameters(id,parameters),start=performance.now();
 // Each method receives only the original immutable raster and its own configuration.
 const raw=ALGORITHMS[id].run(image,p),algorithmMs=performance.now()-start,maskStart=performance.now();
 if(raw.mask.length!==image.width*image.height)throw new Error('Invalid algorithm mask length.');
 const mask=cleanup?keepCentral(raw.mask,image.width,image.height):raw.mask.slice(),count=mask.reduce((s,v)=>s+v,0),box=bounds(mask,image.width,image.height),outline=contours(mask,image.width,image.height);
 const regions=components(mask,image.width,image.height),holes=components(mask,image.width,image.height,0).filter(c=>!c.touchesEdge).length;
 const closed=outline.loops.length>0&&outline.loops.every(loop=>loop.length>3&&loop[0].x===loop[loop.length-1].x&&loop[0].y===loop[loop.length-1].y),warnings=[...raw.warnings];
 if(regions.length!==1)warnings.push(`${regions.length} disconnected foreground regions; inspect every retained object.`);
 if(regions.some(c=>c.touchesEdge))warnings.push('Foreground touches image perimeter; the full object may not be isolated.');
 if(holes)warnings.push(`${holes} foreground holes: possible removed physical coin pixels.`);
 if(!outline.valid)warnings.push('Ambiguous grid junction or unclosed contour; boundary marked invalid.');
 if(cleanup)warnings.push('Shared optional component selection enabled; raw mask remains available.');
 const diagnosticImages=[...raw.diagnostics,binary(image,raw.mask,'raw-mask','Uncleaned algorithm mask'),...(cleanup?[{...overlay(image,contours(raw.mask,image.width,image.height).loops),id:'raw-boundary',label:'Uncleaned boundary hypothesis'}]:[]),binary(image,mask,'mask','Final mask (cleanup setting disclosed)'),overlay(image,outline.loops)];
 const maskGenerationMs=performance.now()-maskStart;
 return {algorithmId:id,algorithmVersion:NUMISEDGE_VERSION+' / '+ALGORITHMS[id].version,processingTimeMs:algorithmMs+maskGenerationMs,timings:{algorithmMs,maskGenerationMs},imageWidth:image.width,imageHeight:image.height,foregroundMask:mask,rawForegroundMask:raw.mask,boundaryCoordinates:outline.loops[0]??[],contours:outline.loops,boundingBox:box,foregroundPixelCount:count,foregroundCoverage:count/mask.length,confidence:raw.confidence,warnings,diagnosticImages,success:!raw.failed&&count>0&&count<mask.length&&outline.valid&&closed,statistics:{regions:regions.length,holes,boundaryClosed:closed,boundaryValid:outline.valid},profiles:raw.profiles};
}
