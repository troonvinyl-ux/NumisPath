import {test,expect} from '@playwright/test';
async function fakeCamera(page,torch=true,denied=false,portrait=false){
 await page.addInitScript(({torch,denied,portrait})=>{
  window.__studioSettings=[];window.__studioTracks=[];
  Object.defineProperty(window,'ImageCapture',{value:undefined,configurable:true});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
   if(denied)throw new DOMException('Camera permission denied','NotAllowedError');
   const canvas=document.createElement('canvas');canvas.width=portrait?480:640;canvas.height=portrait?640:480;const ctx=canvas.getContext('2d');
   const draw=()=>{ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#846234';ctx.beginPath();ctx.arc(canvas.width/2,canvas.height/2,130,0,Math.PI*2);ctx.fill();};
   draw();const stream=canvas.captureStream(10),track=stream.getVideoTracks()[0];
   track.getCapabilities=()=>({torch,focusMode:['continuous']});track.getSettings=()=>({torch:false});
   track.applyConstraints=async settings=>{window.__studioSettings.push(settings);};
   const timer=setInterval(draw,100),stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);stop();};
   window.__studioTracks.push(track);return stream;
  }}});
 },{torch,denied,portrait});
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

test('standalone route uses shared scanner, two auto cutouts and unclipped portrait originals',async({page})=>{
 await fakeCamera(page,true,false,true);
 await page.goto('/scripts/browser/fixtures/shared-scan.html');
 const shutter=page.getByRole('button',{name:'Take photograph'}),done=page.getByRole('button',{name:'Identify',exact:true});
 await expect(shutter).toBeEnabled();await expect(page.getByRole('button',{name:'Take full-resolution photo with device camera'})).toBeVisible();
 await expect(page.locator('.studio-camera-surface')).toHaveCSS('background-color','rgb(0, 0, 0)');
 await expect(page.locator('.capture-frame.is-coin')).toHaveCSS('border-top-color','rgb(223, 185, 110)');
 const dialog=await page.getByRole('dialog').boundingBox(),viewport=page.viewportSize();
 expect(Math.abs(dialog.width-viewport.width)).toBeLessThan(1);expect(Math.abs(dialog.height-viewport.height)).toBeLessThan(1);
 await shutter.click();await expect(page.getByRole('button',{name:/Photo 1: Obverse/})).toBeVisible();await expect(done).toHaveCount(0);
 await expect(shutter).toBeEnabled();await shutter.click();await expect(page.getByRole('button',{name:/Photo 2: Reverse/})).toBeVisible();await expect(done).toBeEnabled();await done.click();
 await expect(page.locator('img[alt*="local transparent cutout"]')).toHaveCount(2);
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('img[alt*="local transparent cutout"]')).every(img=>img.complete&&img.naturalWidth>0));
 const cutouts=await page.locator('.np-photo img').evaluateAll(images=>images.map(img=>{
  const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
  return {background:getComputedStyle(img).backgroundColor,alpha:ctx.getImageData(0,0,1,1).data[3]};
 }));
 expect(cutouts).toEqual([{background:'rgb(0, 0, 0)',alpha:0},{background:'rgb(0, 0, 0)',alpha:0}]);
 await page.getByRole('button',{name:'View original'}).first().click();
 const image=await page.locator('.np-photo img').first().evaluate(img=>({box:img.getBoundingClientRect().toJSON(),tile:img.parentElement.getBoundingClientRect().toJSON(),fit:getComputedStyle(img).objectFit,width:img.naturalWidth,height:img.naturalHeight}));
 expect(image.height).toBeGreaterThan(image.width);expect(image.box.height).toBeLessThanOrEqual(image.tile.height+1);expect(image.box.width).toBeLessThanOrEqual(image.tile.width+1);expect(image.fit).toBe('contain');
 expect(await page.evaluate(()=>window.__studioTracks.every(track=>track.readyState==='ended'))).toBeTruthy();
});
