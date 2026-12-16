import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ALGORITHM_LABELS, allDefaults, validateParameters, NUMISEDGE_VERSION, type AlgorithmId, type Parameters } from '@/lib/numisedge';
import { loadLabSource, decodeRaster } from '@/lib/numisedgeInput';
import { runInWorker, releaseResult } from '@/lib/numisedgeBrowser';
import { failedExperiment } from '@/lib/numisedgeFailure';
import type { LabSource, LabResult, LabSettings } from '@/types/numisedgeLab';
export default function useNumisEdgeLab(){
 const [selected,setSelected]=useState('01'),[algorithm,setAlgorithm]=useState<AlgorithmId>('outside'),[parameters,setParameters]=useState(allDefaults),[resolution,setResolution]=useState(640),[cleanup,setCleanup]=useState(false),[tolerance,setTolerance]=useState(2),[source,setSource]=useState<LabSource>(),[results,setResults]=useState<LabResult[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState('');
 const active=useRef<AbortController>(),sourceRef=useRef<LabSource>(),resultsRef=useRef<LabResult[]>([]),fileRef=useRef<File>();
 const discardResults=()=>{for(const result of resultsRef.current)releaseResult(result);resultsRef.current=[];setResults([]);};
 const cancel=()=>{active.current?.abort();active.current=undefined;setBusy(false);setProgress('');};
 const clearSource=()=>{if(sourceRef.current)URL.revokeObjectURL(sourceRef.current.originalUrl);sourceRef.current=undefined;setSource(undefined);};
 useEffect(()=>()=>{active.current?.abort();if(sourceRef.current)URL.revokeObjectURL(sourceRef.current.originalUrl);for(const result of resultsRef.current)releaseResult(result);},[]);
 const fail=(e:unknown)=>{const message=e instanceof Error?e.message:String(e);setError(message);toast.error(message);};
 async function load(id=selected,file=fileRef.current,side=resolution){cancel();discardResults();clearSource();setError('');const controller=new AbortController();active.current=controller;setBusy(true);setProgress('Decoding original once…');
  try{const next=await loadLabSource(id,file,side,controller.signal);if(active.current!==controller){URL.revokeObjectURL(next.originalUrl);return;}sourceRef.current=next;setSource(next);}
  catch(e){if(active.current===controller&&!controller.signal.aborted)fail(e);}
  finally{if(active.current===controller){active.current=undefined;setBusy(false);setProgress('');}}
 }
 function select(id:string){fileRef.current=undefined;setSelected(id);void load(id,undefined);}
 function upload(file:File){fileRef.current=file;setSelected('upload');void load('upload',file);}
 function changeResolution(value:number){setResolution(value);void load(selected,fileRef.current,value);}
 async function run(methods?:readonly AlgorithmId[],compareAnalysis=false){if(busy)return;const ids=methods?[...new Set(methods)]:[algorithm];if(!ids.length)return;
  const configured=ids.map(id=>({id,params:{...parameters[id]},variant:undefined as LabResult['variant']}));
  const experiments=compareAnalysis&&ids.length===1&&(ids[0]==='outside'||ids[0]==='threshold')?[{...configured[0],params:{...configured[0].params,analysisMode:'grayscale',analysisTone:'none',analysisInvert:'off'},variant:'baseline' as const},{...configured[0],variant:'analysis' as const}]:configured;setError('');discardResults();const controller=new AbortController();active.current=controller;setBusy(true);
  try{let original=sourceRef.current;if(!original){original=await loadLabSource(selected,fileRef.current,resolution,controller.signal);if(controller.signal.aborted){URL.revokeObjectURL(original.originalUrl);return;}sourceRef.current=original;setSource(original);}
   for(const {id,params,variant} of experiments){if(controller.signal.aborted)break;setProgress('Running '+ALGORITHM_LABELS[id]+(variant?' · '+variant:''));
    // Independent workers each receive the same decoded raster. No chaining or fallback.
    try{const record=await runInWorker(id,original,params,cleanup,tolerance,controller.signal);record.variant=variant;if(active.current!==controller){releaseResult(record);break;}resultsRef.current=[...resultsRef.current,record];setResults(resultsRef.current);}
    catch(e){if(controller.signal.aborted)break;const failed=failedExperiment(id,original,params,cleanup,e instanceof Error?e.message:String(e));failed.variant=variant;resultsRef.current=[...resultsRef.current,failed];setResults(resultsRef.current);fail(e);setProgress('Failed '+ALGORITHM_LABELS[id]);if(experiments.length===1)break;}
   }
  }catch(e){if(!controller.signal.aborted)fail(e);}
  finally{if(active.current===controller){active.current=undefined;setBusy(false);setProgress('');}}
 }
 async function truthUpload(file:File,format:string){if(!sourceRef.current||busy)return;const current=sourceRef.current;setError('');const controller=new AbortController();active.current=controller;setBusy(true);setProgress('Reading supplied ground truth…');
  try{const raster=await decodeRaster(file,controller.signal);if(current!==sourceRef.current||controller.signal.aborted)return;if(raster.width!==current.image.width||raster.height!==current.image.height)throw new Error('Ground truth must exactly match the original photograph dimensions.');const truth=new Uint8Array(raster.width*raster.height);for(let i=0;i<truth.length;i++)truth[i]=format==='alpha'?(raster.data[i*4+3]>=128?1:0):(raster.data[i*4]>=128?1:0);if(!truth.some(v=>v)||truth.every(v=>v))throw new Error('Ground truth must contain both foreground and background pixels.');discardResults();const next={...current,truth,truthVerified:false,provenance:'User-supplied mask; independent verification required'};sourceRef.current=next;setSource(next);toast.success('Mask loaded. Confirm independent verification to enable accuracy scoring.');}
  catch(e){if(!controller.signal.aborted)fail(e);}
  finally{if(active.current===controller){active.current=undefined;setBusy(false);setProgress('');}}
 }
 function verifyTruth(verified:boolean){if(!sourceRef.current)return;discardResults();const next={...sourceRef.current,truthVerified:verified};sourceRef.current=next;setSource(next);}
 const setParameter=(key:string,value:number|string)=>setParameters(current=>({...current,[algorithm]:{...current[algorithm],[key]:value}}));
 const reset=()=>{setParameters(current=>({...current,[algorithm]:allDefaults()[algorithm]}));toast.success('Selected method parameters reset.');};
 function save(){try{const checked=Object.fromEntries(Object.keys(ALGORITHM_LABELS).map(key=>[key,validateParameters(key as AlgorithmId,parameters[key as AlgorithmId])])) as Record<AlgorithmId,Parameters>;const settings:LabSettings={version:NUMISEDGE_VERSION,parameters:checked,cleanup,resolution,tolerance};localStorage.setItem('numisedge-parameters-v1',JSON.stringify(settings));toast.success('Parameters saved on this device; photographs are not stored.');}catch{toast.error('Browser storage unavailable. Export the JSON configuration instead.');}}
 function restore(){try{const text=localStorage.getItem('numisedge-parameters-v1');if(!text)throw new Error('No saved parameter configuration.');const settings=JSON.parse(text) as LabSettings;if((settings.version!==NUMISEDGE_VERSION&&settings.version!=='0.1.0-experimental'&&settings.version!=='0.2.0-experimental'&&settings.version!=='0.3.0-experimental'&&settings.version!=='0.4.0-experimental')||!settings.parameters||![320,480,640,768].includes(settings.resolution)||!Number.isInteger(settings.tolerance)||settings.tolerance<1||settings.tolerance>8)throw new Error('Incompatible saved configuration.');const checked=Object.fromEntries(Object.keys(ALGORITHM_LABELS).map(key=>[key,validateParameters(key as AlgorithmId,settings.parameters[key as AlgorithmId]??{})])) as Record<AlgorithmId,Parameters>;setParameters(checked);setCleanup(!!settings.cleanup);setTolerance(settings.tolerance);changeResolution(settings.resolution);toast.success('Saved configuration restored.');}catch(e){fail(e);}}
 return {selected,algorithm,setAlgorithm,parameters,setParameter,resolution,changeResolution,cleanup,setCleanup,tolerance,setTolerance,source,results,busy,error,progress,load,select,upload,run,cancel,truthUpload,verifyTruth,reset,save,restore,settings:{version:NUMISEDGE_VERSION,parameters,cleanup,resolution,tolerance}};
}
