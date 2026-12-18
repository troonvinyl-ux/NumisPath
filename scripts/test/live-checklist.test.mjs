import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const read = path => readFileSync(new URL('../../' + path, import.meta.url),'utf8');
test('live checklist is routed in both collector and generated production shell', () => {
 assert.match(read('src/App.tsx'), /path="\/live" element=\{<LiveChecklist\/>\}/);
 assert.match(read('scripts/apply-collector-portal.mjs'), /status\|live\)/);
 assert.match(read('src/components/layout/RouteMetadata.tsx'), /status\|live\)/);
});
test('live checklist requires completed tasks for section approval and persists locally', () => {
 const page = read('src/pages/LiveChecklist.tsx');
 assert.match(page, /disabled=\{complete!==items.length\}/);
 assert.match(page, /localStorage\.setItem\(storageKey/);
 assert.match(page, /\[signKey\(id\)\]:false/);
 assert.match(page, /Collection performance — launch blocker/);
});
