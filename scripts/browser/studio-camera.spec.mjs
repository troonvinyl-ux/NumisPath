import {test,expect} from '@playwright/test';
async function fakeCamera(page,torch=true,denied=false){
 await page.addInitScript(({torch,denied})=>{
  window.__studioSettings=[];window.__studioTracks=[];
  Object.defineProperty(window,'ImageCapture',{value:undefined,configurable:true});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
   if(denied)throw new DOMException('Camera permission denied','NotAllowedError');
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d');
   const draw=()=>{ctx.fillStyle='white';ctx.fillRect(0,0,640,480);ctx.fillStyle='#846234';ctx.beginPath();ctx.arc(320,240,130,0,Math.PI*2);ctx.fill();};
   draw();const stream=canvas.captureStream(10),track=stream.getVideoTracks()[0];
   track.getCapabilities=()=>({torch,focusMode:['continuous']});track.getSettings=()=>({torch:false});
   track.applyConstraints=async settings=>{window.__studioSettings.push(settings);};
   const timer=setInterval(draw,100),stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);stop();};
   window.__studioTracks.push(track);return stream;
  }}});
 },{torch,denied});
}
async function openCamera(page){
 await page.goto('/scripts/browser/fixtures/studio-camera.html');
 await expect(page.getByRole('dialog')).toBeVisible();
}
test('camera covers the mobile viewport and captures both original faces',async({page})=>{
 await fakeCamera(page);await openCamera(page);
 const shutter=page.getByRole('button',{name:'Capture obverse',exact:true});await expect(shutter).toBeEnabled();
 const box=await page.getByRole('dialog').boundingBox(),viewport=page.viewportSize();
 expect(Math.abs(box.x)).toBeLessThan(1);expect(Math.abs(box.y)).toBeLessThan(1);
 expect(Math.abs(box.width-viewport.width)).toBeLessThan(1);expect(Math.abs(box.height-viewport.height)).toBeLessThan(1);
 await page.getByRole('button',{name:'Torch',exact:true}).click();await expect(page.getByRole('button',{name:'Torch on'})).toHaveAttribute('aria-pressed','true');
 await shutter.click();await expect(page.getByRole('heading',{name:/Reverse/})).toBeVisible();
 await expect(page.getByRole('img',{name:'Captured obverse'})).toBeVisible();
 await page.getByRole('button',{name:'Capture reverse',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(page.getByRole('img',{name:'Saved obverse'})).toBeVisible();await expect(page.getByRole('img',{name:'Saved reverse'})).toBeVisible();
 expect(await page.evaluate(()=>window.__studioTracks.every(track=>track.readyState==='ended'))).toBeTruthy();
 expect(await page.evaluate(()=>window.__studioSettings.some(s=>s.advanced?.some(a=>a.torch===true)))).toBeTruthy();
});
test('unsupported torch is visible but disabled; digital zoom remains available',async({page})=>{
 await fakeCamera(page,false);await openCamera(page);await expect(page.getByRole('button',{name:'Capture obverse',exact:true})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Torch',exact:true})).toBeDisabled();await expect(page.getByText(/Torch unavailable in this browser/)).toBeVisible();
 await expect(page.getByRole('slider',{name:'Camera zoom'})).toBeEnabled();await page.getByRole('button',{name:'Close camera'}).click();
 await expect(page.getByRole('heading',{name:'Camera closed'})).toBeVisible();
});
test('denied camera gives device-camera and library alternatives',async({page})=>{
 await fakeCamera(page,false,true);await openCamera(page);
 await expect(page.getByRole('alert')).toContainText('Allow camera access');await expect(page.getByRole('button',{name:'Capture obverse',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Device camera',exact:true})).toBeEnabled();await expect(page.getByRole('button',{name:'Library',exact:true})).toBeEnabled();
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('landscape keeps shutter within the visible viewport',async({page})=>{
 await page.setViewportSize({width:844,height:390});await fakeCamera(page);await openCamera(page);
 const shutter=page.getByRole('button',{name:'Capture obverse',exact:true});await expect(shutter).toBeEnabled();const box=await shutter.boundingBox();expect(box.y+box.height).toBeLessThanOrEqual(390);
});
