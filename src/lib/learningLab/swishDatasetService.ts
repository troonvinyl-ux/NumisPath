import {getBackendAsync} from '@/lib/backend';
import {isLabEngineVersion,type LabEngineVersion} from './engineConfig';
export type Morphology='round'|'hammered'|'square'|'irregular';
export type PreparedPair={rawPng:Blob;verifiedPng:Blob;stats:{diffPercent:number;valid:boolean};verified:Uint8Array};
export type VerifiedManifest={
 coin_id:string;timestamp:string;engine_version:LabEngineVersion;status:'verified';
 is_benchmark_holdout:boolean;coin_morphology:Morphology;human_correction_diff_percent:number;operator_id:string;
 width:number;height:number;source_sha256:string;raw_mask_sha256:string;verified_mask_sha256:string;
 decode_orientation:'EXIF-applied';assets:{original_url:string;raw_prediction_mask_url:string;verified_mask_url:string;manifest_url:string};
};
export async function assertLabOwner(expectedId:string){
 const client=await getBackendAsync();
 const user=await client.auth.getUser();
 if(user.error||user.data.user?.id!==expectedId)throw Error('Sign in with the SWISH owner account.');
 const role=await client.rpc('swish_is_platform_owner');
 if(role.error||role.data!==true)throw Error('SWISH owner access required.');
 return client;
}
export async function sha256(blob:Blob){
 const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function recommendedHoldout(file:File){
 // Stable assignment per exact original; ~18% over a diverse corpus.
 const hash=await sha256(file);return parseInt(hash.slice(0,8),16)/0x100000000<.18;
}
const types:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
export async function approveDatasetPair(options:{original:File;pair:PreparedPair;operatorId:string;approved:boolean;engineVersion:LabEngineVersion;holdout:boolean;morphology:Morphology;width:number;height:number}){
 const {original,pair,operatorId,approved,engineVersion,holdout,morphology,width,height}=options;
 if(!approved||!pair.stats.valid||!isLabEngineVersion(engineVersion)||!types[original.type])throw Error('A full, human-reviewed binary mask and original photograph are required.');
 if(pair.verified.length!==width*height)throw Error('The verified mask does not match the original.');
 const client=await assertLabOwner(operatorId);
 const [sourceHash,rawHash,verifiedHash]=await Promise.all([sha256(original),sha256(pair.rawPng),sha256(pair.verifiedPng)]);
 const reserved=await client.rpc('swish_numisedge_reserve_sample',{
  p_approved:true,p_sha256:sourceHash,p_raw_sha256:rawHash,p_verified_sha256:verifiedHash,
  p_engine:engineVersion,p_holdout:holdout,p_morphology:morphology,p_diff:pair.stats.diffPercent,
  p_width:width,p_height:height,p_extension:types[original.type]
 });
 if(reserved.error)throw Error('Dataset reservation failed: '+reserved.error.message);
 const result=reserved.data as {manifest:VerifiedManifest;paths:{original:string;raw:string;verified:string;manifest:string};already_verified:boolean};
 if(!result?.manifest||!result.paths||result.manifest.operator_id!==operatorId)throw Error('Invalid reservation from SWISH.');
 if(result.already_verified)return result.manifest;
 const store=client.storage.from('item-originals');
 const manifestBlob=new Blob([JSON.stringify(result.manifest,null,2)],{type:'application/json'});
 const files:[string,Blob][]=[[result.paths.original,original],[result.paths.raw,pair.rawPng],[result.paths.verified,pair.verifiedPng],[result.paths.manifest,manifestBlob]];
 for(const [path,blob] of files){
  // Auth rechecked at each write. Never replace an existing asset.
  await assertLabOwner(operatorId);
  const response=await store.upload(path,blob,{contentType:blob.type,upsert:false});
  // Require exact private readback before finalization. On retry, accept an
  // already-existing object only when the persisted bytes match exactly.
  const found=await store.download(path);
  if(found.error||!found.data||await sha256(found.data)!==await sha256(blob)){
   throw Error(response.error?'Private dataset upload failed: '+response.error.message:'Private dataset readback did not match uploaded bytes.');
  }
 }
 await assertLabOwner(operatorId);
 const finalized=await client.rpc('swish_numisedge_finalize_sample',{p_coin_id:result.manifest.coin_id,p_approved:true});
 if(finalized.error)throw Error('Approval not recorded: '+finalized.error.message);
 return finalized.data as VerifiedManifest;
}
