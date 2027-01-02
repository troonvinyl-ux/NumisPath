import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, BookOpen, Coins, Search, ImageOff } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import Footer from '@/components/layout/Footer';
import { getBackend } from '@/lib/backend';
import { coinPrice, descriptionText, ebayCoinUrl, priceLabel, PUBLIC_COIN_ID, readPublicCoin, searchCoins, showcaseLabel, type PublicCoin, type ShowcaseMode } from '@/lib/publicCoinShowcase';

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
 return <div className={'flex items-center justify-center overflow-hidden bg-[#ece9e0] text-[#706b61] '+className}>{url&&!failed?<img src={url} alt={alt} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" onError={()=>setFailed(true)}/>:<div className="flex flex-col items-center gap-2 p-4 text-center text-sm"><ImageOff size={28} strokeWidth={1.2}/>Photo unavailable</div>}</div>;
}
function Purchase({coin}:{coin:PublicCoin}){
 const url=ebayCoinUrl(coin);
 return url?<a className="primary-button w-full" href={url} target="_blank" rel="noopener noreferrer">View / buy on eBay <ArrowUpRight size={18}/></a>:<div className="rounded-lg border border-border p-3 text-center text-sm text-muted-foreground">Display only · no purchase link</div>;
}
function CoinCard({coin}:{coin:PublicCoin}){
 return <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-secondary shadow-sm">
  <Link to={'/shop/'+coin.id} className="block focus-visible:outline focus-visible:outline-primary"><CoinPhoto url={coin.photos[0]} alt={coin.title} className="aspect-square w-full"/><div className="p-4 pb-2"><p className="text-xs font-semibold uppercase tracking-wider text-primary">{showcaseLabel(coin.mode)}</p><h2 className="mt-2 font-serif text-xl leading-snug">{coin.title}</h2><p className="mt-2 text-xs text-muted-foreground">{[coin.period,coin.country,coin.material].filter(Boolean).join(' · ')}</p></div></Link>
  <div className="mt-auto space-y-3 p-4 pt-2">{coin.price!==null&&<div><p className="text-xs text-muted-foreground">{priceLabel(coin)}</p><p className="font-serif text-2xl">{coinPrice(coin.price)}</p></div>}<Purchase coin={coin}/></div>
 </article>;
}
function CoinDetail({coin}:{coin:PublicCoin}){
 const [photo,setPhoto]=useState(0);
 const fields=[['Period',coin.period],['Country / region',coin.country],['Ruler',coin.ruler],['Date',coin.date],['Denomination',coin.denomination],['Metal',coin.material],['Mint',coin.mint],['Weight',coin.weightGrams?coin.weightGrams+' g':null],['Diameter',coin.diameterMm?coin.diameterMm+' mm':null],['Reference',coin.catalogueNumber]].filter(([,v])=>v);
 return <><Link className="mb-5 inline-flex items-center gap-2 text-sm text-primary" to="/shop"><ArrowLeft size={17}/> Back to all coins</Link>
  <div className="grid gap-8 lg:grid-cols-2"><div><CoinPhoto url={coin.photos[photo]} alt={coin.title+' — photograph '+(photo+1)} className="aspect-square rounded-xl border border-border"/>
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
 const metals=[...new Set(coins.map(c=>c.material).filter((v):v is string=>!!v))].sort();
 const shown=searchCoins(coins,mode,query,metal,sort);
 return <><section className="rounded-xl border border-border bg-secondary px-5 py-10 sm:px-10 sm:py-14">
   <p className="text-sm font-medium uppercase tracking-[.18em] text-primary">NumisPath coin shop</p><h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight sm:text-6xl">Coins worth collecting.</h1>
   <p className="mt-4 max-w-xl text-muted-foreground">Explore a personally selected collection of coins, from accessible discoveries to exceptional specimens and pieces retained for study.</p>
   <div className="mt-6 flex flex-wrap gap-3"><a href="#browse-coins" className="primary-button"><Coins size={18}/> Browse the collection</a><Link to="/tools" className="secondary-button"><BookOpen size={18}/> Collector resources</Link></div></section>
  <section id="browse-coins" className="mt-9 scroll-mt-6"><h2 className="font-serif text-3xl">Explore the collection</h2>
   <nav aria-label="Collection ranges" className="my-5 flex flex-wrap gap-2">{ranges.map(r=><button key={r.id} type="button" aria-pressed={mode===r.id} onClick={()=>setMode(r.id)} className={'min-h-11 rounded-full border px-4 text-sm font-medium '+(mode===r.id?'border-primary bg-primary text-primary-foreground':'border-border bg-secondary hover:border-primary')}>{r.label}</button>)}</nav>
   <div className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[2fr_1fr_1fr]"><label className="flex min-h-12 items-center gap-2 rounded-lg border border-border px-3"><Search size={18}/><input aria-label="Search coins" placeholder="Search ruler, date, region…" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none"/></label>
   <select aria-label="Filter by metal" value={metal} onChange={e=>setMetal(e.target.value)} className="min-h-12 rounded-lg border border-border bg-background px-3 text-sm"><option value="">All metals</option>{metals.map(m=><option key={m}>{m}</option>)}</select>
   <select aria-label="Sort coins" value={sort} onChange={e=>setSort(e.target.value)} className="min-h-12 rounded-lg border border-border bg-background px-3 text-sm"><option value="recent">Collection order</option><option value="price-desc">Price: high to low</option><option value="price-asc">Price: low to high</option></select></div>
   <p className="my-4 text-sm text-muted-foreground" aria-live="polite">{loading?'Opening the coin collection…':error?'Catalogue temporarily unavailable':<>{shown.length} {shown.length===1?'coin':'coins'}{coins.length>0?' shown':''}</>}</p>
   {loading?<p role="status" className="rounded-xl border border-border p-10 text-center">Loading selected coins…</p>:error?<section role="alert" className="rounded-xl border border-border p-8"><h3 className="font-serif text-2xl">The coin catalogue is temporarily unavailable</h3><p className="mt-2 text-muted-foreground">Please try again later.</p><button className="secondary-button mt-4" onClick={retry}>Try again</button></section>:shown.length?<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{shown.map(coin=><CoinCard key={coin.id} coin={coin}/>)}</div>:<div className="rounded-xl border border-border p-10 text-center"><Coins className="mx-auto mb-4 text-primary" size={42} strokeWidth={1.2}/><h3 className="font-serif text-2xl">{coins.length?'No matching coins':'The collection is being curated'}</h3><p className="mt-2 text-muted-foreground">{coins.length?'Try another range, metal or search term.':'Selected coins will appear here as they are added.'}</p>{coins.length>0&&<button className="secondary-button mt-4" onClick={()=>{setMode('all');setQuery('');setMetal('')}}>Clear filters</button>}</div>}
   <p className="mt-6 text-sm text-muted-foreground">Coin descriptions and saved prices come from the selected listings. All purchases take place on eBay; availability and pricing are confirmed there. Showcase-only coins have no purchase link.</p></section>
  <section className="mt-10 rounded-xl border border-border bg-secondary p-6 sm:p-8"><h2 className="font-serif text-3xl">Collector resources</h2><p className="mt-2 text-muted-foreground">Identify, research and organise your own coins.</p><div className="mt-5 flex flex-wrap gap-3"><Link className="secondary-button" to="/tools">Free coin collecting tools</Link><Link className="secondary-button" to="/app/identify">Identify a coin</Link><Link className="secondary-button" to="/register">Start a free collection</Link></div></section></>;
}
export default function PublicCoinShop(){
 const {id}=useParams<{id:string}>();
 const valid=!id||PUBLIC_COIN_ID.test(id);
 const data=useQuery({queryKey:['numispath-public-catalogue',id||'all'],queryFn:({signal})=>catalogue(id,signal),enabled:valid,staleTime:0,retry:false});
 return <><PublicHeader/><main id="main-content" className="mx-auto min-h-[55vh] max-w-[1344px] px-4 py-8 sm:px-8 lg:py-12">
  {!id?<Browse coins={data.data||[]} loading={data.isPending} error={data.isError} retry={()=>void data.refetch()}/>:!valid?<section role="alert"><h1 className="font-serif text-3xl">Coin not found</h1><Link className="secondary-button mt-4" to="/shop">Back to shop</Link></section>:data.isPending?<p role="status" className="p-8 text-center">Opening the coin collection…</p>:data.isError?<section role="alert" className="rounded-xl border border-border p-8"><h1 className="font-serif text-3xl">Coin catalogue temporarily unavailable</h1><p className="mt-3 text-muted-foreground">Please try again. No purchase or account information is required.</p><button className="secondary-button mt-4" onClick={()=>void data.refetch()}>Try again</button></section>:id?(data.data[0]?<CoinDetail key={id} coin={data.data[0]}/>:<section><h1 className="font-serif text-3xl">This coin is no longer in the showcase</h1><Link to="/shop" className="secondary-button mt-5">Browse other coins</Link></section>):null}
 </main><Footer/></>;
}

