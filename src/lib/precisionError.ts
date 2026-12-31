/** Never expose raw Storage SQL/HTML error bodies to the tracing UI. */
export async function precisionError(error:unknown,fallback:string){
 const e=error as {message?:string;context?:Response}|null;
 const body=e?.context instanceof Response?await e.context.clone().json().catch(()=>null):null;
 const message=typeof body?.error==='string'?body.error:e?.message??'';
 if(/42501|row.level security|violates.*policy|permission.*denied/i.test(message))return new Error('Photo storage permission denied. Your original is retained. Retry or contact support if this continues.');
 if(body&&typeof body.error==='string'&&body.error.length<=220&&!/[<>]/.test(body.error))return new Error(body.error);
 return new Error(fallback);
}
