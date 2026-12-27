import {useState,useRef,useEffect} from 'react';
import {useNavigate,useParams,Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {useAccount} from '@/contexts/AccountContext';
import {getBackend} from '@/lib/backend';
import {verifyScope,NUMISPATH_COIN_SPECIALISTS} from '@/lib/sharedCoins';
import {createCoinListingDraft,coinItemDraftReadiness} from '@swish/lib/coinListingPersistence';
export default function SharedSellCoin(){
 const a=useAccount(),scope=a.scope!,{id}=useParams(),nav=useNavigate(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false),current=useRef(true);
 useEffect(()=>{current.current=true;return()=>{current.current=false;}},[id,scope.userId,scope.tenantId]);
 const read=useQuery({queryKey:['seller-item-draft',scope.userId,scope.tenantId,id],retry:false,queryFn:async()=>{
  await verifyScope(scope);const sb=getBackend();
  const [item,listings]=await Promise.all([sb.from('items').select('*').eq('id',id!).eq('tenant_id',scope.tenantId).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).single(),sb.from('listings').select('id,status,external_listing_id,publish_claim_id').eq('item_id',id!).eq('tenant_id',scope.tenantId).eq('marketplace_id','ebay').order('created_at',{ascending:false})]);
  if(item.error||listings.error||!item.data)throw new Error(item.error?.message||listings.error?.message||'Coin not found');await verifyScope(scope);
  return {item:item.data,listings:listings.data??[]};
 }});
 const generate=async()=>{if(lock.current||!read.data||!id)return;lock.current=true;setBusy(true);setError('');try{
  const draft=await createCoinListingDraft({client:getBackend(),userId:scope.userId,tenantId:scope.tenantId,nicheId:'coins',sessionId:'numispath:'+id,isCurrent:()=>current.current},id);
  if(current.current)nav('/listings/'+draft.listingId+'/edit',{replace:true});
 }catch(e){if(current.current){setError(e instanceof Error?e.message:String(e));await read.refetch();}}finally{lock.current=false;if(current.current)setBusy(false);}};
 if(read.isPending)return <p role="status">Opening your saved coin…</p>;
 if(read.error)return <section role="alert" className="swish-card p-5"><p>{read.error.message}</p><button className="btn-secondary" onClick={()=>void read.refetch()}>Retry</button></section>;
 if(!read.data)return null;
 const {item,listings}=read.data,existing=listings.find(l=>l.external_listing_id||l.publish_claim_id||['active','live'].includes(l.status))??listings[0],ready=coinItemDraftReadiness(item);
 return <section className="swish-card p-5 space-y-4"><h1 className="page-title">Sell your coin</h1><h2 className="text-xl font-semibold">{item.canonical_title}</h2>
 {existing?<><p>This coin already has a shared eBay listing. Reopen it rather than generate another.</p><Link className="btn-primary" to={'/listings/'+existing.id+'/edit'}>Open existing listing</Link></>:<><p>Use the same SWISH coin listing generator. Review your details, photos and price once for both channels.</p>{'message' in ready?<p role="alert">{ready.message} The precision photo is optional; measurements may be entered manually.</p>:<button className="btn-primary min-h-12" disabled={busy} onClick={()=>void generate()}>{busy?'Generating shared draft…':'Generate listing'}</button>}</>}
 <Link className="btn-secondary" to={'/inventory/'+id}>Review shared inventory details</Link> <a className="btn-secondary" href={'/app/collection/'+encodeURIComponent(id??'')}>Back to coin</a>{error&&<p role="alert">{error}</p>}</section>;
}
