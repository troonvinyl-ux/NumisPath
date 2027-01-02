import {listingDescriptionText} from '@swish/lib/listingPresentation';
import {useMemo,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link,useLocation,useSearchParams} from 'react-router-dom';
import PublicHeader from '@/components/layout/PublicHeader';
import {useAccount} from '@/contexts/AccountContext';
import {catalogue,orders,commerceRequest,checkoutIdentity,clearCheckoutIdentity,enquire} from '@/lib/sharedCommerce';
import {basketTotal,formatCommerceMoney as money,type BasketLine,type CommerceListing,type AcquisitionInput} from '@/shared/commerce';
import {publicHttps} from '@/lib/sharedAuction';
import {LAUNCH} from '@/constants/launch';

const msg=(e:unknown)=>e instanceof Error?e.message:String(e);
const fact=(listing:CommerceListing,...keys:string[])=>{
 for(const key of keys){
  const value=listing.item.attributes[key];
  if(value!==null&&value!==undefined&&String(value).trim())return String(value).trim();
 }
 return '';
};

export default function SharedShop({readOnly=false,embedded=false}:{readOnly?:boolean;embedded?:boolean}){
 const account=useAccount(),user=account.session?.user.id,acquisition=useLocation().pathname==='/sell-your-collection';
 const browseOnly=readOnly||(!LAUNCH.commerceEnabled&&!acquisition);
 return <>{!embedded&&<PublicHeader/>}<ShopBody key={(user??'public')+(browseOnly?':browse':'')} user={user} readOnly={browseOnly} embedded={embedded}/></>;
}

function ShopBody({user,readOnly,embedded}:{user?:string;readOnly:boolean;embedded:boolean}){
 const acquisition=useLocation().pathname==='/sell-your-collection';
 const pausedAcquisition=acquisition&&!LAUNCH.commerceEnabled;
 const cat=useQuery({queryKey:['swish-coin-shop'],queryFn:catalogue,enabled:!pausedAcquisition,retry:false,staleTime:60_000});
 const history=useQuery({queryKey:['swish-coin-shop-orders',user],queryFn:orders,enabled:!!user&&!readOnly&&!acquisition,retry:false});
 const [lines,setLines]=useState<BasketLine[]>([]);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [sent,setSent]=useState('');
 const lock=useRef(false);
 const shops=cat.data?.shops.filter(s=>s.niche_id==='coins')??[];
 const listings=cat.data?.listings.filter(l=>l.niche_id==='coins'&&shops.some(s=>s.id===l.shop_id))??[];
 const [shopId,setShopId]=useState('');
 const [files,setFiles]=useState<File[]>([]);
 const [input,setInput]=useState<AcquisitionInput>({name:'',email:'',description:'',location:'',collectionSize:'',method:'purchase',consent:false});
 const patch=<K extends keyof AcquisitionInput,>(key:K,value:AcquisitionInput[K])=>setInput(current=>({...current,[key]:value}));
 const run=async(fn:()=>Promise<void>)=>{
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{await fn();}catch(e){setError(msg(e));}
  finally{lock.current=false;setBusy(false);}
 };
 const add=(listing:CommerceListing)=>{
  setError('');
  if(lines.some(line=>listings.find(row=>row.id===line.listingId)?.shop_id!==listing.shop_id)){setError('One shop per basket. Remove other items first.');return;}
  const current=lines.find(line=>line.listingId===listing.id)?.quantity??0;
  if(current>=listing.available){setError('No additional stock available.');return;}
  setLines([...lines.filter(line=>line.listingId!==listing.id),{listingId:listing.id,quantity:current+1}]);
 };
 const checkout=()=>void run(async()=>{
  if(!user)throw new Error('Sign in to purchase.');
  basketTotal(lines,listings);
  const shop=shops.find(s=>s.id===listings.find(l=>l.id===lines[0]?.listingId)?.shop_id);
  if(!shop||shop.payment_mode==='disabled')throw new Error('Checkout is not activated for this shop.');
  const result=await commerceRequest<{orderId:string;url?:string}>('checkout',{shopId:shop.id,lines,requestKey:checkoutIdentity(user,lines)});
  if(result.url){
   const next=new URL(result.url);
   if(next.origin!=='https://checkout.stripe.com')throw new Error('Unexpected checkout destination. Check your order status.');
   window.location.assign(next.href);
  }else await history.refetch();
 });
 const submit=()=>void run(async()=>{
  const selected=shopId||shops.find(s=>s.features.acquisition)?.id;
  if(!selected||!input.consent)throw new Error('Select a shop and confirm contact consent.');
  if(files.length>6||files.reduce((n,file)=>n+file.size,0)>6_500_000||files.some(file=>file.size>5_242_880||!['image/jpeg','image/png','image/webp'].includes(file.type)))throw new Error('Up to six JPEG, PNG or WebP photos, 6.5 MB total.');
  const photos=await Promise.all(files.map(file=>new Promise<{base64:string;type:string}>((resolve,reject)=>{
   const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve({base64:String(reader.result).split(',')[1],type:file.type});reader.readAsDataURL(file);
  })));
  const result=await enquire(selected,input,photos);
  if(!result.id)throw new Error('Enquiry receipt unconfirmed.');
  setSent(result.id+(result.photoWarning?' · '+result.photoWarning:''));
 });
 const loadError=error||msg(cat.error||history.error);

 if(readOnly)return <section id={embedded?undefined:'main-content'} className="mx-auto max-w-6xl space-y-5 p-5">
  <h1 className="font-serif text-3xl font-semibold">NumisPath Coin Shop</h1>
  <p className="rounded-lg border border-border bg-secondary/40 p-3 text-sm text-muted-foreground" role="status">Browse-only preview of published NumisPath Shop stock. Checkout, orders and collection enquiries are disabled.</p>
  {cat.isPending&&<p role="status">Reading the existing SWISH catalogue…</p>}
  {(cat.error||error)&&<p role="alert">{loadError}</p>}
  {!cat.error&&<ShopBrowse listings={listings} shops={shops} loading={cat.isPending}/>}
 </section>;

 if(pausedAcquisition)return <main id="main-content" className="mx-auto max-w-6xl space-y-4 p-5">
  <h1 className="font-serif text-3xl font-semibold">Sell your coin collection</h1>
  <p role="status" className="rounded-lg border border-border p-4 text-muted-foreground">Collection enquiries are not enabled. Browse published coin stock without submitting an enquiry.</p>
  <Link className="secondary-button" to="/shop?channel=retail">Browse NumisPath Shop</Link>
 </main>;

 return <main id="main-content" className="mx-auto max-w-6xl space-y-5 p-5">
  <h1 className="font-serif text-3xl font-semibold">{acquisition?'Sell your coin collection':'NumisPath Coin Shop'}</h1>
  <div className="flex flex-wrap gap-3"><Link className="secondary-button" to="/shop">Coin shop</Link><Link className="secondary-button" to="/sell-your-collection">Sell your collection</Link><Link className="secondary-button" to="/app/collection">My collection</Link></div>
  {cat.isPending&&<p role="status">Reading the existing SWISH catalogue…</p>}
  {(cat.error||history.error||error)&&<p role="alert">{loadError}</p>}
  {acquisition?<>{sent?<p role="status">Enquiry received. Reference: {sent}</p>:shops.some(s=>s.features.acquisition)?<form className="panel space-y-3 p-4" onSubmit={e=>{e.preventDefault();submit();}}>
   <label>Shop<select className="field" value={shopId||shops.find(s=>s.features.acquisition)?.id||''} onChange={e=>setShopId(e.target.value)}>{shops.filter(s=>s.features.acquisition).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   {(['name','email','location','collectionSize'] as const).map(key=><label key={key} className="block">{key==='collectionSize'?'Approximate collection size':key[0].toUpperCase()+key.slice(1)}<input required={key==='name'||key==='email'} type={key==='email'?'email':'text'} className="field" value={input[key]} onChange={e=>patch(key,e.target.value)}/></label>)}
   <label>Collection description<textarea required className="field" value={input.description} onChange={e=>patch('description',e.target.value)}/></label>
   <label>Preferred approach<select className="field" value={input.method} onChange={e=>patch('method',e.target.value as AcquisitionInput['method'])}><option value="purchase">Purchase review</option><option value="consignment">Consignment enquiry</option><option value="self_sell">Self-selling enquiry</option></select></label>
   <label>Optional photographs<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setFiles(Array.from(e.target.files??[]))}/></label>
   <label className="flex gap-2"><input required type="checkbox" checked={input.consent} onChange={e=>patch('consent',e.target.checked)}/>I agree to be contacted about this collection.</label>
   <button className="primary-button" disabled={busy}>Submit collection enquiry</button>
  </form>:!cat.isPending&&!cat.error&&<p>No collection acquisition shop is currently published.</p>}</>:<>
   {shops.map(shop=><section className="panel p-4" key={shop.id}><h2 className="font-semibold">{shop.name}</h2><p>{shop.payment_mode==='disabled'?'Checkout is not activated.':shop.payment_mode==='sandbox'?'Sandbox — test transactions only.':'Live checkout configured.'}</p><p>{shop.shipping_policy}</p><p>{shop.return_policy}</p>{publicHttps(shop.terms_url)&&<a className="underline" target="_blank" rel="noreferrer" href={publicHttps(shop.terms_url)}>Shop terms</a>}</section>)}
   <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{listings.map(listing=><article className="panel space-y-3 p-4" key={listing.id}>{publicHttps(listing.item.photos?.[0])&&<img src={publicHttps(listing.item.photos[0])} className="h-44 w-full object-contain" alt={listing.item.title}/>}<h2 className="font-semibold">{listing.item.title}</h2><p>{money(listing.price_pence)} + {money(listing.shipping_pence)} delivery · {listing.available} available</p><p className="text-sm">{listing.item.condition} · Sold by {listing.seller_name}</p><details><summary>Coin details</summary><p className="whitespace-pre-wrap">{listingDescriptionText(listing.item.description)}</p><p>{listing.item.conditionNotes}</p></details><button className="secondary-button" disabled={busy||!listing.available||shops.find(s=>s.id===listing.shop_id)?.payment_mode==='disabled'} onClick={()=>add(listing)}>Add to basket</button></article>)}</div>
   {!cat.isPending&&!cat.error&&!listings.length&&<p>No approved coin stock is currently published.</p>}
   {lines.length>0&&<section className="panel space-y-3 p-4"><h2>Basket</h2>{lines.map(line=><div key={line.listingId} className="flex items-center gap-3">{listings.find(row=>row.id===line.listingId)?.item.title??'Stock changed'} × {line.quantity}<button className="secondary-button" disabled={busy} onClick={()=>setLines(lines.filter(row=>row.listingId!==line.listingId))}>Remove</button></div>)}<p>Checkout confirms current stock and totals, including delivery, on SWISH.</p>{user?<button className="primary-button" disabled={busy} onClick={checkout}>Continue to secure checkout</button>:<Link to="/login?next=%2Fshop" className="primary-button">Sign in to purchase</Link>}</section>}
   {user&&<section className="panel space-y-3 p-4"><h2>Shop orders</h2>{history.data?.orders.filter(order=>shops.some(shop=>shop.id===order.shop_id)).map(order=><div key={order.id}><p>{order.sandbox?'Sandbox · ':''}{order.status} · {money(order.total_pence)}</p><button className="secondary-button" disabled={busy} onClick={()=>void run(async()=>{const result=await commerceRequest<{status:string}>('reconcile',{orderId:order.id});if(['paid','expired','cancelled','refunded'].includes(result.status)){clearCheckoutIdentity(user);setLines([]);}await history.refetch();})}>Check payment status</button></div>)}</section>}
  </>}
 </main>;
}

function ShopBrowse({listings,shops,loading}:{listings:CommerceListing[];shops:{id:string;name:string;shipping_policy:string;return_policy:string}[];loading:boolean}){
 const [params]=useSearchParams(),[search,setSearch]=useState(''),[country,setCountry]=useState(''),[period,setPeriod]=useState(''),[category,setCategory]=useState(''),[metal,setMetal]=useState(''),[minimum,setMinimum]=useState(''),[maximum,setMaximum]=useState(''),[sort,setSort]=useState('title');
 const selectedId=params.get('listing')||'';
 const selected=listings.find(listing=>listing.id===selectedId);
 const countries=[...new Set(listings.map(listing=>fact(listing,'country','country_of_origin')).filter(Boolean))].sort();
 const periods=[...new Set(listings.map(listing=>fact(listing,'period','historical_period')).filter(Boolean))].sort();
 const categories=[...new Set(listings.map(listing=>fact(listing,'category','coin_type','civilisation','type','collection_category')).filter(Boolean))].sort();
 const metals=[...new Set(listings.map(listing=>fact(listing,'metal','material')).filter(Boolean))].sort();
 const visible=useMemo(()=>listings.filter(listing=>{
  const text=[listing.item.title,listing.item.description,...Object.values(listing.item.attributes)].join(' ').toLocaleLowerCase();
  const low=minimum===''?0:Number(minimum)*100,high=maximum===''?Infinity:Number(maximum)*100;
  return (!search||text.includes(search.toLocaleLowerCase()))&&(!country||fact(listing,'country','country_of_origin')===country)&&(!period||fact(listing,'period','historical_period')===period)&&(!category||fact(listing,'category','coin_type','civilisation','type','collection_category')===category)&&(!metal||fact(listing,'metal','material')===metal)&&(!minimum||listing.price_pence>=low)&&(!maximum||listing.price_pence<=high);
 }),[listings,search,country,period,category,metal,minimum,maximum]).slice().sort((a,b)=>sort==='price-asc'?a.price_pence-b.price_pence:sort==='price-desc'?b.price_pence-a.price_pence:a.item.title.localeCompare(b.item.title));

 if(selectedId&&selected)return <section className="space-y-5">
  <Link className="inline-flex text-sm text-primary underline" to="/shop?channel=retail">← Back to NumisPath Shop</Link>
  <article className="grid gap-8 rounded-xl border border-border p-5 md:grid-cols-2">
   <div className="grid content-start grid-cols-2 gap-3">{selected.item.photos.map((url,index)=>publicHttps(url)?<img key={url+index} src={publicHttps(url)} alt={selected.item.title+' · photo '+(index+1)} loading="lazy" className="aspect-square w-full rounded-lg object-contain"/>:null)}</div>
   <div className="space-y-4"><p className="text-xs uppercase tracking-wider text-primary">{[fact(selected,'country','country_of_origin'),fact(selected,'period','historical_period')].filter(Boolean).join(' · ')}</p><h2 className="font-serif text-3xl">{selected.item.title}</h2><p className="font-serif text-2xl text-primary">{money(selected.price_pence)}</p><p className="text-sm text-muted-foreground">Delivery {money(selected.shipping_pence)} · {selected.available} available</p><p>{selected.item.condition}{selected.item.conditionNotes?' · '+selected.item.conditionNotes:''}</p><p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{listingDescriptionText(selected.item.description)}</p><dl className="grid grid-cols-2 gap-3">{Object.entries(selected.item.attributes).filter(([,value])=>value!==null&&String(value).trim()).map(([key,value])=><div key={key}><dt className="text-xs text-muted-foreground">{key}</dt><dd className="text-sm">{value}</dd></div>)}</dl><p className="text-xs text-muted-foreground">Sold by {selected.seller_name}. Purchase and checkout are not available in this preview.</p></div>
  </article>
 </section>;
 if(selectedId)return <section className="space-y-4"><p role="status">This shop listing is no longer available.</p><Link className="text-sm text-primary underline" to="/shop?channel=retail">Back to NumisPath Shop</Link></section>;
 return <section className="space-y-5">
  <div className="grid gap-3 rounded-xl border border-border bg-secondary/20 p-4 md:grid-cols-2 lg:grid-cols-3">
   <label className="lg:col-span-3"><span className="sr-only">Search shop coins</span><input aria-label="Search shop coins" className="field" placeholder="Search coins…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label className="text-sm">Country<select aria-label="Filter shop by country" className="field" value={country} onChange={e=>setCountry(e.target.value)}><option value="">All countries</option>{countries.map(value=><option key={value}>{value}</option>)}</select></label>
   <label className="text-sm">Period<select aria-label="Filter shop by period" className="field" value={period} onChange={e=>setPeriod(e.target.value)}><option value="">All periods</option>{periods.map(value=><option key={value}>{value}</option>)}</select></label>
   <label className="text-sm">Category / civilisation<select aria-label="Filter shop by category" className="field" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(value=><option key={value}>{value}</option>)}</select></label>
   <label className="text-sm">Metal<select aria-label="Filter shop by metal" className="field" value={metal} onChange={e=>setMetal(e.target.value)}><option value="">All metals</option>{metals.map(value=><option key={value}>{value}</option>)}</select></label>
   <label className="text-sm">Minimum price (£)<input className="field" aria-label="Minimum shop price" type="number" min="0" value={minimum} onChange={e=>setMinimum(e.target.value)}/></label>
   <label className="text-sm">Maximum price (£)<input className="field" aria-label="Maximum shop price" type="number" min="0" value={maximum} onChange={e=>setMaximum(e.target.value)}/></label>
   <label className="text-sm">Sort<select aria-label="Sort shop coins" className="field" value={sort} onChange={e=>setSort(e.target.value)}><option value="title">Name</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label>
  </div>
  {shops.map(shop=><section className="rounded-xl border border-border bg-secondary/20 p-4" key={shop.id}><h2 className="font-serif text-xl">{shop.name}</h2><p className="mt-1 text-sm text-muted-foreground">{shop.shipping_policy}</p><p className="text-sm text-muted-foreground">{shop.return_policy}</p></section>)}
  <p aria-live="polite" className="text-sm text-muted-foreground">{loading?'Loading published stock…':visible.length+' published coins'}</p>
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.map(listing=><article className="overflow-hidden rounded-xl border border-border bg-secondary/30" key={listing.id}><Link to={'/shop?channel=retail&listing='+encodeURIComponent(listing.id)} className="block p-4 focus-visible:outline focus-visible:outline-primary">{listing.item.photos.length?<div className="grid grid-cols-2 gap-2">{listing.item.photos.slice(0,2).map((url,index)=>publicHttps(url)?<img key={url+index} src={publicHttps(url)} alt={listing.item.title+' · photo '+(index+1)} loading="lazy" className="aspect-square w-full rounded-lg object-contain"/>:null)}</div>:<div className="grid aspect-[2/1] place-items-center text-sm text-muted-foreground">Photographs unavailable</div>}<h2 className="mt-3 font-serif text-xl">{listing.item.title}</h2><p className="mt-1 text-xs text-muted-foreground">{[fact(listing,'country','country_of_origin'),fact(listing,'period','historical_period'),fact(listing,'metal','material')].filter(Boolean).join(' · ')}</p><p className="mt-3 font-serif text-xl text-primary">{money(listing.price_pence)}</p><p className="text-xs text-muted-foreground">{listing.available>0?listing.available+' in stock':'Out of stock'}</p><span className="mt-3 inline-flex text-sm text-primary underline">View coin details</span></Link></article>)}</div>
  {!loading&&!visible.length&&<p className="rounded-lg border border-border p-8 text-center text-muted-foreground">{listings.length?'No published coins match those filters.':'No approved NumisPath Shop stock is currently published.'}</p>}
  <Link className="text-sm text-primary underline" to="/shop">Return to coin showcase</Link>
 </section>;
}
