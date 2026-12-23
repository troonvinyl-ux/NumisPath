export interface CoinMeasurementInput {weight:string;diameter:string;notes:string}
/** Measurements are supplied by the collector, never inferred from a photograph. */
export function parseCoinMeasurement(value:string):number|undefined {
 const cleaned=value.trim().replace(',','.');
 if(!/^\d*(?:\.\d+)?$/.test(cleaned)||!cleaned)return undefined;
 const number=Number(cleaned);
 return Number.isFinite(number)&&number>0?number:undefined;
}
export const normaliseCoinMeasurement=(value:string)=>value.trim()?String(parseCoinMeasurement(value)??''):'';
