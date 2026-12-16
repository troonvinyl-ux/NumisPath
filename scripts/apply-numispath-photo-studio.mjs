// Apply only to NumisPath's generated coin identification screen.
// The shared SWISH backend, identification payload, original upload and save remain unchanged.
export function applyPhotoStudio(source){
 const once=(from,to)=>{const i=source.indexOf(from);if(i<0||source.indexOf(from,i+from.length)>=0)throw new Error('Coin studio upstream contract changed: '+from.slice(0,90));source=source.slice(0,i)+to+source.slice(i+from.length);};
 once("import { useCoinPhotoPreparation } from '@/hooks/useCoinPhotoPreparation';","import { useCoinStudio } from '@/hooks/useCoinStudio';\nimport { persistLocalHoover } from '@/lib/localHooverPersistence';\nimport { verifyModuleScope } from '@/lib/moduleScope';\nimport CoinResult from '@/components/features/CoinResult';");
 once("  const prepareCoinPhotos = useCoinPhotoPreparation();","  const [studioSavedMessage,setStudioSavedMessage]=useState('');");
 once("  const reverse = images.get('reverse');","  const reverse = images.get('reverse');\n  const frontStudio=useCoinStudio(obverse?.file), backStudio=useCoinStudio(reverse?.file);\n  const studioFaces=[frontStudio.result,backStudio.result],studioBusy=frontStudio.busy||backStudio.busy;\n  const studioMessage=studioSavedMessage||studioFaces.map((x,i)=>x?.status==='fallback'?(i===0?'Obverse: ':'Reverse: ')+x.message:'').filter(Boolean).join(' ');\n  const retryStudio=()=>{if(frontStudio.result?.status==='fallback')frontStudio.retry();if(backStudio.result?.status==='fallback')backStudio.retry();};\n  const saveLocalStudio=async(userId:string,tenant:string,id:string,savedUrls:Map<CoinSide,string>)=>{\n    try{const client=await getSupabaseClientAsync();if(!client)throw new Error('Backend unavailable');\n      const results=await Promise.all([frontStudio.settle(obverse?.file),backStudio.settle(reverse?.file)]);\n      const faces=[obverse,reverse] as const;const slots=results.flatMap((photo,i)=>{const original=faces[i]?.file,originalUri=savedUrls.get(i===0?'obverse':'reverse');return photo?.status==='ready'&&original&&originalUri?[{photo,original,originalUri}]:[];});\n      if(slots.length)await persistLocalHoover(client,tenant,id,slots,async()=>{await verifyModuleScope(client,userId,tenant,'coins');});\n      setStudioSavedMessage(slots.length===2?'Both Pixel Hoover cutouts and originals saved.':'Originals saved; an unclear outline was retained as the original.');\n    }catch(error){setStudioSavedMessage('Record saved. Local cutouts could not be linked; originals retained.');toast.warning(error instanceof Error?error.message:'Studio linking unavailable.');}\n  };");
 once("      setStep('confirmed');\n      prepareCoinPhotos(user.id, tenantId, updateTargetId, permanentMedia);","      await saveLocalStudio(user.id, tenantId, updateTargetId, savedUrls);\n      setStep('confirmed');");
 once("    setStep('confirmed');\n    prepareCoinPhotos(user.id, tenantId, String(savedItem.id), permanentMedia);","    await saveLocalStudio(user.id, tenantId, String(savedItem.id), savedUrls);\n    setStep('confirmed');");
 once("  const handleReset = () => {","  const handleReset = () => {\n    setStudioSavedMessage('');");
 once("side, label, required, image, onAdd, onRemove, onCamera,","side, label, required, image, onAdd, onRemove, onCamera, prepared, preparing,");
 once("  image?: CoinImage;","  image?: CoinImage; prepared?:string; preparing?:boolean;");
 once("  const ref = useRef<HTMLInputElement>(null);","  const ref = useRef<HTMLInputElement>(null); const [originalView,setOriginalView]=useState(false); useEffect(()=>setOriginalView(false),[image?.preview]);");
 once("<img src={image.preview} alt={label} className=\"w-full h-full object-cover\" />","<img src={!originalView&&prepared?prepared:image.preview} alt={label} className=\"w-full h-full object-contain\" />{preparing&&<div role=\"status\" className=\"absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs text-center py-1\">Removing background…</div>}{prepared&&<button type=\"button\" className=\"absolute bottom-1 left-1 rounded bg-black/60 px-2 py-1 text-xs text-white\" onClick={e=>{e.stopPropagation();setOriginalView(!originalView);}}>{originalView?\"Cutout\":\"Original\"}</button>}");
 once("required image={obverse} onAdd=","required image={obverse} prepared={studioFaces[0]?.status===\"ready\"?studioFaces[0].url:undefined} preparing={frontStudio.busy} onAdd=");
 once("required image={reverse} onAdd=","required image={reverse} prepared={studioFaces[1]?.status===\"ready\"?studioFaces[1].url:undefined} preparing={backStudio.busy} onAdd=");
 const a=source.indexOf("  if (step === 'review') {"),b=source.indexOf("  // RENDER: Capture (default",a);
 if(a<0||b<0)throw new Error('Coin review section missing');
 const boundary=source.lastIndexOf('  // ─',b),old=source.slice(a,b),u=old.indexOf('{/* REQ-INV-002 — update existing coin panel */}'),v=old.indexOf('{/* Confidence warning',u);
 if(u<0||v<0)throw new Error('Existing inventory selection missing');
 const review=[
 "  if (step === 'review') {",
 "    const selected=candidates[selectedIdx];",
 "    const sellerReview=(result?.numista_review??{}) as {reference?:ReturnType<typeof numistaReference>;catalogueRetrieved?:boolean;visualConflict?:boolean};",
 "    const back=()=>{setValuation(null);setStep('capture');};",
 "    const choose=(i:number)=>{if(i===selectedIdx)return;setValuation(null);setSelectedIdx(i);if(!sellerReview.reference)void fetchValuation(candidates[i]);};",
 "    const reviewWarnings=[...(sellerReview.visualConflict?['Photographs may conflict with the supplied Numista reference.']:[]),...(sellerReview.reference?['Supplied catalogue reference requires physical verification.']:[])];",
 "    return <CoinResult photos={[{label:'Obverse',src:obverse?.preview,prepared:studioFaces[0]?.status==='ready'?studioFaces[0].url:undefined},{label:'Reverse',src:reverse?.preview,prepared:studioFaces[1]?.status==='ready'?studioFaces[1].url:undefined}]} studioBusy={studioBusy} studioMessage={studioMessage} onPrepare={studioFaces.some(x=>x?.status==='fallback')?retryStudio:undefined} candidates={result?.unable_to_identify?[]:candidates} selected={selectedIdx} onSelect={choose} raw={{...result,warnings:reviewWarnings}} valuation={valuation??undefined} valuing={valuationLoading} onValue={selected&&!sellerReview.reference&&!result?.unable_to_identify?()=>void fetchValuation(selected):undefined} weight={metadata.weight} diameter={metadata.diameter} onBack={back} onSave={()=>void handleConfirm()} collectionHref=\"/inventory\" saveLabel={showUpdatePanel&&updateTargetId?'Update collection record':undefined} error={result?.unable_to_identify?result.reason||'Identification not established. Continue photographs to try again.':undefined}>",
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
