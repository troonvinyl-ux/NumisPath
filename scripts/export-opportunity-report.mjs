import { readFileSync,writeFileSync } from 'node:fs';
import { suppliedReportCSV } from './lib/opportunityReport.mjs';
const input=readFileSync(new URL('../data/opportunities/ebay-sales-2026.tsv',import.meta.url),'utf8');
const csv=suppliedReportCSV(input);
const output=new URL('../data/opportunities/ebay-sales-2026.csv',import.meta.url);
writeFileSync(output,csv);console.log('Exported complete supplied report to '+output.pathname+'. Upload privately in Opportunities → Sales intelligence. This is not bundled into the public web app.');
