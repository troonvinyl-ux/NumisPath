// NumisPath Android uses the same full-screen Studio camera for identification.
export function applyAndroidIdentify(edit,replaceOnce){
 const once=(s,a,b,p)=>replaceOnce(s,a,b,'Android identify: '+p);
 edit('src/components/features/SharedCaptureCamera.tsx',s=>{
  s=once(s,'canReview?: boolean; onClose?', 'canReview?: boolean; doneLabel?: string; onClose?', 'done prop');
  s=once(s,'canReview = true, onClose, onDone,','canReview = true, doneLabel, onClose, onDone,','done argument');
  s=once(s,'canReview={canReview} onClose={close}','canReview={canReview} doneLabel={doneLabel} onClose={close}','done forwarding');
  return s;
 });
 edit('src/components/features/StudioCameraSurface.tsx',s=>{
  s=once(s,'canReview: boolean; onClose:', 'canReview: boolean; doneLabel?: string; onClose:','done prop');
  s=once(s,'onClick={props.onReview}>Done</button>','onClick={props.onReview}>{props.doneLabel || "Done"}</button>','done label');
  s=once(s,'className="studio-camera-surface"','className={`studio-camera-surface ${props.doneLabel?\'is-identify\':\'\'}`}','identify layout class');
  s=once(s,'<StudioToolSheet disabled={disabled || taking}>','<StudioToolSheet disabled={disabled || taking} closeKey={props.label}>','close tools on selected face');
  return s;
 });
 edit('src/components/features/StudioToolSheet.tsx',s=>{
  s=once(s,"import { useState } from 'react';","import { useEffect, useState } from 'react';",'effect import');
  s=once(s,'children: ReactNode; disabled: boolean;','children: ReactNode; disabled: boolean; closeKey?: string;','key prop');
  s=once(s,'{ children, disabled }: StudioToolSheetProps','{ children, disabled, closeKey }: StudioToolSheetProps','key argument');
  return once(s,'const [open, setOpen] = useState(false);','const [open, setOpen] = useState(false);\n  useEffect(()=>setOpen(false),[closeKey]);','close on target change');
 });
 edit('src/pages/Identify.tsx',s=>{
  s=once(s,"import CoinCaptureDialog from '@/components/features/CoinCaptureDialog';","import SharedCaptureCamera from '@/components/features/SharedCaptureCamera';",'reuse full-screen Studio');
  s=once(s,"const [cameraSide, setCameraSide] = useState<CoinSide | null>(null);","const [cameraSide, setCameraSide] = useState<CoinSide | null>(null);\n  const [studioClosed, setStudioClosed] = useState(false);",'camera starts open');
  s=once(s,"  const stopCamera = useCallback(() => setCameraSide(null), []);","  const stopCamera = () => { if(images.size===0){navigate('/workspace/coins');return;} setStudioClosed(true); };",'exit camera safely');
  s=once(s,"  const handleReset = () => {","  const handleReset = () => {\n    setStudioClosed(false);setCameraSide(null);",'reset opens Studio');
  s=once(s,"const back=()=>{setValuation(null);setStep('capture');};","const back=()=>{setStudioClosed(false);setValuation(null);setStep('capture');};",'back opens Studio');
  s=once(s,"toast.info('Original Studio photos retained. Review both faces, measurements and reference before identification.');","setCameraSide(null);setStudioClosed(false); toast.info('Studio photos retained. Identify when ready.');",'studio handoff');
  // The authorised route, backend identification function, measurements and save
  // handlers above are left intact. Keep the optional evidence UI inside Tools.
  const captureStart=s.indexOf('  // RENDER: Capture (default');
  const optionsStart=s.indexOf('      {/* Optional additional images */}',captureStart);
  const optionsEnd=s.indexOf('      {/* Submit button',optionsStart);
  if(captureStart<0||optionsStart<0||optionsEnd<0)throw new Error('Android capture evidence markers changed');
  const optionalEvidence=s.slice(optionsStart,optionsEnd);
  const captureView=`
  // RENDER: Full-screen coin Studio — direct entry to the authorised scan route.
  const nextExtra=():CoinSide=>{
    if(!images.has('extra'))return 'extra';
    let n=1;while(images.has(\`extra_\${n}\` as CoinSide))n++;
    return \`extra_\${n}\` as CoinSide;
  };
  const activeSide:CoinSide=cameraSide||(!obverse?'obverse':!reverse?'reverse':nextExtra());
  const activeLabel=activeSide==='obverse'?'Front (obverse)':activeSide==='reverse'?'Back (reverse)':activeSide.startsWith('extra')?'Extra photo':activeSide[0].toUpperCase()+activeSide.slice(1);
  const faceLabel=(side:CoinSide)=>side==='obverse'?'Front':side==='reverse'?'Back':side.startsWith('extra')?'Extra':side[0].toUpperCase()+side.slice(1);
  const retained=Array.from(images.values()).map(image=>{
    const prepared=image.side==='obverse'?studioFaces[0]:image.side==='reverse'?studioFaces[1]:undefined;
    return {slotId:image.side,label:faceLabel(image.side),file:image.file,preview:prepared?.status==='ready'?prepared.url:image.preview};
  });
  const instruction=errorMsg?'Identification failed — retry or retake':cameraSide?'Capture '+activeLabel:!obverse?'Photograph the front of your coin':!reverse?'Turn the coin over. Photograph the back.':'Both faces captured. Identify your coin.';
  const capture=(file:File)=>{addImage(activeSide,file);setCameraSide(null);setErrorMsg('');};
  const identify=()=>{if(!canSubmit)return;setStudioClosed(false);void handleSubmit();};
  // Only the explicit close action reveals this small, retained-photo checkpoint.
  if(studioClosed)return <section className="max-w-sm mx-auto space-y-4 p-3">
    <h1 className="text-xl font-semibold">Your coin</h1>
    <div className="grid grid-cols-2 gap-2">{retained.map(photo=><figure key={photo.slotId} className="space-y-1"><img src={photo.preview} alt={photo.label} className="aspect-square w-full rounded-lg object-contain bg-white"/><figcaption className="text-xs text-muted-foreground">{photo.label}</figcaption></figure>)}</div>
    {errorMsg&&<p role="alert" className="text-destructive text-sm">{errorMsg}</p>}
    <button type="button" className="btn-primary w-full justify-center min-h-12" onClick={()=>setStudioClosed(false)}><Camera size={20}/>Resume Studio</button>
    <button type="button" className="btn-secondary w-full justify-center min-h-12" disabled={!canSubmit} onClick={identify}>Identify Coin</button>
    <button type="button" className="btn-ghost w-full justify-center" onClick={()=>navigate('/workspace/coins')}>Discard unsaved scan</button>
  </section>;
  // Studio is the first and only normal capture view. Both faces share the
  // camera instance; Done submits straight to the established ID workflow.
  return <SharedCaptureCamera
    label={canSubmit&&!cameraSide?'Ready to identify':activeLabel}
    detail={errorMsg||(!canSubmit?'Keep the complete rim in the frame and avoid glare.':'Select a thumbnail to retake, or add measurements from Tools.')}
    guidance={instruction}
    autoStart coin disabled={false}
    canReview={canSubmit&&!recording}
    doneLabel="Identify Coin"
    onClose={stopCamera}
    onDone={identify}
    onPhoto={capture}
    photos={retained}
    processing={studioBusy}
    onSelectPhoto={id=>{setCameraSide(id as CoinSide);setErrorMsg('');}}
    onRemovePhoto={id=>{removeImage(id as CoinSide);setCameraSide(null);}}
    tools={<div className="space-y-3">
      {errorMsg&&<p role="alert" className="text-destructive text-sm">{errorMsg}</p>}
      ${optionalEvidence}
      <Link to="/rapid/coins" className="btn-secondary w-full justify-center"><Camera size={18}/>Rapid Listing</Link>
    </div>}
  />;
}
`;
  return s.slice(0,captureStart)+captureView;
 });
}
