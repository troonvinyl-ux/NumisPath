// Apply only to NumisPath's generated coin identification screen.
// The shared SWISH backend, identification payload, original upload and save remain unchanged.
export function applyPhotoStudio(source){
 const once=(from,to)=>{const i=source.indexOf(from);if(i<0||source.indexOf(from,i+from.length)>=0)throw new Error('Coin studio upstream contract changed: '+from.slice(0,90));source=source.slice(0,i)+to+source.slice(i+from.length);};
 once("import { useCoinPhotoPreparation } from '@/hooks/useCoinPhotoPreparation';", "import { prepareLocalCoin, type LocalCoinAttempt } from '@/lib/localCoinPhoto';\nimport CoinResult from '@/components/features/CoinResult';");
 once("  const prepareCoinPhotos = useCoinPhotoPreparation();",[
  "  const [studioFaces,setStudioFaces]=useState<LocalCoinAttempt[]>([]);",
  "  const [studioBusy,setStudioBusy]=useState(false);",
  "  const [studioMessage,setStudioMessage]=useState('');",
  "  const studioRun=useRef<AbortController|null>(null);",
  "  const studioUrls=useRef<string[]>([]);",
  "  const clearStudio=()=>{studioRun.current?.abort();studioRun.current=null;studioUrls.current.forEach(url=>URL.revokeObjectURL(url));studioUrls.current=[];};",
  "  const cancelStudio=()=>{clearStudio();setStudioFaces([]);setStudioBusy(false);setStudioMessage('');};",
  "  useEffect(()=>()=>{studioRun.current?.abort();studioUrls.current.forEach(url=>URL.revokeObjectURL(url));},[]);",
  "  const startStudio=async(files:File[])=>{",
  "    cancelStudio();const controller=new AbortController();studioRun.current=controller;setStudioBusy(true);const results:LocalCoinAttempt[]=[];",
  "    for(const file of files){if(controller.signal.aborted)return;const result=await prepareLocalCoin(file,controller.signal);if(controller.signal.aborted){if(result.status==='ready')URL.revokeObjectURL(result.url);return;}if(result.status==='ready')studioUrls.current.push(result.url);results.push(result);setStudioFaces([...results]);}",
  "    if(!controller.signal.aborted){setStudioBusy(false);setStudioMessage(results.some(x=>x.status==='fallback')?results.map((x,i)=>x.status==='fallback'?(i===0?'Obverse: ':'Reverse: ')+x.message:'').filter(Boolean).join(' '):'Prepared locally · compare with originals.');}",
  "  };",
 ].join('\n'));
 once("    const measurementWeight = metadata.weight ? parseFloat(metadata.weight) : undefined;", "    void startStudio(orderedImages.slice(0,2).map(img=>img.file));\n    const measurementWeight = metadata.weight ? parseFloat(metadata.weight) : undefined;");
 once("      prepareCoinPhotos(user.id, tenantId, updateTargetId, permanentMedia);","      /* Local presentation is preview/export only; canonical originals saved. */");
 once("    prepareCoinPhotos(user.id, tenantId, String(savedItem.id), permanentMedia);","    /* Local presentation is preview/export only; canonical originals saved. */");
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
 "    return <CoinResult photos={[{label:'Obverse',src:obverse?.preview,prepared:studioFaces[0]?.status==='ready'?studioFaces[0].url:undefined},{label:'Reverse',src:reverse?.preview,prepared:studioFaces[1]?.status==='ready'?studioFaces[1].url:undefined}]} studioBusy={studioBusy} studioMessage={studioMessage} candidates={result?.unable_to_identify?[]:candidates} selected={selectedIdx} onSelect={choose} raw={{...result,warnings:reviewWarnings}} valuation={valuation??undefined} valuing={valuationLoading} onValue={selected&&!sellerReview.reference&&!result?.unable_to_identify?()=>void fetchValuation(selected):undefined} weight={metadata.weight} diameter={metadata.diameter} onBack={back} onSave={()=>void handleConfirm()} collectionHref=\"/inventory\" saveLabel={showUpdatePanel&&updateTargetId?'Update collection record':undefined} error={result?.unable_to_identify?result.reason||'Identification not established. Continue photographs to try again.':undefined}>",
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
