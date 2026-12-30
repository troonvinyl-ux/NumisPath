import PrecisionTools,{type Preview,type Correction} from './PrecisionTools';
import {getBackend} from '@/lib/backend';
import {coinScope,verifyScope} from '@/lib/sharedCoins';
import {archiveNumisEdgeOriginal} from '@swish/lib/numisEdgeOriginal';
import {numisEdgeProcessingCopy} from '@swish/lib/numisEdgeInput';
export default function CoinPrecisionTools({faces,onMeasure}:{faces?:{label:string;file:Blob}[];onMeasure?:(mm:string)=>void}){
 const prepare=async(file:Blob):Promise<Preview>=>{
  const scope=await coinScope(),sb=getBackend(),signal=AbortSignal.timeout(90000),check=()=>verifyScope(scope),url=URL.createObjectURL(file);
  try{const archived=await archiveNumisEdgeOriginal(sb,scope,url,signal,check),imageDataUrl=await numisEdgeProcessingCopy(file,signal);await check();const {data,error}=await sb.functions.invoke('swish-edge-remove-background',{body:{route:'precision_prepare',tenantId:scope.tenantId,nicheId:'coins',originalPath:archived.originalPath,imageDataUrl},signal});if(error||!data?.previewId)throw new Error(error?.message??'No precision preview');await check();return data;}finally{URL.revokeObjectURL(url);}
 };
 const save=async(previewId:string,points:{x:number;y:number}[]):Promise<Correction>=>{const scope=await coinScope();await verifyScope(scope);const {data,error}=await getBackend().functions.invoke('swish-edge-remove-background',{body:{route:'precision_save',tenantId:scope.tenantId,nicheId:'coins',previewId,points,confirm:true},signal:AbortSignal.timeout(90000)});if(error||!data?.correctionId)throw new Error(error?.message??'No corrected PNG');await verifyScope(scope);return data;};
 return <PrecisionTools prepare={prepare} save={save} faces={faces} onMeasure={onMeasure}/>;
}
