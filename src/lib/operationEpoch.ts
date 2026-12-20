/** Latest-operation guard; invalidation prevents obsolete async work publishing UI state.
 * It does not cancel a server request or undo a completed write. */
export class OperationEpoch {
 private generation=0;
 invalidate():void {this.generation++;}
 begin():()=>boolean {
  const token=++this.generation;
  return ()=>token===this.generation;
 }
}
