import type {PreparedPair,Morphology} from './swishDatasetService';
import {sha256} from './swishDatasetService';
import type {LabEngineVersion} from './engineConfig';

// ZIP STORE: original encoded bytes and already-lossless PNGs are not recompressed.
const CRC_TABLE=Uint32Array.from({length:256},(_,v)=>{let c=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function crc32(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^CRC_TABLE[(c^b)&255];return (c^0xffffffff)>>>0;}
export async function storeZip(entries:{name:string;blob:Blob}[]){
 const chunks:BlobPart[]=[],directory:BlobPart[]=[];let offset=0,directorySize=0;
 for(const {name,blob} of entries){
  const filename=new TextEncoder().encode(name),data=new Uint8Array(await blob.arrayBuffer()),crc=crc32(data),n=data.length;
  const header=new Uint8Array(30+filename.length),h=new DataView(header.buffer);
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,n,true);h.setUint32(22,n,true);h.setUint16(26,filename.length,true);header.set(filename,30);
  chunks.push(header,blob);
  const central=new Uint8Array(46+filename.length),c=new DataView(central.buffer);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,n,true);c.setUint32(24,n,true);c.setUint16(28,filename.length,true);c.setUint32(42,offset,true);central.set(filename,46);
  directory.push(central);directorySize+=central.length;offset+=header.length+n;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,directorySize,true);e.setUint32(16,offset,true);
 return new Blob([...chunks,...directory,end],{type:'application/zip'});
}
export async function buildLocalReviewArchive(o:{original:File;pair:PreparedPair;operatorId:string;engineVersion:LabEngineVersion;holdout:boolean;morphology:Morphology;width:number;height:number;approved:boolean}){
 if(!o.approved||!o.pair.stats.valid||o.pair.verified.length!==o.width*o.height)throw Error('Approve a valid full-resolution mask first.');
 const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 if(!ext[o.original.type])throw Error('Unsupported original.');
 const originalName='original_rgb.'+ext[o.original.type],rawName='raw_prediction_mask.png',verifiedName='ground_truth_mask.png';
 const manifest={coin_id:crypto.randomUUID(),timestamp:new Date().toISOString(),engine_version:o.engineVersion,status:'local_review_only',is_benchmark_holdout:o.holdout,coin_morphology:o.morphology,human_correction_diff_percent:o.pair.stats.diffPercent,operator_id:o.operatorId,width:o.width,height:o.height,decode_orientation:'EXIF-applied',source_sha256:await sha256(o.original),raw_mask_sha256:await sha256(o.pair.rawPng),verified_mask_sha256:await sha256(o.pair.verifiedPng),assets:{original:originalName,raw_prediction_mask:rawName,verified_mask:verifiedName}};
 return storeZip([{name:originalName,blob:o.original},{name:rawName,blob:o.pair.rawPng},{name:verifiedName,blob:o.pair.verifiedPng},{name:'manifest.json',blob:new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'})}]);
}
