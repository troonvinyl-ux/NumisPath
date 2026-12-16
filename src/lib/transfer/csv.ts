export function parseTransferCSV(text:string):string[][] {
 if(text.length>12_000_000)throw new Error('Choose a CSV up to 10 MB.');
 const source=text.replace(/^\uFEFF/,''),line=source.split(/\r?\n/,1)[0];
 const delimiter=[',',';','\t'].map(value=>({value,count:line.split(value).length})).sort((a,b)=>b.count-a.count)[0].value;
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(c==='"'){if(quoted&&source[i+1]==='"'){cell+='"';i++;}else if(quoted)quoted=false;else if(!cell.length)quoted=true;else cell+=c;}
  else if(c===delimiter&&!quoted){row.push(cell);cell='';}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&source[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';if(rows.length>50001)throw new Error('Preview supports up to 50,000 exported records.');}
  else cell+=c;
 }
 if(quoted)throw new Error('CSV contains an unclosed quoted field. Export the collection again.');
 row.push(cell);if(row.some(v=>v.trim()))rows.push(row);return rows;
}
