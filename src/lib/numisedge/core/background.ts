import type { Raster } from './types';
import { perimeter, distance, markers } from './image-data';
/** Deterministic k-means of perimeter CIELAB samples, independently usable by colour methods. */
export function backgroundModel(image:Raster,colours:Float32Array,band:number,k=4):{centres:number[];indices:number[]} {
 const indices=perimeter(image,band),centres:number[]=[];centres.push(...colours.subarray(indices[0]*3,indices[0]*3+3));
 for(let j=1;j<k;j++){let best=indices[0],max=-1;for(const i of indices){let d=Infinity;for(let c=0;c<centres.length;c+=3)d=Math.min(d,distance(colours,i*3,centres,c));if(d>max){max=d;best=i;}}centres.push(...colours.subarray(best*3,best*3+3));}
 for(let iteration=0;iteration<6;iteration++){const sums=new Float64Array(k*3),counts=new Uint32Array(k);for(const i of indices){let selected=0,min=Infinity;for(let c=0;c<k;c++){const d=distance(colours,i*3,centres,c*3);if(d<min){min=d;selected=c;}}counts[selected]++;for(let c=0;c<3;c++)sums[selected*3+c]+=colours[i*3+c];}for(let c=0;c<k;c++)if(counts[c])for(let j=0;j<3;j++)centres[c*3+j]=sums[c*3+j]/counts[c];}
 return {centres,indices};
}
export function nearest(colours:Float32Array,i:number,centres:number[]):number {let min=Infinity;for(let c=0;c<centres.length;c+=3)min=Math.min(min,distance(colours,i*3,centres,c));return min;}
export const sampleDiagnostic=(image:Raster,indices:number[])=>markers(image,indices,'samples','Perimeter background sample positions (original colours)');
