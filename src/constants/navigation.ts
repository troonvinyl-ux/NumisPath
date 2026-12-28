import { LAUNCH } from '@/constants/launch';
import { LayoutDashboard,ScanLine,Library,FileSpreadsheet,Calculator,Settings,Radar,ShoppingBag,Ruler,Store,Package,Tag,ChartNoAxesCombined } from 'lucide-react';
/** Launch navigation exposes real core routes only; optional workspaces stay explicitly unavailable. */
export const NAVIGATION=[
 {label:'Home',path:'/app',icon:LayoutDashboard},
 {label:'Identify',path:'/app/identify',icon:ScanLine},
 {label:'Collection',path:'/app/collection',icon:Library},
 ...(LAUNCH.opportunitiesEnabled?[{label:'Opportunities',path:'/opportunities',icon:Radar}]:[]),
 ...(LAUNCH.commerceEnabled?[{label:'Coin Shop',path:'/shop',icon:ShoppingBag}]:[]),
 ...(LAUNCH.commerceEnabled?[{label:'Sell your collection',path:'/sell-your-collection',icon:Store}]:[]),
 {label:'Precision label',path:'/precision-label',icon:Ruler},
 ...(LAUNCH.commerceEnabled?[{label:'Seller hub',path:'/app/sell',icon:Tag}]:[]),
 ...(LAUNCH.commerceEnabled?[{label:'Orders',path:'/app/orders',icon:Package}]:[]),
 ...(LAUNCH.commerceEnabled?[{label:'Performance',path:'/app/reports',icon:ChartNoAxesCombined}]:[]),
 {label:'Transfer',path:'/transfer',icon:FileSpreadsheet},
 {label:'Tools',path:'/app/tools',icon:Calculator},
 {label:'Account',path:'/app/settings',icon:Settings},
];
