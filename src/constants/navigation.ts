import { LayoutDashboard,ScanLine,Library,FileSpreadsheet,Calculator,Settings } from 'lucide-react';
/** Launch navigation exposes real core routes only; optional workspaces stay explicitly unavailable. */
export const NAVIGATION=[
 {label:'Overview',path:'/app',icon:LayoutDashboard},
 {label:'Identify a coin',path:'/app/identify',icon:ScanLine},
 {label:'My collection',path:'/app/collection',icon:Library},
 {label:'Collection transfer',path:'/transfer',icon:FileSpreadsheet},
 {label:'Free tools',path:'/tools',icon:Calculator},
 {label:'Account & membership',path:'/app/settings',icon:Settings},
];
