// Keep prior adapters registered by exact ID. Rollback = select old config; never overwrite an ID.
// This identifier pins the uncropped frozen fence detector by its Git blob.
export const ACTIVE_LAB_ENGINE='angular-consensus-v3-2.0.0-4d37fa81' as const;
export type LabEngineVersion=typeof ACTIVE_LAB_ENGINE;
export const LAB_ENGINE_VERSIONS=[ACTIVE_LAB_ENGINE] as const;
export const isLabEngineVersion=(v:unknown):v is LabEngineVersion=>LAB_ENGINE_VERSIONS.some(x=>x===v);

/** Read at inference time, not at initial app load. Unknown or unavailable versions fail closed. */
export async function getActiveLabEngine():Promise<LabEngineVersion>{
 const response=await fetch('/numisedge-learning-config.json',{cache:'no-store'});
 if(!response.ok)throw Error('Learning Lab engine configuration unavailable.');
 const config=await response.json() as {active_engine_version?:unknown};
 if(!isLabEngineVersion(config.active_engine_version))throw Error('Configured engine version is not registered in this build.');
 return config.active_engine_version;
}

// A build-time release interlock: do not enable until the companion SWISH
// migration and owner/non-owner real-account tests have passed.
export const SWISH_DATASET_UPLOADS_ENABLED=false as boolean;
