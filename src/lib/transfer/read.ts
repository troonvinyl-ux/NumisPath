import { transferColumns } from '@/lib/transfer/headers';
import { parseTransferCSV } from '@/lib/transfer/csv';
import type { TransferSheet } from '@/lib/transfer/types';
export async function readTransferFile(file:File):Promise<TransferSheet[]> {
 if(!file.size||file.size>10*1024*1024)throw new Error('Choose a non-empty Excel or CSV file up to 10 MB.');
 let sheets:{name:string;matrix:string[][]}[];
 if(/\.csv$/i.test(file.name))sheets=[{name:file.name,matrix:parseTransferCSV(await file.text())}];
 else if(/\.xlsx$/i.test(file.name)){
  const {Workbook}=await import('exceljs'),workbook=new Workbook();
  const bytes=await file.arrayBuffer();await workbook.xlsx.load(bytes as Parameters<typeof workbook.xlsx.load>[0]);
  sheets=workbook.worksheets.map(sheet=>{
   if(sheet.rowCount>50001||sheet.columnCount>100)throw new Error('Preview supports 50,000 records and 100 columns per sheet.');
   const matrix:string[][]=[];
   for(let r=1;r<=sheet.rowCount;r++){const row=sheet.getRow(r),values:string[]=[];for(let c=1;c<=sheet.columnCount;c++)values.push(row.getCell(c).text);matrix.push(values);}
   return {name:sheet.name,matrix};
  });
 }else throw new Error('Use a Numista .xlsx or .csv export. Legacy .xls and macro files are not supported.');
 const result=sheets.flatMap(({name,matrix})=>{
  const header=matrix.findIndex(row=>row.some(v=>v.trim()));if(header<0)return [];
  const columns=transferColumns(matrix[header]);
  const rows=matrix.slice(header+1).map((cells,i)=>({row:header+i+2,cells})).filter(r=>r.cells.some(v=>v.trim()));
  if(!rows.length)return [];return [{name,columns,rows}];
 });
 if(!result.length)throw new Error('No exported collection records found.');return result;
}
