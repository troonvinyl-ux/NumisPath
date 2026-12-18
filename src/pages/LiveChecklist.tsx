import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const sections = [
  [
    "entry",
    "Public entry pages",
    [
      "Approve home page design, branding, wording and mobile layout.",
      "Confirm the exact destination encoded in the printed QR label.",
      "Approve the QR landing page design, copy and free registration call to action.",
      "Test the printed QR code on a phone not already signed in.",
      "Test all navigation, registration, login and back buttons on mobile and desktop."
    ]
  ],
  [
    "register",
    "Free registration and accounts",
    [
      "Register a brand-new free collector without an eBay account, using existing SWISH authentication.",
      "Verify email confirmation where required, sign out, sign in again and reset password.",
      "Verify logged-in navigation and account status persist across refresh.",
      "Save a coin, log out and back in; verify the coin, images and details remain.",
      "Test two collectors and verify neither can access or delete the other's coins."
    ]
  ],
  [
    "scanner",
    "Shared full-screen scanner",
    [
      "Identify opens the genuine shared SWISHFlip niche Studio directly.",
      "Capture full-quality obverse and reverse photos in the correct order.",
      "Verify autofocus, zoom and torch where supported.",
      "Retake either side; no black frames, screenshot-quality capture or broken orientation.",
      "Test permissions and recovery after phone sleep on iPhone and Android."
    ]
  ],
  [
    "gallery",
    "Batch gallery upload",
    [
      "Select multiple images for multiple coins in a single gallery action.",
      "Pair obverse and reverse; allow quick correction, reordering and removal.",
      "Process and identify coins in a visible queue using the same pipeline as camera capture.",
      "Individual failures can be retried without restarting the batch.",
      "Test mixed resolutions, orientations and odd numbers of photos."
    ]
  ],
  [
    "hoover",
    "Pixel Hoover / NumisEdge",
    [
      "Use the existing shared processing pipeline and preserve successful rim-refinement work.",
      "Reliably find the coin in clear photos and construct a closed fence at the actual metal rim.",
      "Remove exterior pixels only; protect all interior coin details.",
      "Remove shadows, tan halos, paper texture, stray scratches and hairs without clipping metal.",
      "Pass suitable round milled coin photos.",
      "Pass suitable square milled coin photos.",
      "Pass suitable polygonal coins including seven-sided 50p.",
      "Pass suitable scalloped and other regular shapes.",
      "Test irregular hammered and ancient coins.",
      "Automatically crop closely, centre and export true transparent PNG on a black display canvas.",
      "Generate compact processed PNG thumbnails; preserve detail in larger processed images.",
      "Handle poor, damaged or clipped photographs and uncertain fences with a clear retry or retake; never silently save a black image.",
      "Repeat both-side tests across resolutions, backgrounds and previous 50p/shadow failures."
    ]
  ],
  [
    "identify",
    "Coin identification and results",
    [
      "Use the identical shared SWISH Coins identification engine; investigate any discrepancies.",
      "Correctly identify clear modern/milled test coins by country, year, denomination and monarch where applicable.",
      "Provide defensible geographic area/empire and historical period for difficult coins; include metal/type when supported.",
      "For impossible attribution, show an honest unidentified result, invite more evidence and allow saving for later review.",
      "Never invent dates, rulers or catalogue references.",
      "Show both processed images, uncertainty and catalogue match where supported; allow correction and saving.",
      "Show valuation only where evidence supports it."
    ]
  ],
  [
    "speed",
    "Collection performance — launch blocker",
    [
      "Audit actual request sources, payloads, image sizes, counts and load timings; check for eBay calls.",
      "Read collection from existing SWISH OnSpace database; separate optional eBay sync from browsing.",
      "Home and Identify open independently of inventory; Home uses true totals, count and one or two recent coins.",
      "Fetch metadata and compact processed PNG thumbnails in pages; lazy-load off-screen images and request larger images only on demand.",
      "Cache inventory and thumbnails per authenticated user; show cache immediately and refresh changes in background.",
      "Back navigation, switching tabs, sleep/wake and reopening preserve list data and position without full reload.",
      "Adding, editing or deleting updates cached records and totals without refetching the whole collection.",
      "Prevent cross-account cache leaks; handle expiry, offline and stale states gracefully.",
      "Test real mobile connection with 250 and 1,000+ coins; target first usable page within 2s, cached return within 0.5s and scanner opening within 1s."
    ]
  ],
  [
    "inventory",
    "Inventory management",
    [
      "Provide an obvious Delete action on the collection or coin detail.",
      "Confirm before deletion and restrict it to the authenticated owner.",
      "Update item count and total value immediately after deleting.",
      "Deleted records stay deleted after refresh, logout/login and subsequent sync.",
      "Deleting a collection record must not silently end an eBay listing.",
      "Verify add, view, edit and delete persist in the existing database."
    ]
  ],
  [
    "pricing",
    "Subscriber pricing decisions",
    [
      "Agree free plan and collection limit (previous proposal 0–249 coins, scan, identify, process and catalogue).",
      "Agree paid collection tiers (previous proposal £6.99/month for 250–499).",
      "Agree premium features, pricing, costs, quotas and limits (previous proposal £6.99/month add-on).",
      "Agree a prompt paid-tier implementation timetable and upgrade journey; paid tier need not block initial free launch if agreed."
    ]
  ],
  [
    "release",
    "Final production acceptance",
    [
      "Complete printed QR → free registration → scan both sides → remove background → identify → save → logout/login → collection → delete.",
      "Repeat end-to-end with bulk upload and an unidentified coin; no lost images, duplicates or fatal errors.",
      "Verify production HTTPS, live links, privacy/terms and support contact.",
      "Confirm no existing SWISH niche regresses and no duplicate backend is created.",
      "Demonstrate ordinary-coin workflow around 20 seconds on a reasonable connection; record actual timings.",
      "All sections signed off on production; no unresolved launch blockers. Approve printing labels and welcoming collectors."
    ]
  ]
] as const;
type Progress = Record<string, boolean>;
const storageKey = 'numispath.go-live.v1';
const verifiedDefaults:Progress = {'entry-1':true};
const evidence:Record<string,string> = {entry:'Verified: the approved thermal-label PDF QR encodes https://numispath.com; home, registration and login routes open on production. Owner design approval and physical label scan remain.',register:'Registration and login forms load on production. A new verified account and two-account isolation test are still required.',scanner:'Shared camera adapter confirmed in source; device acceptance and photo-quality checks remain.',gallery:'Batch gallery implemented in source: pairing, reordering, processing queue, retry and save. Await latest publication and real-device test.',hoover:'Frozen evidence-gated scanner cutout benchmark: all eight real photo outlines restored without major clipping, 512px output, 97.31% synthetic irregular-shape overlap. Source integration pending publication and real-device acceptance; bottom-edge shadows remain. Existing PNG storage and original retention preserved.',identify:'Shared swish-identify transport is in source. Real modern and difficult coin acceptance remains.',speed:'Collector pagination, narrow dashboard totals, cache settings and limited initial rendering implemented in source. Authenticated network and mobile timings still required.',inventory:'Private collector delete is implemented in source with confirmation and scoped readback; existing selling accounts retain SWISH controls. Database permission and persistence tests remain.',pricing:'Pricing and free-plan limit still need owner approval; current public registration says up to 250 coins.',release:'Production checklist and public entry routes verified. Latest code publication, account/scanner/collection tests and legal review remain.'};
function initialProgress(): Progress {
 try {
  const raw: unknown = JSON.parse(localStorage.getItem(storageKey) || '{}');
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return {...verifiedDefaults,...Object.fromEntries(Object.entries(raw).filter(([,value]) => typeof value === 'boolean'))};
 } catch { /* Browser storage may be unavailable. */ }
 return {...verifiedDefaults};
}
const taskKey = (section: string, index: number) => section + '-' + index;
const signKey = (section: string) => section + '-approved';

export default function LiveChecklist() {
 const [checked, setChecked] = useState<Progress>(initialProgress);
 const [saved, setSaved] = useState(true);
 const [remainingOnly, setRemainingOnly] = useState(false);
 useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(checked)); setSaved(true); } catch { setSaved(false); } }, [checked]);
 const count = (id: string, items: readonly string[]) => items.filter((_, i) => checked[taskKey(id,i)]).length;
 const total = sections.reduce((n,[, ,items]) => n + items.length, 0);
 const done = sections.reduce((n,[id,,items]) => n + count(id,items), 0);
 const approved = sections.filter(([id,,items]) => checked[signKey(id)] && count(id,items) === items.length).length;
 const percent = Math.round(done / total * 100);
 const toggle = (id: string, index: number, value: boolean) => setChecked(old => ({...old,[taskKey(id,index)]:value,...(!value ? {[signKey(id)]:false} : {})}));
 function download() {
  const text = ['NumisPath production readiness', done + '/' + total + ' tasks; ' + approved + '/' + sections.length + ' sections approved', ...sections.map(([id,title,items]) => '\n' + title + '\n' + items.map((item,i) => (checked[taskKey(id,i)]?'[x] ':'[ ] ')+item).join('\n') + '\n' + (checked[signKey(id)] && count(id,items) === items.length ? '[x]':'[ ]') + ' Signed off')].join('\n');
  const url = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url; a.download = 'NumisPath-launch-progress.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
 }
 return <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
  <div className="mb-8 flex items-center justify-between gap-4"><Link to="/" className="text-lg font-semibold text-primary">NumisPath</Link><Link to="/" className="text-sm text-muted-foreground hover:text-foreground">Back to website</Link></div>
  <p className="eyebrow">Release checklist</p>
  <h1 className="page-title mt-2">Production readiness</h1>
  <p className="mt-3 text-muted-foreground">Complete and sign off every section after testing on the production website.</p>
  <section className="panel mt-6 p-5 sm:p-6" aria-label="Launch progress">
   <div className="flex flex-wrap items-end justify-between gap-3">
    <div><p className="text-sm text-muted-foreground">Overall progress</p><p className="text-4xl font-bold tabular-nums text-primary">{percent}%</p></div>
    <div className="text-right"><p className="font-semibold">{approved === sections.length ? 'Ready for launch' : 'Awaiting sign-off'}</p><p className="text-sm text-muted-foreground">{approved} of {sections.length} sections approved</p></div>
   </div>
   <progress value={done} max={total} className="mt-4 h-3 w-full" aria-label="Completed tasks"/>
   <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"><span>{done} of {total} tasks completed</span><span role="status">{saved ? 'Saved on this device' : 'Storage unavailable — download your progress'}</span></div>
  </section>
  <div className="my-6 flex flex-wrap items-center justify-between gap-3">
   <label className="flex cursor-pointer items-center gap-2 text-sm"><input className="h-5 w-5 accent-primary" type="checkbox" checked={remainingOnly} onChange={e=>setRemainingOnly(e.target.checked)}/> Unfinished only</label>
   <button className="secondary-button" type="button" onClick={download}>Download progress</button>
  </div>
  <div className="space-y-4">
   {sections.map(([id,title,items],index) => {
    const complete = count(id,items); const signed = complete === items.length && !!checked[signKey(id)];
    if (remainingOnly && signed) return null;
    return <section className="panel p-4 sm:p-6" key={id} aria-labelledby={id+'-title'}>
     <div className="mb-4 flex items-start justify-between gap-3"><h2 id={id+'-title'} className="text-lg font-semibold sm:text-xl">{index+1}. {title}</h2><span className="shrink-0 rounded-md border border-border px-2 py-1 text-xs tabular-nums text-muted-foreground">{signed ? 'Approved' : complete+'/'+items.length}</span></div>
     <p className="mb-3 rounded-md bg-background p-3 text-sm text-muted-foreground">{evidence[id]}</p><ul className="divide-y divide-border">{items.map((item,i) => (!remainingOnly || !checked[taskKey(id,i)]) && <li key={taskKey(id,i)}><label className="flex cursor-pointer items-start gap-3 py-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary" checked={!!checked[taskKey(id,i)]} onChange={e=>toggle(id,i,e.target.checked)}/><span className={checked[taskKey(id,i)] ? 'text-muted-foreground line-through' : ''}>{item}</span></label></li>)}</ul>
     <div className="mt-4 border-t border-border pt-4"><label className="flex items-start gap-3 font-semibold"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary" disabled={complete!==items.length} checked={signed} onChange={e=>setChecked(old=>({...old,[signKey(id)]:e.target.checked}))}/><span>Section approved and signed off</span></label>{complete!==items.length && <p className="ml-8 mt-1 text-xs text-muted-foreground">Complete every task to sign off.</p>}</div>
    </section>;
   })}
   {remainingOnly && approved===sections.length && <p className="panel p-6 text-center font-semibold">All sections approved.</p>}
  </div>
  <p className="mt-8 text-sm text-muted-foreground">Progress is stored locally in this browser, not synced across devices. Download a copy for your records. Proposed performance targets are acceptance goals, not measured production results.</p>
 </main>;
}
