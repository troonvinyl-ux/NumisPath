import { getBackend } from '@/lib/backend';
import { verifyScope,record,type Scope } from '@/lib/sharedCoins';
import { normalizeCoinCandidate } from '@/lib/coinProfile';
import type { OpportunityCoin } from '@/types/opportunities';
export async function photoData(file:File){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('Choose JPEG, PNG or WebP up to 10 MB.');return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Photo could not be read.'));reader.readAsDataURL(file);});}
export async function cropPhoto(src:string,coin:OpportunityCoin){
 const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image(),timer=setTimeout(()=>{i.onload=i.onerror=null;i.src='';reject(new Error('Auction image timed out. Upload a permitted copy or retry.'));},20000);i.crossOrigin='anonymous';i.onload=()=>{clearTimeout(timer);if(i.naturalWidth*i.naturalHeight>48_000_000)reject(new Error('Use an image below 48 megapixels.'));else resolve(i);};i.onerror=()=>{clearTimeout(timer);reject(new Error('Auction photo cannot be processed directly. Upload a permitted copy.'));};i.src=src;});
 const canvas=document.createElement('canvas'),w=Math.max(1,image.naturalWidth*coin.width),h=Math.max(1,image.naturalHeight*coin.height),scale=Math.min(1,1024/Math.max(w,h));canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Photo canvas unavailable.');ctx.drawImage(image,image.naturalWidth*coin.x,image.naturalHeight*coin.y,w,h,0,0,canvas.width,canvas.height);
 const data=canvas.toDataURL('image/jpeg',.65);canvas.width=canvas.height=0;if(data.length>800000)throw new Error('Crop exceeds identification limit. Use a smaller copy.');return data;
}
export async function identifyAuctionCrop(scope:Scope,image:string,description:string){
 await verifyScope(scope);
 const result=await getBackend().functions.invoke('swish-identify',{body:{tenantId:scope.tenantId,tenant_id:scope.tenantId,nicheId:'coins',specialistId:'coins',images:[image],imageLabels:['Single visible auction coin face; side unconfirmed'],existingImageUrls:[],knownAttributes:{customNotes:'Auctioneer context is an unverified hypothesis: '+description.slice(0,2000)},acquisitionContext:'NumisPath opportunity review. One physical coin crop, ONE visible face only. Never invent reverse, unseen date or legend. Preserve irregular/square/hammered shapes. Record visible legends, marks, labels and damage; proposed attribution is not authentication. Cross-reference Numista through the existing coin pipeline; explain missing evidence.'}});
 if(result.error)throw new Error('SWISH identification unavailable: '+result.error.message);await verifyScope(scope);
 const raw=record(result.data),body=Object.keys(record(raw.result)).length?record(raw.result):raw;
 if(raw.error||body.error||raw.success===false||body.unable_to_identify)throw new Error(String(raw.error||body.error||'No reliable attribution. Request further photos.'));
 const candidate=normalizeCoinCandidate(record(Array.isArray(body.candidates)?body.candidates[0]:body.identification||body),raw);return {candidate,raw};
}
export async function photoHash(src:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src))),b=>b.toString(16).padStart(2,'0')).join('');}
