import { Check } from 'lucide-react';
import { LAUNCH_CODE_TASKS } from '@/constants/launchCodeWork';
import { LAUNCH_CHECKLIST_SECTIONS } from '@/constants/launchChecklist';
export default function LaunchCodeProgress(){
 return <details className="panel mt-6 p-5 sm:p-6" open>
  <summary className="min-h-11 cursor-pointer text-lg font-semibold text-primary">{LAUNCH_CODE_TASKS.length} code tasks implemented · production acceptance pending</summary>
  <p className="mb-4 leading-7 text-muted-foreground">These checkmarks record implementation in source, not passed tests or production approval. They do not change the manual checklist below. Device tests, speed measurements, pricing and legal decisions remain outstanding.</p>
  <ul className="grid gap-x-6 divide-y divide-border lg:grid-cols-2">{LAUNCH_CODE_TASKS.map(task=>{
   const section=LAUNCH_CHECKLIST_SECTIONS.find(([id])=>id===task.section);
   return <li className="flex items-start gap-3 py-3" key={task.section+'-'+task.task}>
    <Check size={20} className="mt-1 shrink-0 text-primary" aria-hidden="true"/>
    <div><p className="font-medium">{section?.[1]} · task {task.task+1}</p><p className="leading-7 text-muted-foreground">{task.work}</p><p className="text-sm text-primary">Code complete · verify on production</p></div>
   </li>;
  })}</ul>
 </details>;
}
