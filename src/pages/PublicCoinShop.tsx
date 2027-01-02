import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, BookOpen, Coins, Search, ImageOff } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import Footer from '@/components/layout/Footer';
import { getBackend } from '@/lib/backend';
import { coinPrice, descriptionText, ebayCoinUrl, priceLabel, PUBLIC_COIN_ID, readPublicCoin, searchCoins, showcaseLabel, type PublicCoin, type ShowcaseMode, type CoinFacets } from '@/lib/publicCoinShowcase';

const pageSize=100;
async function catalogue(id?:string, signal?:AbortSignal) {
 const coins:PublicCoin[]=[];
 // Fetch the public allowlisted projection from the existing read-only gateway action.
 for(let offset=0; ;offset+=pageSize){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  const {data,error}=await getBackend().functions.invoke('swish-commerce',{body:{action:'numispath_catalogue',id:id||null,limit:id?1:pageSize,offset}});
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  if(error)throw new Error('The coin catalogue is temporarily unavailable.');
  if(!Array.isArray(data))throw new Error('Unexpected catalogue response.');
  for(const raw of data){const coin=readPublicCoin(raw);if(coin&&!coins.some(c=>c.id===coin.id))coins.push(coin);}
  if(id||data.length<pageSize)break;
  if(offset>=4900)throw new Error('The catalogue is too large to load. Please try again later.');
 }
 return coins;
}
const ranges:{id:'all'|ShowcaseMode;label:string}[]=[{id:'all',label:'All coins'},{id:'premium',label:'Premium collection'},{id:'shop',label:'Coin shop'},{id:'display',label:'Collector showcase'}];
function CoinPhoto({url,alt,className=''}:{url?:string;alt:string;className?:string}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[url]);
 return <div className={'flex items-center justify-center overflow-hidden bg-white text-[#706b61] '+className}>{url&&!failed?<img src={url} alt={alt} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" onError={()=>setFailed(true)}/>:<div className="flex flex-col items-center gap-2 p-4 text-center text-sm"><ImageOff size={28} strokeWidth={1.2}/>Photo unavailable</div>}</div>;
}
function Purchase({coin}:{coin:PublicCoin}){
 const url=ebayCoinUrl(coin);
 return url?<a className="primary-button w-full" href={url} target="_blank" rel="noopener noreferrer">View / buy on eBay <ArrowUpRight size={18}/></a>:<div className="rounded-lg border border-border p-3 text-center text-sm text-muted-foreground">Display only · no purchase link</div>;
}
function CoinFaces({coin}:{coin:PublicCoin}){
 const photos=coin.photos.slice(0,2);
 return <div className="flex aspect-[2/1] w-full items-center justify-center gap-2 bg-white px-4 py-3 sm:px-5">{photos.length?photos.map((url,i)=><CoinPhoto key={url} url={url} alt={coin.title+' — photograph '+(i+1)} className="aspect-square max-h-full w-1/2"/>):<CoinPhoto alt={coin.title} className="h-full w-full"/>}</div>;
}
function CoinCard({coin}:{coin:PublicCoin}){
 return <article className="flex h-full flex-col border-b border-[#dedbd2] bg-white px-2 pb-5 text-[#292822]">
  <Link to={'/shop/'+coin.id} className="block focus-visible:outline focus-visible:outline-primary"><CoinFaces coin={coin}/><div className="px-2 pt-4 text-center"><p className="text-xs font-medium uppercase tracking-wider text-[#766441]">{coin.mode==='premium'?'Premium collection':coin.mode==='display'?'Collector showcase':null}</p><h2 className="mt-1 font-serif text-xl leading-snug">{coin.title}</h2><p className="mt-1 text-xs text-[#706b61]">{[coin.period,coin.country,coin.material].filter(Boolean).join(' · ')}</p></div></Link>
  <div className="mt-auto px-2 pt-3 text-center">{coin.price!==null&&<p className="font-serif text-xl">{coinPrice(coin.price)}</p>}{coin.mode==='display'&&<p className="text-sm text-[#706b61]">Display only</p>}<Link className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-[#655332] underline decoration-[#bfb296] underline-offset-4" to={'/shop/'+coin.id}>View coin <ArrowUpRight size={14}/></Link>{ebayCoinUrl(coin)&&<a href={ebayCoinUrl(coin)!} target="_blank" rel="noopener noreferrer" className="ml-3 inline-flex gap-1 text-sm text-[#655332] underline underline-offset-4">Buy on eBay <ArrowUpRight size={14}/></a>}</div>
 </article>;
}
function CoinDetail({coin}:{coin:PublicCoin}){
 const [photo,setPhoto]=useState(0);
 const fields=[['Period',coin.period],['Country / region',coin.country],['Ruler',coin.ruler],['Date',coin.date],['Denomination',coin.denomination],['Metal',coin.material],['Mint',coin.mint],['Weight',coin.weightGrams?coin.weightGrams+' g':null],['Diameter',coin.diameterMm?coin.diameterMm+' mm':null],['Reference',coin.catalogueNumber]].filter(([,v])=>v);
 return <><Link className="mb-5 inline-flex items-center gap-2 text-sm text-primary" to="/shop"><ArrowLeft size={17}/> Back to all coins</Link>
  <div className="grid gap-8 lg:grid-cols-2"><div><div className="rounded-xl border border-border bg-white"><CoinFaces coin={coin}/>{coin.photos.length>0&&<CoinPhoto url={coin.photos[photo]} alt={coin.title+' — enlarged photograph '+(photo+1)} className="mx-auto aspect-square w-full max-w-sm"/>}</div>
  {coin.photos.length>1&&<div className="mt-3 flex flex-wrap gap-2">{coin.photos.map((url,i)=><button key={url} type="button" aria-label={'View photograph '+(i+1)} aria-pressed={photo===i} className={'overflow-hidden rounded-md border-2 '+(photo===i?'border-primary':'border-border')} onClick={()=>setPhoto(i)}><CoinPhoto url={url} alt="" className="h-20 w-20"/></button>)}</div>}</div>
  <section className="space-y-5"><p className="text-sm font-semibold uppercase tracking-wider text-primary">{showcaseLabel(coin.mode)}</p><h1 className="font-serif text-4xl leading-tight sm:text-5xl">{coin.title}</h1>
   {coin.price!==null&&<div><p className="text-muted-foreground">{priceLabel(coin)}</p><p className="font-serif text-3xl">{coinPrice(coin.price)}</p></div>}
   <Purchase coin={coin}/>{coin.mode!=='display'&&<p className="text-xs text-muted-foreground">eBay confirms the current price, listing format, availability, delivery and checkout.</p>}
   {fields.length>0&&<dl className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-xl border border-border p-5">{fields.map(([k,v])=><div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 break-words">{v}</dd></div>)}</dl>}
   {descriptionText(coin.description)&&<div><h2 className="font-serif text-2xl">About this coin</h2><p className="mt-3 whitespace-pre-line break-words leading-relaxed text-muted-foreground">{descriptionText(coin.description)}</p></div>}
  </section></div></>;
}
function Browse({coins,loading,error,retry}:{coins:PublicCoin[];loading?:boolean;error?:boolean;retry?:()=>void}){
 const [mode,setMode]=useState<'all'|ShowcaseMode>('all'),[query,setQuery]=useState(''),[metal,setMetal]=useState(''),[sort,setSort]=useState('recent');
 const [facets,setFacets]=useState<CoinFacets>({}),[page,setPage]=useState(1);
 const choices=(key:'material'|'country'|'denomination'|'ruler'|'period')=>[...new Set(coins.map(c=>c[key]).filter((v):v is string=>!!v))].sort((a,b)=>a.localeCompare(b));
 const shown=searchCoins(coins,mode,query,metal,sort,facets),perPage=12,pages=Math.max(1,Math.ceil(shown.length/perPage)),current=Math.min(page,pages);
 const clear=()=>{setMode('all');setQuery('');setMetal('');setFacets({});setPage(1)};
 const filter=(key:keyof CoinFacets,value:string)=>{setFacets(prev=>({...prev,[key]:value}));setPage(1)};
 const selectClass="min-h-11 w-full rounded-md border border-[#d9d6cd] bg-white px-3 text-sm text-[#292822]";
 return <><section className="border-b border-border pb-8 pt-3 sm:pt-6">
   <p className="text-xs font-medium uppercase tracking-[.18em] text-primary">NumisPath · Coin cabinet</p><h1 className="mt-3 font-serif text-4xl leading-tight sm:text-6xl">Coins worth collecting.</h1>
   <p className="mt-4 max-w-2xl text-muted-foreground">Discover selected ancient, world and historic coins, including exceptional specimens and pieces retained for study.</p>
   <nav aria-label="Collection ranges" className="mt-6 flex flex-wrap gap-2">{ranges.map(r=><button key={r.id} type="button" aria-pressed={mode===r.id} onClick={()=>{setMode(r.id);setPage(1)}} className={'min-h-11 rounded-full border px-4 text-sm font-medium '+(mode===r.id?'border-primary bg-primary text-primary-foreground':'border-border hover:border-primary')}>{r.label}</button>)}</nav></section>
  <section id="browse-coins" className="mt-8 scroll-mt-6 rounded-lg bg-white p-4 text-[#292822] sm:p-6">
   <div className="grid gap-8 lg:grid-cols-[215px_minmax(0,1fr)]">
    <aside aria-label="Coin catalogue filters" className="space-y-4 border-[#dedbd2] lg:border-r lg:pr-5">
      <div className="flex items-center justify-between"><h2 className="font-serif text-xl">Refine collection</h2><button type="button" className="text-xs underline" onClick={clear}>Reset</button></div>
      <label className="flex min-h-11 items-center gap-2 rounded-md border border-[#d9d6cd] px-3"><Search size={17}/><input aria-label="Search coins" placeholder="Ruler, date, region…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} className="min-w-0 flex-1 bg-transparent outline-none"/></label>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
       {([['country','Country / region'],['period','Period'],['denomination','Denomination'],['ruler','Ruler']] as const).map(([key,label])=><label key={key} className="space-y-1 text-xs font-medium"><span>{label}</span><select aria-label={'Filter by '+label.toLowerCase()} className={selectClass} value={facets[key]||''} onChange={e=>filter(key,e.target.value)}><option value="">All</option>{choices(key).map(v=><option key={v}>{v}</option>)}</select></label>)}
       <label className="space-y-1 text-xs font-medium"><span>Metal</span><select aria-label="Filter by metal" value={metal} onChange={e=>{setMetal(e.target.value);setPage(1)}} className={selectClass}><option value="">All metals</option>{choices('material').map(m=><option key={m}>{m}</option>)}</select></label>
      </div>
      <fieldset><legend className="mb-1 text-xs font-medium">Price range (£)</legend><div className="grid grid-cols-2 gap-2"><input aria-label="Minimum price" className={selectClass} type="number" min="0" placeholder="Min" value={facets.min||''} onChange={e=>filter('min',e.target.value)}/><input aria-label="Maximum price" className={selectClass} type="number" min="0" placeholder="Max" value={facets.max||''} onChange={e=>filter('max',e.target.value)}/></div></fieldset>
    </aside>
    <div className="min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dedbd2] pb-3"><p className="text-sm text-[#706b61]" aria-live="polite">{loading?'Opening the coin collection…':error?'Catalogue temporarily unavailable':shown.length?('Showing '+((current-1)*perPage+1)+'–'+Math.min(current*perPage,shown.length)+' of '+shown.length+' coins'):'0 coins shown'}</p><select aria-label="Sort coins" value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}} className="min-h-10 rounded-md border border-[#d9d6cd] bg-white px-3 text-sm"><option value="recent">Collection order</option><option value="price-desc">Price: high to low</option><option value="price-asc">Price: low to high</option></select></div>
      {loading?<p role="status" className="p-10 text-center">Loading selected coins…</p>:error?<section role="alert" className="p-8"><h3 className="font-serif text-2xl">The coin catalogue is temporarily unavailable</h3><button className="secondary-button mt-4" onClick={retry}>Try again</button></section>:shown.length?<><div className="grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">{shown.slice((current-1)*perPage,current*perPage).map(coin=><CoinCard key={coin.id} coin={coin}/>)}</div>{pages>1&&<nav aria-label="Catalogue pages" className="mt-8 flex items-center justify-center gap-4"><button type="button" className="rounded border px-4 py-2 disabled:opacity-40" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button><span className="text-sm">{current} / {pages}</span><button type="button" className="rounded border px-4 py-2 disabled:opacity-40" disabled={current===pages} onClick={()=>setPage(current+1)}>Next</button></nav>}</>:<div className="p-10 text-center"><Coins className="mx-auto mb-4 text-[#766441]" size={42} strokeWidth={1.2}/><h3 className="font-serif text-2xl">{coins.length?'No matching coins':'The collection is being curated'}</h3><p className="mt-2 text-[#706b61]">{coins.length?'Try another filter or search term.':'Selected coins will appear here as they are added.'}</p>{coins.length>0&&<button className="mt-4 underline" onClick={clear}>Clear filters</button>}</div>}
    </div>
   </div>
   <p className="mt-6 text-xs text-[#706b61]">All purchases take place on eBay, where availability and prices are confirmed. Display-only coins have no purchase link.</p>
  </section>
  <section className="mt-10 border-t border-border pt-6"><h2 className="font-serif text-3xl">Collector resources</h2><div className="mt-5 flex flex-wrap gap-3"><Link className="secondary-button" to="/tools"><BookOpen size={17}/> Free collecting tools</Link><Link className="secondary-button" to="/app/identify">Identify a coin</Link><Link className="secondary-button" to="/register">Start a free collection</Link></div></section></>;
}
export default function PublicCoinShop(){
 const {id}=useParams<{id:string}>();
 const valid=!id||PUBLIC_COIN_ID.test(id);
 const data=useQuery({queryKey:['numispath-public-catalogue',id||'all'],queryFn:({signal})=>catalogue(id,signal),enabled:valid,staleTime:0,retry:false});
 return <><PublicHeader/><main id="main-content" className="mx-auto min-h-[55vh] max-w-[1344px] px-4 py-8 sm:px-8 lg:py-12">
  {!id?<Browse coins={data.data||[]} loading={data.isPending} error={data.isError} retry={()=>void data.refetch()}/>:!valid?<section role="alert"><h1 className="font-serif text-3xl">Coin not found</h1><Link className="secondary-button mt-4" to="/shop">Back to shop</Link></section>:data.isPending?<p role="status" className="p-8 text-center">Opening the coin collection…</p>:data.isError?<section role="alert" className="rounded-xl border border-border p-8"><h1 className="font-serif text-3xl">Coin catalogue temporarily unavailable</h1><p className="mt-3 text-muted-foreground">Please try again. No purchase or account information is required.</p><button className="secondary-button mt-4" onClick={()=>void data.refetch()}>Try again</button></section>:id?(data.data[0]?<CoinDetail key={id} coin={data.data[0]}/>:<section><h1 className="font-serif text-3xl">This coin is no longer in the showcase</h1><Link to="/shop" className="secondary-button mt-5">Browse other coins</Link></section>):null}
 </main><Footer/></>;
}

