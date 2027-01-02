import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { LAUNCH } from '@/constants/launch';
interface BrandProps { compact?: boolean }
export default function Brand({compact=false}:BrandProps) {
return <Link to="/" className="flex items-center gap-3" aria-label="NumisPath home"><span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/60 text-primary"><Compass size={25} strokeWidth={1.4}/></span><span><span className="font-serif text-2xl font-semibold tracking-[0.12em]">NUMISPATH</span>{!compact&&<span className="mt-0.5 block text-[9px] uppercase tracking-[0.22em] text-muted-foreground">{LAUNCH.tagline}</span>}</span></Link>;
}
