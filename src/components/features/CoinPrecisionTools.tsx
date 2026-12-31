import PrecisionTools,{type Preview,type Correction,type Face,type TraceEvidence} from './PrecisionTools';
import {getBackend} from '@/lib/backend';
import {coinScope,verifyScope} from '@/lib/sharedCoins';
import {archiveNumisEdgeOriginal,numisEdgeDigest} from '@swish/lib/numisEdgeOriginal';
import {numisEdgeProcessingCopy} from '@swish/lib/numisEdgeInput';
import {precisionError} from '@/lib/precisionError';
export default function CoinPrecisionTools({faces,onMeasure,onUse}:{faces?:Face[];onMeasure?:(mm:string)=>void;onUse?:(face:Face,result:Correction)=>void|Promise<void>}){
 const prepare=async(file:Blob,face?:Face):Promise<Preview>=>{
  const scope=await coinScope(),sb=getBackend(),signal=AbortSignal.timeout(90000),check=()=>verifyScope(scope),url=URL.createObjectURL(file);
  try{const source=face?.itemId&&face.originalUri?{itemId:face.itemId,originalUri:face.originalUri,sourceHash:await numisEdgeDigest(file)}:{originalPath:(await archiveNumisEdgeOriginal(sb,scope,url,signal,check)).originalPath},imageDataUrl=await numisEdgeProcessingCopy(file,signal);await check();const {data,error}=await sb.functions.invoke('swish-edge-remove-background',{body:{route:'precision_prepare',tenantId:scope.tenantId,nicheId:'coins',...source,imageDataUrl},signal});if(error||!data?.previewId)throw await precisionError(error,'Could not prepare trace. Original retained.');await check();return data;}finally{URL.revokeObjectURL(url);}
 };
 const save=async(previewId:string,points:{x:number;y:number}[],evidence:TraceEvidence):Promise<Correction>=>{const scope=await coinScope();await verifyScope(scope);const {data,error}=await getBackend().functions.invoke('swish-edge-remove-background',{body:{route:'precision_save',tenantId:scope.tenantId,nicheId:'coins',previewId,points,...evidence,confirm:true},signal:AbortSignal.timeout(90000)});if(error||!data?.correctionId)throw await precisionError(error,'No corrected PNG. Original retained.');await verifyScope(scope);return data;};
 const consent=async(correctionId:string,consented:boolean)=>{const scope=await coinScope();await verifyScope(scope);const {data,error}=await getBackend().functions.invoke('swish-edge-remove-background',{body:{route:'precision_consent',tenantId:scope.tenantId,nicheId:'coins',correctionId,consented}});if(error||typeof data?.consented!=='boolean')throw new Error(error?.message??'Consent could not be saved');await verifyScope(scope);return data.consented as boolean;};
 return <PrecisionTools prepare={prepare} save={save} faces={faces} onMeasure={onMeasure} onUse={onUse} consent={consent}/>;
}
