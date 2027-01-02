import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { LAUNCH_CHECKLIST_SECTIONS as sections, LAUNCH_CHECKLIST_EVIDENCE as evidence } from '@/constants/launchChecklist';
import { LAUNCH_CODE_TASKS } from '@/constants/launchCodeWork';
import LaunchCodeProgress from '@/components/features/LaunchCodeProgress';
// commit force
type Progress = Record<string, boolean>;
// Do not reuse v1, which contained automatic approvals and unsupported evidence.
const storageKey = 'numispath.go-live.v2';
const verifiedDefaults:Progress = {};
const taskKey = (section: string, index: number) => section + '-' + index;
const signKey = (section: string) => section + '-approved';
const taskCount = (progress: Progress, id: string, items: readonly string[]) => items.filter((_, i) => progress[taskKey(id,i)]).length;
function initialProgress(): Progress {
 try {
  const raw: unknown = JSON.parse(localStorage.getItem(storageKey) || '{}');
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
   const values = raw as Record<string, unknown>, progress: Progress = {...verifiedDefaults};
   for (const [id,,items] of sections) {
    items.forEach((_, i) => { if (values[taskKey(id,i)] === true) progress[taskKey(id,i)] = true; });
    progress[signKey(id)] = values[signKey(id)] === true && taskCount(progress,id,items) === items.length;
   }
   return progress;
  }
 } catch { /* Storage access and parsing can fail in restricted browsers. */ }
 return {...verifiedDefaults};
}
export default function LiveChecklist() {
 const [checked, setChecked] = useState<Progress>(initialProgress);
 const [saved, setSaved] = useState(true), [remainingOnly, setRemainingOnly] = useState(false);
 useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(checked)); setSaved(true); } catch { setSaved(false); } }, [checked]);
 const count = (id: string, items: readonly string[]) => taskCount(checked,id,items);
 const total = sections.reduce((n,[,,items]) => n + items.length, 0);
 const done = sections.reduce((n,[id,,items]) => n + count(id,items), 0);
 const approved = sections.filter(([id,,items]) => checked[signKey(id)] && count(id,items) === items.length).length;
 const percent = Math.round(done / total * 100);
 const toggle = (id: string, index: number, value: boolean) => setChecked(old => ({...old,[taskKey(id,index)]:value,...(!value ? {[signKey(id)]:false} : {})}));
 function download() {
  const text = ['NumisPath manual production readiness checklist', 'Recorded: ' + new Date().toISOString(), 'Local operator entries only — not independent verification of deployment, accounts, storage or legal approval.', done + '/' + total + ' production tasks; ' + approved + '/' + sections.length + ' sections approved', '\nSOURCE IMPLEMENTATION — NOT PRODUCTION SIGN-OFF', ...LAUNCH_CODE_TASKS.map(task=>'[x] Code implemented: '+task.section+' task '+(task.task+1)+' — '+task.work+' Production test pending.'), '\nMANUAL PRODUCTION ACCEPTANCE', ...sections.map(([id,title,items]) => '\n' + title + '\nContext: ' + evidence[id] + '\n' + items.map((item,i) => (checked[taskKey(id,i)]?'[x] ':'[ ] ')+item).join('\n') + '\n' + (checked[signKey(id)] && count(id,items) === items.length ? '[x]':'[ ]') + ' Signed off')].join('\n');
  const url = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url; a.download = 'NumisPath-launch-progress.txt'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),1000);
  toast.success('Checklist download requested.');
 }
 return <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
  <div className="mb-8 flex items-center justify-between gap-4"><Link to="/" className="inline-flex min-h-11 items-center text-lg font-semibold text-primary">NumisPath</Link><Link to="/status" className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground">Release status</Link></div>
  <p className="eyebrow">Release checklist</p><h1 className="page-title mt-2">Production readiness</h1>
  <p className="mt-3 leading-7 text-muted-foreground">Complete and sign off every section after testing the production website. No tasks are pre-approved. Previous automatic approvals have not been carried forward.</p>
  <section className="panel mt-6 p-5 sm:p-6" aria-label="Launch progress">
   <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-muted-foreground">Overall progress</p><p className="text-4xl font-bold tabular-nums text-primary">{percent}%</p></div><div className="text-right"><p className="font-semibold">{approved === sections.length ? 'Manual checklist complete' : 'Awaiting sign-off'}</p><p className="text-muted-foreground">{approved} of {sections.length} sections approved</p></div></div>
   <progress value={done} max={total} className="mt-4 h-3 w-full" aria-label="Completed tasks"/>
   <div className="mt-2 flex flex-wrap justify-between gap-2 text-muted-foreground"><span>{done} of {total} tasks completed</span><span role="status">{saved ? 'Saved on this device' : 'Storage unavailable — download your progress'}</span></div>
  </section>
  <LaunchCodeProgress/>
  <div className="my-6 flex flex-wrap items-center justify-between gap-3"><label className="flex min-h-11 cursor-pointer items-center gap-3"><input className="h-5 w-5 accent-primary" type="checkbox" checked={remainingOnly} onChange={e=>setRemainingOnly(e.target.checked)}/> Unfinished only</label><button className="primary-button" type="button" onClick={download}>Download progress</button></div>
  <div className="grid items-start gap-4 lg:grid-cols-2">
   {sections.map(([id,title,items],index) => {
    const complete = count(id,items), signed = complete === items.length && !!checked[signKey(id)];
    if (remainingOnly && signed) return null;
    return <section className="panel p-4 sm:p-6" key={id} aria-labelledby={id+'-title'}>
     <div className="mb-4 flex items-start justify-between gap-3"><h2 id={id+'-title'} className="text-lg font-semibold sm:text-xl">{index+1}. {title}</h2><span className="shrink-0 rounded-md border border-border px-2 py-1 text-sm tabular-nums text-muted-foreground">{signed ? 'Approved' : complete+'/'+items.length}</span></div>
     <p className="mb-3 rounded-md bg-background p-3 leading-7 text-muted-foreground">{evidence[id]}</p>
     <ul className="divide-y divide-border">{items.map((item,i) => (!remainingOnly || !checked[taskKey(id,i)]) && <li key={taskKey(id,i)}><label className="flex min-h-11 cursor-pointer items-start gap-3 py-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary" checked={!!checked[taskKey(id,i)]} onChange={e=>toggle(id,i,e.target.checked)}/><span className={checked[taskKey(id,i)] ? 'leading-7 text-muted-foreground line-through' : 'leading-7'}>{item}</span></label></li>)}</ul>
     <div className="mt-4 border-t border-border pt-4"><label className="flex min-h-11 items-start gap-3 font-semibold"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary disabled:cursor-not-allowed disabled:opacity-50" disabled={complete!==items.length} checked={signed} onChange={e=>setChecked(old=>({...old,[signKey(id)]:e.target.checked}))}/><span>Section approved and signed off</span></label>{complete!==items.length && <p className="ml-8 mt-1 text-muted-foreground">Complete every task to sign off.</p>}</div>
    </section>;
   })}
   {remainingOnly && approved===sections.length && <p className="panel p-6 text-center font-semibold lg:col-span-2">All sections manually approved. Retain your test evidence before publishing.</p>}
  </div>
  <p className="mt-8 leading-7 text-muted-foreground">Progress is stored only in this browser and is not tied to a release revision. Recheck after each release and download a copy with your test evidence. Performance targets are acceptance goals, not measured results. Checklist entries do not enable backend features or approve legal documents.</p>
 </main>;
}
