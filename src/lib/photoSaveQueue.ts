/** Serialize same-item photo writes in this tab so opposite faces cannot overwrite
 * one another's optimistic metadata update. Different items remain independent. */
const queues=new Map<string,Promise<unknown>>();
export async function serializePhotoSave<T>(key:string,save:()=>Promise<T>):Promise<T> {
 const previous=queues.get(key)??Promise.resolve(),next=previous.then(save,save);
 queues.set(key,next);
 return next.finally(()=>{if(queues.get(key)===next)queues.delete(key);});
}
