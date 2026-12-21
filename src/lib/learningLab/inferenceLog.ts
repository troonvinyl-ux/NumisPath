import type {LabEngineVersion} from './engineConfig';
export type InferenceRun={id:string;timestamp:string;engine_version:LabEngineVersion;source_sha256:string;width:number;height:number;status:'unverified';outcome:'started'|'predicted'|'failed'};
/** Keep an operator-local metadata-only audit trail. Originals are never sent by inference. */
export function logInference(operatorId:string,run:InferenceRun){
 const key='numisedge-inference-v1:'+operatorId;
 const previous=JSON.parse(localStorage.getItem(key)||'[]') as InferenceRun[];
 localStorage.setItem(key,JSON.stringify([...previous.filter(r=>r.id!==run.id),run]));
}
