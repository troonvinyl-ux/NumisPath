import { LayoutDashboard,ScanLine,Library,FileSpreadsheet,Calculator,Settings } from 'lucide-react';
/** Launch navigation exposes real core routes only; optional workspaces stay explicitly unavailable. */
export const NAVIGATION=[
 {label:'Home',path:'/app',icon:LayoutDashboard},
 {label:'Identify',path:'/app/identify',icon:ScanLine},
 {label:'Collection',path:'/app/collection',icon:Library},
 {label:'Transfer',path:'/transfer',icon:FileSpreadsheet},
 {label:'Tools',path:'/app/tools',icon:Calculator},
 {label:'Account',path:'/app/settings',icon:Settings},
];
