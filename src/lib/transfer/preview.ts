import type { TransferColumn, TransferField, TransferPreview, TransferSheet, TransferSpecimen } from '@/lib/transfer/types';
const digest=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
export function numistaReference(value:string):string|null {
 const text=value.trim();if(!text)return '';
 const match=/^(?:N\s*#?\s*)?([1-9]\d{0,8})$/i.exec(text)||/^https:\/\/(?:en\.)?numista\.com\/catalogue\/(?:pieces|exonumia)([1-9]\d{0,8})\.html(?:[?#].*)?$/.exec(text);
 return match?'N#'+match[1]:null;
}
export async function previewTransfer(sheet:TransferSheet,columns:TransferColumn[]=sheet.columns):Promise<TransferPreview>{
 const occurrence=new Map<string,number>(),types=new Map<string,number>(),specimens:TransferSpecimen[]=[],digests:string[]=[];
 // No catalogue enrichment, API request, currency conversion or image fetching.
 for(const row of sheet.rows){
  const fields:Partial<Record<TransferField,string>>={},errors:string[]=[],sourceCells=columns.map(c=>({column:c.label,value:String(row.cells[c.index]||'')}));
  for(const column of columns){const value=String(row.cells[column.index]||'').trim();if(column.field==='ignore'||!value)continue;
   if(fields[column.field]&&fields[column.field]!==value){if(column.field==='numista'||column.field==='quantity')errors.push('Conflicting '+column.field+' columns; correct the mapping.');else fields[column.field]+=' · '+value;}
   else fields[column.field]=value;
  }
  const ref=numistaReference(fields.numista||'');if(ref===null)errors.push('Invalid N# reference.');
  const rawQty=fields.quantity||'1',quantity=/^\d+$/.test(rawQty)?Number(rawQty):NaN;
  if(!Number.isSafeInteger(quantity)||quantity<1)errors.push('Quantity must be a positive whole number.');
  if(fields.type&&/banknote|paper money|bank note|stamp/i.test(fields.type))errors.push('This export row is not a coin; review before a coin-only import.');
  const title=fields.title||[fields.faceValue,fields.issuer||fields.country,fields.year].filter(Boolean).join(' · ')||ref||'';
  if(!title)errors.push('Map a title, denomination or N# column.');
  const canonical=JSON.stringify(sourceCells.map(cell=>[cell.column,cell.value]).sort((a,b)=>a[0].localeCompare(b[0]))),hash=await digest(canonical),n=(occurrence.get(hash)||0)+1;occurrence.set(hash,n);digests.push(hash);
  const key=await digest('numista-specimen-v1:'+hash+':'+n);
  const numista=ref||'';if(numista)types.set(numista,(types.get(numista)||0)+1);
  specimens.push({row:row.row,key,title,numista,quantity:Number.isSafeInteger(quantity)&&quantity>0?quantity:0,fields,sourceCells,errors,identicalOccurrence:n});
 }
 const units=specimens.reduce((sum,s)=>sum+s.quantity,0);if(!Number.isSafeInteger(units))throw new Error('Total quantity exceeds the supported safe integer range.');
 return {specimens,distinctTypes:types.size,units,repeatTypeRecords:[...types.values()].reduce((sum,n)=>sum+Math.max(0,n-1),0),identicalRows:specimens.filter(s=>s.identicalOccurrence>1).length,invalidRows:specimens.filter(s=>s.errors.length).length,fingerprint:await digest(JSON.stringify(digests.sort()))};
}
