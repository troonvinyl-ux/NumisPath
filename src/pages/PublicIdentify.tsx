import Identify from '@/pages/Identify';
import Footer from '@/components/layout/Footer';
import PublicHeader from '@/components/layout/PublicHeader';

export default function PublicIdentify(){
 return <><PublicHeader/><main id="main-content" className="mx-auto max-w-[1180px] px-4 py-5 lg:px-8"><h1 className="mb-3 text-2xl font-semibold">Identify a coin</h1><Identify/></main><Footer/></>;
}
