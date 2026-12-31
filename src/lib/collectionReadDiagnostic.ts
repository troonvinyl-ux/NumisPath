/** Safe error detail: never render raw gateway HTML, tokens, IDs or internal SQL. */
export function collectionReadDiagnostic(error:unknown):string {
 const message=error instanceof Error?error.message:typeof error==='string'?error:'';
 const stage=message.startsWith('Saved items:')?'Saved coins':message.startsWith('Saved listings:')?'Saved listings':message.startsWith('Inventory counts:')?'Inventory counts':message.startsWith('Inventory records (')?'Inventory records':message.startsWith('Inventory reconciliation:')?'Inventory reconciliation':'Collection';
 if(/workspace changed|workspace readback|module selection|module activation|module readback/i.test(message))return 'Coin workspace verification failed. Retry to refresh your authorised workspace.';
 if(/session changed|sign.in session|sign in again|invalid jwt|jwt expired|authentication required/i.test(message))return 'Your session could not be verified. Retry or sign in again if required.';
 if(/access denied|not entitled|permission denied|row.level security|\b42501\b|\[(?:401|403)\]/i.test(message))return 'Collection access was not authorised. Retry account verification; no access has been bypassed.';
 if(/timeout|timed out|aborted|load failed|failed to fetch|network|connection pool|\b(?:499|502|503|504|57014)\b|temporarily unavailable/i.test(message))return stage+' could not be reached in time. Wait briefly and retry.';
 if(/inventory changed|categories changed|revision|classification|count contract|status totals|inconsistent|scope mismatch/i.test(message))return stage+' did not reconcile with the current inventory. Retry to obtain a fresh snapshot.';
 return stage+' could not be verified. Retry; this collection read does not delete records.';
}
