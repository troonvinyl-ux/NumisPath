import type { Raster } from '../core/types';
export interface SyntheticFixture { id:string; label:string; stage:'A'|'B' }
export const SYNTHETIC_FIXTURES:SyntheticFixture[]=[
 {id:'circle',label:'A · Black circle / red',stage:'A'},{id:'square',label:'A · Black square / red',stage:'A'},{id:'hexagon',label:'A · Black hexagon / red',stage:'A'},{id:'octagon',label:'A · Black octagon / red',stage:'A'},{id:'hammered',label:'A · Irregular hammered silhouette',stage:'A'},
 {id:'contrasting',label:'B · Copper-like colour / pale surface',stage:'B'},{id:'similar',label:'B · Similar foreground / background',stage:'B'},{id:'graduated',label:'B · Graduated background brightness',stage:'B'},{id:'multicolour',label:'B · Multicoloured foreground',stage:'B'},{id:'rim',label:'B · Artificial rim highlight',stage:'B'},{id:'contact',label:'B · Artificial contact shadow',stage:'B'},{id:'cast',label:'B · Artificial offset cast shadow',stage:'B'},{id:'offcentre',label:'B · Off-centre object',stage:'B'},{id:'textured',label:'B · Engraved texture / plain background',stage:'B'}
];
/** Ground truth uses geometry only; no detector, scoring or renderer participates. */
export function syntheticFixture(id:string,side=320):{image:Raster;truth:Uint8Array} {
 if(!SYNTHETIC_FIXTURES.some(f=>f.id===id))throw new Error('Unknown synthetic fixture.');
 const data=new Uint8ClampedArray(side*side*4),truth=new Uint8Array(side*side),cx=side*(id==='offcentre'?.56:.5)-.5,cy=side*(id==='offcentre'?.46:.5)-.5,radius=side*.3125;
 const polygon=(x:number,y:number,sides:number)=>{const angle=Math.atan2(y,x),sector=2*Math.PI/sides,a=((angle+Math.PI/sides)%(sector)+sector)%sector-Math.PI/sides;return Math.hypot(x,y)<=radius*Math.cos(Math.PI/sides)/Math.cos(a);};
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),shape=id==='square'?Math.abs(dx)<=radius*.9&&Math.abs(dy)<=radius*.9:id==='hexagon'?polygon(dx,dy,6):id==='octagon'?polygon(dx,dy,8):id==='hammered'?r<=radius*(.87+.08*Math.sin(angle*3)+.04*Math.cos(angle*7)):r<=radius;
  const i=y*side+x;truth[i]=shape?1:0;let rgb=[255,0,0];
  if(['contrasting','rim','contact','cast','textured'].includes(id))rgb=[220,218,210];
  if(id==='similar')rgb=[140,140,140];if(id==='graduated'){const v=90+120*x/(side-1);rgb=[v,v,v];}
  if(id==='contact'&&!shape&&r<radius+side*.018)rgb=[70,68,65];
  if(id==='cast'&&!shape&&Math.hypot(dx-side*.05,dy-side*.045)<radius+side*.02)rgb=[100,98,90];
  if(shape){rgb=['circle','square','hexagon','octagon','hammered','offcentre'].includes(id)?[0,0,0]:[128,128,128];
   if(id==='contrasting')rgb=[120,61,31];if(id==='multicolour')rgb=[90+70*Math.sin(dx*.09),100+55*Math.cos(dy*.11),155];
   if(id==='rim'&&r>radius-side*.012)rgb=[250,245,230];
   if(id==='textured'){const v=130+50*Math.sin(dx*.28)*Math.cos(dy*.23)+25*Math.sin(r*.4);rgb=[v,v,v];}
  }data.set([...rgb,255],i*4);
 }return {image:{width:side,height:side,data},truth};
}
