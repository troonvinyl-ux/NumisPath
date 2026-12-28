export interface ReleaseEvidence {
 schemaVersion: number;
 profile: string;
 buildKind: string;
 frontendRevision: string | null;
 worktreeDirty: boolean | null;
 sourceFingerprint: string;
 buildId: string;
 builtAt: string;
 backendOrigin: string;
 photoEngine: string;
 bundledAssets: Record<string, string>;
}
export const EXPECTED_BACKEND: string;
export function sha256(value: string | Uint8Array): string;
export function sourceFingerprint(root: string): string;
export function createReleaseEvidence(root: string, buildKind?: string, bundledAssets?: Record<string, string>): ReleaseEvidence;
export function validateReleaseMetadata(marker: unknown, expected: ReleaseEvidence): { name: string; passed: boolean }[];


export function hashWrittenReleaseAssets(directory:string,names: readonly string[]):Record<string,string>;
