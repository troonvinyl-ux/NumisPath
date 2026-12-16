import { Camera, Library, ScanLine, FileSpreadsheet, BookOpen, Tag } from 'lucide-react';
const benefits = [
 {Icon:ScanLine,title:'Know what you hold',text:'Photograph both faces and review the identification and reference evidence returned by the shared coin service.'},
 {Icon:Library,title:'A virtual coin cabinet',text:'Keep your photographs and recorded details together, with search and compact collection views.'},
 {Icon:Camera,title:'Less time preparing photographs',text:'On-device background processing keeps the originals. Check the rim before using a prepared image; difficult photographs may need a retake.'},
 {Icon:FileSpreadsheet,title:'Bring your Numista records',text:'Preview Excel or CSV exports, retaining specimens, quantities and N# references. Saving transfers is awaiting shared-backend approval.'},
 {Icon:BookOpen,title:'Keep the evidence in view',text:'Separate catalogue specifications, your own measurements and available value estimates. A reference image is not your coin.'},
 {Icon:Tag,title:'Sell when you are ready',text:'Optional eBay selling is coming soon in NumisPath. No eBay account or payment is required to preview a transfer or use public tools.'},
];
export default function HomeBenefits(){return <section className="mx-auto max-w-[1344px] px-6 py-12 lg:px-12"><p className="eyebrow">Your coin collecting companion</p><h2 className="mt-3 font-serif text-4xl">Keep the collecting. Simplify the repetitive work.</h2><div className="mt-8 grid gap-x-12 md:grid-cols-2">{benefits.map(({Icon,title,text})=><article key={title} className="flex gap-4 border-t border-border py-6"><Icon size={24} strokeWidth={1.5} className="mt-1 shrink-0 text-primary"/><div><h3 className="font-serif text-2xl">{title}</h3><p className="mt-2 max-w-xl leading-7 text-muted-foreground">{text}</p></div></article>)}</div></section>;}
