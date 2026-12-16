export interface CameraRange { min:number;max:number;step:number }
export interface StudioCapabilities { torch?:boolean;zoom?:CameraRange;focusMode?:string[] }
export type StudioTrackSettings=MediaTrackConstraintSet & {torch?:boolean;zoom?:number;focusMode?:string};
