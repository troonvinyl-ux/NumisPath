import type { HooverRunState } from '@/hooks/usePixelHooverQuad';
interface Props { state:HooverRunState; ready:boolean; speed:number; animated:boolean; showRobots:boolean; showQuadrants:boolean; autoExport:boolean; onStart:()=>void; onPause:()=>void; onResume:()=>void; onSpeed:(speed:number)=>void; onAnimated:(value:boolean)=>void; onRobots:(value:boolean)=>void; onQuadrants:(value:boolean)=>void; onAutoExport:(value:boolean)=>void }
export default function HooverControls(p:Props){
 const running=p.state==='running',paused=p.state==='paused',waiting=p.state==='pausing'||p.state==='encoding',started=running||paused;
 return <section className="ph-card"><h2>Run the four robots</h2><div className="ph-run-actions"><button className="ph-primary" disabled={!p.ready||waiting} onClick={running?p.onPause:paused?p.onResume:p.onStart}>{running?'Pause':paused?'Resume':'Start cleaning'}</button><button disabled={!p.ready||waiting||!started&&p.state==='idle'} onClick={p.onStart}>Restart</button></div>
 <label htmlFor="ph-speed">Robot speed · {p.speed} / 10<input id="ph-speed" type="range" min={1} max={10} step={1} value={p.speed} onChange={e=>p.onSpeed(Number(e.target.value))}/></label>
 <label className="ph-check"><input type="checkbox" checked={!p.animated} onChange={e=>p.onAnimated(!e.target.checked)}/>Fast mode · no animation delays</label>
 <label className="ph-check"><input type="checkbox" checked={p.showRobots} onChange={e=>p.onRobots(e.target.checked)}/>Show robots</label>
 <label className="ph-check"><input type="checkbox" checked={p.showQuadrants} onChange={e=>p.onQuadrants(e.target.checked)}/>Show quadrant boundaries</label>
 <label className="ph-check"><input type="checkbox" checked={p.autoExport} disabled={running||paused||waiting} onChange={e=>p.onAutoExport(e.target.checked)}/>Automatically download finished PNG</label>
 <p className="ph-caption">Speed changes pacing, not the detected mask. Fast mode uses the same four-robot engine in a local worker. If automatic downloads are blocked, use Export PNG below.</p></section>;
}
