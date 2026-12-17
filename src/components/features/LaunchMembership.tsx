import { LAUNCH } from '@/constants/launch';
import { useAccount } from '@/contexts/AccountContext';
export default function LaunchMembership(){
 const {scope}=useAccount(),c=scope?.collector;
 return <section className="panel space-y-4 p-6"><p className="eyebrow">Membership</p><h2 className="font-serif text-3xl">{c?'Free collection':'NumisPath collection'}</h2>{c?<><p>{c.used} of {c.limit} physical coins recorded.</p><progress className="w-full" value={Math.min(c.used,c.limit)} max={c.limit} aria-label="Collection capacity"/><p className="text-muted-foreground">Free identification and valuation are subject to service usage limits. Saving your collection is independent of those limits.</p></>:<p>Free collector accounts support up to {LAUNCH.freeCapacity} coins. Existing SWISH membership is retained.</p>}<div className="border-t border-border pt-4"><h3 className="font-serif text-2xl">Premium add-on · Coming soon</h3><p className="mt-2 text-muted-foreground">Optional eBay selling and advanced tools. Proposed price: £{LAUNCH.proposedPremiumGBP.toFixed(2)} / month. Payments are not enabled.</p></div></section>;
}
