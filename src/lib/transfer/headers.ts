import type { TransferColumn, TransferField } from '@/lib/transfer/types';
export const normalizeHeader=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/[#№]/g,' number ').replace(/[_./()\-]+/g,' ').replace(/\s+/g,' ').trim();
const aliases:Partial<Record<TransferField,string[]>>={country:['country','issuing country'],issuer:['issuer','issuing authority'],currency:['currency'],faceValue:['face value','denomination'],catalogue:['catalogue references','catalog references','catalogue reference','catalogue number','references'],numista:['n number','n','numista number','numista id','numista reference','numista type number','type id'],title:['title','name','coin title'],type:['type','item type','category'],year:['year','date'],gregorianYear:['gregorian year','year gregorian','year in gregorian calendar'],composition:['composition','metal','material'],mintmark:['mintmark','mint mark'],marks:['marks'],quantity:['quantity','qty','number of coins'],grade:['grade','condition'],purchasePrice:['purchase price','purchase cost','price paid','buying price'],estimatedValue:['estimated value','value','estimated price'],privateNotes:['private notes','private note','personal notes'],publicNotes:['public notes','public note','notes'],internalReference:['internal reference','collection reference','inventory number','personal reference']};
function infer(name:string,occurrence:number):TransferField{
 const normalized=normalizeHeader(name);
 for(const [field,names] of Object.entries(aliases))if(names.includes(normalized))return field as TransferField;
 for(const measurement of ['weight','diameter','thickness'] as const)if(new RegExp('\\b'+measurement+'\\b').test(normalized)){
  const personal=/personal|measured|actual|my coin|specimen/.test(normalized)||occurrence>1;
  return ((personal?'personal':'catalogue')+measurement[0].toUpperCase()+measurement.slice(1)) as TransferField;
 }
 return 'ignore';
}
export function transferColumns(headers:string[]):TransferColumn[]{
 const seen=new Map<string,number>();
 return headers.map((raw,index)=>{const name=raw.trim()||'Unlabelled column '+(index+1),normalized=normalizeHeader(name),occurrence=(seen.get(normalized)||0)+1;seen.set(normalized,occurrence);return {id:'column-'+index,index,name,label:name+(occurrence>1?' ['+occurrence+']':''),occurrence,field:infer(name,occurrence)};});
}
