// Apply only to NumisPath's generated coin identification screen.
// The shared SWISH backend, identification payload, original upload and save remain unchanged.
export function applyPhotoStudio(source){
 const once=(from,to)=>{const i=source.indexOf(from);if(i<0||source.indexOf(from,i+from.length)>=0)throw new Error('Coin studio upstream contract changed: '+from.slice(0,90));source=source.slice(0,i)+to+source.slice(i+from.length);};
 once("import { useCoinPhotoPreparation } from '@/hooks/useCoinPhotoPreparation';", "import { useQueryClient } from '@tanstack/react-query';\nimport { verifyModuleScope } from '@/lib/moduleScope';\nimport { prepareStudioPhoto, linkCoinStudio, type StudioAttempt } from '@/lib/coinPhotoStudio';\nimport CoinResult from '@/components/features/CoinResult';");
 once("  const prepareCoinPhotos = useCoinPhotoPreparation();",[
  "  const photoQuery=useQueryClient();",
  "  const [studioFaces,setStudioFaces]=useState<StudioAttempt[]>([]);",
  "  const [studioBusy,setStudioBusy]=useState(false);",
  "  const [studioMessage,setStudioMessage]=useState('');",
  "  const studioRun=useRef<{controller:AbortController;userId:string;tenantId:string;work:Promise<StudioAttempt[]>}|null>(null);",
  "  const cancelStudio=()=>{studioRun.current?.controller.abort();studioRun.current=null;setStudioFaces([]);setStudioBusy(false);setStudioMessage('');};",
  "  useEffect(()=>()=>studioRun.current?.controller.abort(),[]);",
  "  const startStudio=(userId:string,tenantId:string,originals:string[],transport:string[])=>{",
  "    cancelStudio();const controller=new AbortController();setStudioBusy(true);const scope={userId,tenantId};",
  "    const work=(async()=>{const client=await getSupabaseClientAsync();if(!client)throw new Error('SWISH unavailable');const verify=async()=>{await verifyModuleScope(client,userId,tenantId,'coins');};const results:StudioAttempt[]=[];",
  "      for(let i=0;i<2;i++){if(controller.signal.aborted)break;results.push(await prepareStudioPhoto(client,scope,originals[i],transport[i],verify,controller.signal));if(!controller.signal.aborted)setStudioFaces([...results]);}return results;",
  "    })().catch(()=>[] as StudioAttempt[]).then(results=>{if(!controller.signal.aborted){setStudioBusy(false);if(results.length!==2||results.some(x=>x.status==='fallback'))setStudioMessage('Background removal unavailable for one or more faces. Originals retained.');}return results;});",
  "    studioRun.current={controller,userId,tenantId,work};",
  "  };",
  "  const linkPreparedPair=async(userId:string,tenantId:string,itemId:string,originals:Map<CoinSide,string>)=>{",
  "    const run=studioRun.current;if(!run||run.userId!==userId||run.tenantId!==tenantId)return;const results=await run.work;if(run.controller.signal.aborted)return;",
  "    const slots=results.flatMap((x,index)=>{const originalUri=originals.get(index===0?'obverse':'reverse');return x.status==='ready'&&originalUri?[{index,photo:x.photo,originalUri}]:[];});if(!slots.length)return;",
  "    const client=await getSupabaseClientAsync();if(!client)return;const verify=async()=>{await verifyModuleScope(client,userId,tenantId,'coins');};",
  "    try{await linkCoinStudio(client,{userId,tenantId},itemId,slots,verify,run.controller.signal);if(!run.controller.signal.aborted){setStudioMessage('Prepared photographs linked. Originals retained.');void photoQuery.invalidateQueries({queryKey:['items']});}}catch{if(!run.controller.signal.aborted)setStudioMessage('Originals saved; prepared links could not be confirmed.');}",
  "  };",
 ].join('\n'));
 once("    const measurementWeight = metadata.weight ? parseFloat(metadata.weight) : undefined;", "    if(user?.id)startStudio(user.id,tenantId,orderedImages.slice(0,2).map(img=>img.preview),imageDataUrls.slice(0,2));\n    const measurementWeight = metadata.weight ? parseFloat(metadata.weight) : undefined;");
 once("      prepareCoinPhotos(user.id, tenantId, updateTargetId, permanentMedia);","      void linkPreparedPair(user.id,tenantId,updateTargetId,savedUrls);");
 once("    prepareCoinPhotos(user.id, tenantId, String(savedItem.id), permanentMedia);","    void linkPreparedPair(user.id,tenantId,String(savedItem.id),savedUrls);");
 once("  const handleReset = () => {","  const handleReset = () => {\n    cancelStudio();");
 const a=source.indexOf("  if (step === 'review') {"),b=source.indexOf("  // RENDER: Capture (default",a);
 if(a<0||b<0)throw new Error('Coin review section missing');
 const boundary=source.lastIndexOf('  // ─',b),old=source.slice(a,b),u=old.indexOf('{/* REQ-INV-002 — update existing coin panel */}'),v=old.indexOf('{/* Confidence warning',u);
 if(u<0||v<0)throw new Error('Existing inventory selection missing');
 const review=[
 "  if (step === 'review') {",
 "    const selected=candidates[selectedIdx];",
 "    const sellerReview=(result?.numista_review??{}) as {reference?:ReturnType<typeof numistaReference>;catalogueRetrieved?:boolean;visualConflict?:boolean};",
 "    const back=()=>{cancelStudio();setValuation(null);setStep('capture');};",
 "    const choose=(i:number)=>{if(i===selectedIdx)return;setValuation(null);setSelectedIdx(i);if(!sellerReview.reference)void fetchValuation(candidates[i]);};",
 "    const reviewWarnings=[...(sellerReview.visualConflict?['Photographs may conflict with the supplied Numista reference.']:[]),...(sellerReview.reference?['Supplied catalogue reference requires physical verification.']:[])];",
 "    return <CoinResult photos={[{label:'Obverse',src:obverse?.preview,prepared:studioFaces[0]?.status==='ready'?studioFaces[0].photo.enhancedUri:undefined},{label:'Reverse',src:reverse?.preview,prepared:studioFaces[1]?.status==='ready'?studioFaces[1].photo.enhancedUri:undefined}]} studioBusy={studioBusy} studioMessage={studioMessage} candidates={result?.unable_to_identify?[]:candidates} selected={selectedIdx} onSelect={choose} raw={{...result,warnings:reviewWarnings}} valuation={valuation??undefined} valuing={valuationLoading} onValue={selected&&!sellerReview.reference&&!result?.unable_to_identify?()=>void fetchValuation(selected):undefined} weight={metadata.weight} diameter={metadata.diameter} onBack={back} onSave={()=>void handleConfirm()} collectionHref=\"/inventory\" saveLabel={showUpdatePanel&&updateTargetId?'Update collection record':undefined} error={result?.unable_to_identify?result.reason||'Identification not established. Continue photographs to try again.':undefined}>",
 "    {sellerReview.reference&&<p><a href={sellerReview.reference.url} target=\"_blank\" rel=\"noopener noreferrer\">{sellerReview.reference.numistaN} · View Numista catalogue</a></p>}",
 "    {selected&&<IdentificationDetails candidate={selected}/>} ",
 old.slice(u,v),
 "    </CoinResult>;",
 "  }",
 "",
 ].join('\n');
 source=source.slice(0,a)+review+source.slice(boundary);
 // The successful record remains saved even if cleanup is unavailable or cancelled.
 once("          <h2 className=\"text-base font-semibold\">Saved to Inventory</h2>","          <h2 className=\"text-base font-semibold\">Added to collection</h2><p role=\"status\" className=\"text-xs text-muted-foreground\">{studioBusy?'Preparing photographs…':studioMessage}</p>");
 return source;
}
