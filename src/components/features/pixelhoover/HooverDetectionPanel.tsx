import type { HooverDetection } from '@/lib/pixelhoover/types';
export default function HooverDetectionPanel({detection:d}:{detection:HooverDetection}){
 return <section className="ph-card ph-telemetry"><h2>Detected perimeter</h2><dl>
 <dt>Outline vertices</dt><dd>{d.fullPolygon.length.toLocaleString()}</dd>
 <dt>Analysis resolution</dt><dd>{d.analysisWidth} × {d.analysisHeight}</dd>
 {Boolean(d.edgeContacts?.length)&&<><dt>Photograph edge contact</dt><dd>{d.edgeContacts?.join(', ')}</dd></>}
 <dt>Removed background pixels</dt><dd>{d.backgroundRemoved.toLocaleString()}</dd>
 {d.bridgeRadius!==undefined&&<><dt>Bridge radius (analysis)</dt><dd>{d.bridgeRadius} px</dd><dt>Additional protected pixels (analysis)</dt><dd data-testid="ph-bridged">{d.bridgedAnalysisPixels?.toLocaleString()??'0'}</dd></>}
 {d.bridgedAreaFraction!==undefined&&<><dt>Restored provisional area</dt><dd data-testid="ph-bridge-percent">{(d.bridgedAreaFraction*100).toFixed(1)}%</dd></>}
 {d.edgeSupportedAnalysisPixels!==undefined&&<><dt>Edge-supported signal pixels</dt><dd>{d.edgeSupportedAnalysisPixels.toLocaleString()}</dd><dt>Neutral shadow candidates suppressed</dt><dd>{d.shadowSuppressedAnalysisPixels?.toLocaleString()??'0'}</dd></>}
 {d.darkRimSupport!==undefined&&<><dt>Independent luminance rim support</dt><dd>{(d.darkRimSupport*100).toFixed(0)}%</dd><dt>Dark-background attachment removed (analysis)</dt><dd>{d.darkRimRemovedArea?.toLocaleString()}</dd></>}
 {d.paperRimSupport!==undefined&&<><dt>Paper-shadow rim support</dt><dd>{(d.paperRimSupport*100).toFixed(0)}%</dd><dt>Paper-shadow fringe removed (analysis)</dt><dd>{d.paperRimRemovedArea?.toLocaleString()}</dd></>}
 {d.textureRimSupport!==undefined&&<><dt>Texture-aware rim support</dt><dd>{(d.textureRimSupport*100).toFixed(0)}%</dd><dt>Texture fringe area removed (analysis)</dt><dd>{d.textureRimRemovedArea?.toLocaleString()}</dd></>}
 {d.shadowRimSupport!==undefined&&<><dt>Chromatic shadow rim support</dt><dd>{(d.shadowRimSupport*100).toFixed(0)}%</dd><dt>Shadow fringe removed (analysis)</dt><dd>{d.shadowRimRemovedArea?.toLocaleString()}</dd></>}
 {d.smoothedFringePixels!==undefined&&<><dt>Smoothed fringe pixels (analysis)</dt><dd data-testid="ph-smoothed">{d.smoothedFringePixels.toLocaleString()}</dd><dt>Shaved halo pixels (analysis)</dt><dd>{d.shavedHaloPixels?.toLocaleString()??'0'}</dd><dt>Rim pixels protected from trimming</dt><dd>{d.guardedRimPixels?.toLocaleString()??'0'}</dd><dt>Strong rim pixels restored</dt><dd>{d.restoredRimPixels?.toLocaleString()??'0'}</dd></>}
 </dl>{d.warnings.map(warning=><p className="ph-caption" key={warning}>{warning}</p>)}</section>;
}
