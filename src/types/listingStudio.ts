import type { CapturePhoto } from "@/types/capture";
export interface StudioCameraExtras { photos?: CapturePhoto[]; processing?: boolean; guidance?: string; onSelectPhoto?: (id: string) => void; onRemovePhoto?: (id: string) => void; onMovePhoto?: (id: string, direction: number) => void; }
