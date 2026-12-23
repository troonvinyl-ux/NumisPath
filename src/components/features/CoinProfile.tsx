import type { ReactNode } from 'react';
import { buildCoinProfile,type Corrections } from '@/lib/coinProfile';
import type { ResultRecord } from '@/lib/coinResultPresentation';
import CoinAttribution from '@/components/features/CoinAttribution';
import CoinMarketEstimate from '@/components/features/CoinMarketEstimate';
import CoinProfileDetails from '@/components/features/CoinProfileDetails';
import '@/components/features/coin-result.css';
interface CoinProfileProps {candidate:ResultRecord;raw?:ResultRecord;valuation?:ResultRecord;weight?:string;diameter?:string;corrections?:Corrections;photos:ReactNode;marketAction?:ReactNode;marketMessage?:ReactNode;refinement?:ReactNode;children?:ReactNode}
export default function CoinProfile({candidate,raw,valuation,weight,diameter,corrections,photos,marketAction,marketMessage,refinement,children}:CoinProfileProps){
 const profile=buildCoinProfile(candidate,raw,valuation,weight,diameter,corrections);
 return <div className="np-profile">
  <div className="np-profile-overview">
   <div className="np-profile-photos">{photos}</div>
   <div className="np-profile-summary"><CoinAttribution profile={profile}/><CoinMarketEstimate profile={profile} action={marketAction} message={marketMessage}/></div>
  </div>
  <div className="np-profile-support">{refinement}<CoinProfileDetails profile={profile}/>{children}</div>
 </div>;
}
