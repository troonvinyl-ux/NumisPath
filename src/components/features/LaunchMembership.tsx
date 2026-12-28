import { LAUNCH } from '@/constants/launch';
import { useAccount } from '@/contexts/AccountContext';
export default function LaunchMembership(){
 const {scope}=useAccount(),c=scope?.collector;
 return <section className="panel space-y-3 p-4"><h2 className="text-lg font-semibold">Membership</h2>{c?<><p className="font-medium">Free collection</p><p className="text-xl font-semibold text-primary">{c.used} / {c.limit} coins</p><progress className="w-full" value={Math.min(c.used,c.limit)} max={c.limit} aria-label="Collection capacity"/><p className="text-xs text-muted-foreground">Identification and valuation usage limits apply.</p></>:<p>{scope?'Existing SWISH membership':`Free collection · up to ${LAUNCH.freeCapacity} coins`}</p>}{c&&c.used>=c.limit&&<p role="status" className="text-sm">Collection capacity reached. You can still browse, edit or remove existing records.</p>}</section>;
}
