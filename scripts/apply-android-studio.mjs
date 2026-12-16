// Isolated Android profile: retain the exact shared SWISH camera, add coin-first behaviour.
export function applyAndroidStudio(edit,replaceOnce){
 const once=(s,a,b,p)=>replaceOnce(s,a,b,'Android studio: '+p);
 edit('src/components/features/StudioCameraSurface.tsx',s=>once(s,'SWISH<span> STUDIO</span>','NUMISPATH<span> STUDIO</span>','brand'));
 edit('src/components/features/CameraPreview.tsx',s=>{
  s=once(s,'  const videoRef = camera.video;','  const videoRef = camera.video;\n  const pinch = useRef<{distance:number;zoom:number}|null>(null);\n  const distance = (touches:React.TouchList)=>Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY);','pinch state');
  s=once(s,'<div ref={container} className="capture-preview-container">','<div ref={container} className="capture-preview-container" style={coin?{touchAction:"none"}:undefined} onTouchStart={e=>{if(coin&&camera.ready&&e.touches.length===2){pinch.current={distance:distance(e.touches),zoom:camera.zoom};}}} onTouchMove={e=>{const p=pinch.current;if(coin&&camera.ready&&p&&p.distance>0&&e.touches.length===2&&!camera.focusBusy){void camera.adjust({zoom:p.zoom*distance(e.touches)/p.distance});}}} onTouchEnd={()=>{pinch.current=null;}} onTouchCancel={()=>{pinch.current=null;}}>','pinch gestures');
  return 'import type React from "react";\n'+s;
 });
 edit('src/components/features/CoinCaptureDialog.tsx',s=>once(s,'onPhoto={file => { onPhoto(file); onClose(); }}','onPhoto={onPhoto}','retain camera between faces'));
 edit('src/pages/Identify.tsx',s=>{
  s=once(s,"onPhoto={file => { addImage(cameraSide, file); toast.success('Coin image captured'); }}","onPhoto={file => { addImage(cameraSide, file); toast.success('Coin image captured'); setCameraSide(cameraSide==='obverse'&&!images.has('reverse')?'reverse':null); }}","automatic next face");
  s=once(s,'className="w-full h-full object-contain"','className="w-full h-full object-contain" style={!originalView&&prepared?{backgroundColor:"#fff"}:undefined}','white captured preview');
  return s;
 });
 edit('src/components/features/listingStudio.css',s=>s+'\n.studio-photo-rail img{background:#fff}\n');
 edit('src/components/features/ItemPhotoGallery.tsx',s=>{
  s=once(s,"const coin = item?.specialist_id === 'coins';","const coin = Boolean(item);","all authorised coin specialists");
  s=once(s,"Crop canvas to coin creates a 1600 × 1600 white-background photograph from the visible bounds of the shared-worker cutout. It fills the square with the coin while preserving an 8% safety margin. Patina, wear, holes and damage remain intact; originals are always available and no live eBay listing changes.","NumisEdge — Pixel Hoover removes the exterior background locally and centres the coin on a white square canvas. Review the original and prepared image. Your original and live eBay listing remain unchanged.","existing image help");
  s=s.replaceAll("Cropping canvas…","Applying NumisEdge…").replaceAll("Crop canvas to coin","Apply NumisEdge").replaceAll("Cropping the saved cutout into the square canvas.","Processing the original, then saving its white canvas.");
  return s;
 });
 edit('src/components/features/CoinPresentation.tsx',s=>once(s,'className={`coin-presentation ${prepared ? \'is-prepared\' : \'\'} ${className}`}','className={`coin-presentation ${prepared ? \'is-prepared\' : \'\'} ${className}`} style={prepared?{backgroundColor:"#fff"}:undefined}','white collection preview'));
}
