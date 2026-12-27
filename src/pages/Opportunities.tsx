import { NavLink,Outlet } from 'react-router-dom';
import { createContext,useContext } from 'react';
import { useOpportunities } from '@/hooks/useOpportunities';
import OpportunityGate from '@/components/features/opportunities/OpportunityGate';
import '@/components/features/opportunities/opportunities.css';
const Context=createContext<ReturnType<typeof useOpportunities>|null>(null);
export const useOpportunityEngine=()=>{const c=useContext(Context);if(!c)throw new Error('Opportunity workspace missing');return c;};
export default function Opportunities(){
 const engine=useOpportunities();
 return <div className="opportunities"><header className="op-hero"><div><p className="eyebrow">NumisPath stock acquisition</p><h1>Opportunities</h1><p>Find it. Identify it. Value it. Buy smarter.</p></div><span className="op-badge">Administrator testing</span></header>
 {!engine.state?<OpportunityGate loading={engine.account.loading||engine.account.workspaceLoading||engine.query.isFetching} error={engine.query.error?.message||engine.account.workspaceError}/>:<Context.Provider value={engine}><nav className="op-tabs" aria-label="Opportunity workspace"><NavLink end to="/opportunities">Discover</NavLink><NavLink to="/opportunities/watchlist">Watchlist</NavLink><NavLink to="/opportunities/sales">Sales intelligence</NavLink><NavLink to="/opportunities/admin">Engine administration</NavLink></nav>
 {engine.reason&&<p className="op-status" role="status">{engine.reason}</p>}<div className="flex flex-wrap items-center gap-3 mb-4"><span className="op-muted">{engine.dirty?'Unsaved changes':engine.durable?'Shared SWISH workspace':'Session-only workspace'}</span><button className="secondary-button" disabled={!engine.dirty||engine.saving||!engine.durable} onClick={()=>void engine.save()}>{engine.saving?'Saving…':'Save workspace'}</button></div><Outlet/></Context.Provider>}
 </div>;
}
