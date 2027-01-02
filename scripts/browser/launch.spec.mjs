import {test,expect} from '@playwright/test';
import {existsSync} from 'node:fs';
const workbook=process.env.NUMISPATH_NUMISTA_WORKBOOK;
test('public mobile journey has register, log in, transfer and privacy routes',async({page})=>{await page.goto('/');await expect(page.getByRole('heading',{name:'Your collection. Beautifully organised.'})).toBeVisible();await page.getByRole('link',{name:'Start your free collection',exact:true}).first().click();await expect(page.getByRole('heading',{name:'Start your free collection'})).toBeVisible();await expect(page.getByRole('button',{name:'Create free account',exact:true})).toBeVisible();await expect(page.getByLabel('Email',{exact:true})).toBeVisible();await expect(page.getByText('photo links are public',{exact:false})).toBeVisible();await page.goto('/forgot-password');await expect(page.getByLabel('Email',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Send recovery email'})).toBeVisible();await page.goto('/privacy');await expect(page.getByRole('heading',{name:'Privacy information'})).toBeVisible();});
test('anonymous visitors can open Identify before signing in',async({page})=>{await page.goto('/');await page.locator('#main-content').getByRole('link',{name:'Identify a coin',exact:true}).click();await expect(page).toHaveURL(/\/identify$/);await expect(page.locator('main').getByRole('heading',{name:'Identify a coin'}).first()).toBeVisible();});
test('CSV previews legitimate repeated N# records without committing inventory',async({page})=>{await page.goto('/transfer');await page.getByLabel('Numista collection export').setInputFiles({name:'coins.csv',mimeType:'text/csv',buffer:Buffer.from('Country,N#,Title,Quantity,Weight,Weight,Private notes\nUK,12,First specimen,1,5,4.9,First note\nUK,12,Second specimen,2,5,5.1,Second note\n')});await expect(page.getByRole('heading',{name:'Specimen preview'})).toBeVisible();const preview=page.getByRole('table',{name:'Numista exported specimens, quantities and validation'});await expect(preview.getByRole('row').filter({hasText:'First specimen'})).toHaveCount(1);await expect(preview.getByRole('row').filter({hasText:'Second specimen'})).toHaveCount(1);await expect(page.getByRole('button',{name:'Save import · not yet available'})).toBeDisabled();await expect(page.getByText('1 additional records sharing an N#',{exact:false})).toBeVisible();});
test('KeenOnCoins workbook acceptance requires the real supplied file',async({page},info)=>{test.skip(!workbook||!existsSync(workbook),'KeenOnCoins_export.xlsx is not supplied. Synthetic tests are not acceptance.');await page.goto('/transfer');await page.getByLabel('Numista collection export').setInputFiles(workbook);await expect(page.getByRole('heading',{name:'Specimen preview'})).toBeVisible();const stats=await page.locator('main').evaluate(main=>Array.from(main.querySelectorAll('div.grid > div')).map(div=>div.textContent));expect(stats.some(s=>s.includes('Exported records86'))).toBeTruthy();expect(stats.some(s=>s.includes('Distinct N# types84'))).toBeTruthy();await expect(page.getByText('Review column mapping · 33 columns',{exact:true})).toBeVisible();await info.attach('Acceptance limitation',{body:'Workbook preview only. Server commit, idempotency and rollback remain blocked; not a completed import acceptance.',contentType:'text/plain'});});
test('anonymous collection access redirects to shared login',async({page})=>{await page.goto('/app/collection');await expect(page).toHaveURL(/\/login/);await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();});
test('checklist starts without migrated automatic approvals and persists manual tasks',async({page})=>{await page.addInitScript(()=>{localStorage.setItem('numispath.go-live.v1',JSON.stringify({'entry-1':true,'entry-approved':true}));});await page.goto('/live');await expect(page.getByText('0 of 10 sections approved',{exact:true})).toBeVisible();await expect(page.getByRole('checkbox',{name:'Section approved and signed off'}).first()).toBeDisabled();const first=page.getByRole('checkbox',{name:'Approve home page design, branding, wording and mobile layout.'});await first.check();await page.reload();await expect(first).toBeChecked();await first.uncheck();await expect(page.getByRole('checkbox',{name:'Section approved and signed off'}).first()).toBeDisabled();});
test('implemented source tasks are separate from manual production approvals',async({page})=>{await page.goto('/live');await expect(page.getByText('18 code tasks implemented · production acceptance pending',{exact:true})).toBeVisible();await expect(page.getByText('0 of 10 sections approved',{exact:true})).toBeVisible();await expect(page.getByRole('checkbox',{name:'Section approved and signed off'}).first()).toBeDisabled();await page.getByRole('button',{name:'Download progress'}).click();await expect(page.getByText('Checklist download requested.',{exact:true})).toBeVisible();});
test('no mobile horizontal overflow on public launch pages',async({page})=>{for(const path of ['/','/identify','/register','/login','/transfer','/privacy','/terms','/support','/status','/live']){await page.goto(path);await expect(page.locator('main')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();}});
test('public showcase works anonymously while commerce stays paused',async({page})=>{
 const commerceRequests=[],catalogueRequests=[];
 page.on('request',request=>{
  if(!/\/functions\/v1\/(?:swish-commerce|swish-ebay-|swish-auction)/.test(request.url())||request.method()==='OPTIONS')return;
  let action;try{action=request.postDataJSON()?.action;}catch{/* Other endpoints remain forbidden */}
  if(request.url().endsWith('/swish-commerce')&&action==='numispath_catalogue')catalogueRequests.push(action);
  else commerceRequests.push({url:request.url(),action});
 });
 await page.goto('/');
 await expect(page.getByText('Build your free collection of up to 250 coins.',{exact:false})).toBeVisible();
 for(const name of ['Sell your collection','Seller hub','Orders','Performance'])await expect(page.getByRole('link',{name,exact:true})).toHaveCount(0);
 await page.route('**/functions/v1/swish-commerce',route=>{
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS'};
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  return route.request().postDataJSON()?.action==='numispath_catalogue'?route.fulfill({json:[],headers}):route.abort();
 });
 await page.goto('/shop');await expect(page.getByRole('heading',{name:'Coins worth collecting.'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'The collection is being curated'})).toBeVisible();
 await page.goto('/sell-your-collection');await expect(page).toHaveURL(/\/$/);
 await page.goto('/seller.html#/ebay/orders');await expect(page).toHaveURL(/\/login/);
 for(const path of ['/app/listings','/app/sell','/app/orders','/app/reports','/app/shop-management','/opportunities']){await page.goto(path);await expect(page).toHaveURL(/\/login/);}
 expect(catalogueRequests.length).toBeGreaterThan(0);
 expect(commerceRequests).toEqual([]);
});


test('catalogue shows both coin faces, filters and links to the saved eBay listing',async({page})=>{
 const id='7ac3a7b0-1234-4321-aaaa-123456789abc';
 const coin={id,mode:'premium',title:'Test Roman denarius',material:'Silver',country:'Roman Empire',denomination:'Denarius',ruler:'Trajan',period:'Ancient',photos:['https://i.ebayimg.com/images/test-front.png','https://i.ebayimg.com/images/test-back.png'],price:495,ebayItemNumber:'123456789012'};
 await page.route('https://i.ebayimg.com/images/test-*.png',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP0kAAAAASUVORK5CYII=','base64')}));
 await page.route('**/functions/v1/swish-commerce',r=>r.fulfill({json:[coin],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS'}}));
 await page.goto('/shop');
 await expect(page.getByRole('heading',{name:coin.title})).toBeVisible();
 await expect(page.getByRole('img',{name:coin.title+' — photograph 1'})).toBeVisible();
 await expect(page.getByRole('img',{name:coin.title+' — photograph 2'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Buy on eBay',exact:true})).toHaveAttribute('href','https://www.ebay.co.uk/itm/123456789012');
 const filterToggle=page.getByRole('button',{name:/^Filters/});
 if(await filterToggle.isVisible())await filterToggle.click();
 await page.getByLabel('Maximum price').fill('100');
 await expect(page.getByRole('heading',{name:'No matching coins'})).toBeVisible();
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(page.getByRole('heading',{name:coin.title})).toBeVisible();
 await page.getByLabel('Filter by denomination').selectOption('Denarius');
 await expect(page.getByRole('heading',{name:coin.title})).toBeVisible();
 const catalogue=page.locator('#browse-coins');
 expect(await catalogue.evaluate(el=>getComputedStyle(el).backgroundColor===getComputedStyle(document.body).backgroundColor)).toBeTruthy();
 expect(await page.getByRole('img',{name:coin.title+' — photograph 1'}).evaluate(el=>getComputedStyle(el.parentElement).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
 // Portrait tablets keep the filters beside the coins instead of above them.
 await page.setViewportSize({width:820,height:1180});
 await expect(page.getByRole('complementary',{name:'Coin catalogue filters'})).toBeVisible();
 await expect(filterToggle).toBeHidden();
 const side=await page.getByRole('complementary',{name:'Coin catalogue filters'}).boundingBox();
 const card=await page.getByRole('article').boundingBox();
 expect(side.x+side.width).toBeLessThan(card.x);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
 // On phones the same controls are still reachable from the compact filter button.
 await page.setViewportSize({width:390,height:844});
 await expect(filterToggle).toBeVisible();
 if(await filterToggle.getAttribute('aria-expanded')==='true')await filterToggle.click();
 await expect(page.getByRole('complementary',{name:'Coin catalogue filters'})).toBeHidden();
 await filterToggle.click();
 await expect(page.getByLabel('Filter by denomination')).toHaveValue('Denarius');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
});
