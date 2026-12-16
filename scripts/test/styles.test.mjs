import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';

test('global stylesheet parses with closed base and component layers', () => {
 const source = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8');
 const root = postcss.parse(source, { from: 'src/index.css' });
 const layers = root.nodes.filter(node => node.type === 'atrule' && node.name === 'layer');
 assert.ok(layers.some(node => node.params === 'base'));
 assert.ok(layers.some(node => node.params === 'components'));
 let panelFound = false;
 root.walkRules('.panel', () => { panelFound = true; });
 assert.equal(panelFound, true);
});

test('phone camera has its own valid viewport overlay and safe-area styles', () => {
 const source = readFileSync(new URL('../../src/components/features/studio-camera.css', import.meta.url), 'utf8');
 const root = postcss.parse(source, { from: 'studio-camera.css' });
 const rules = new Map();
 root.walkRules(rule => rules.set(rule.selector, rule));
 const overlay = root.nodes.find(node=>node.type==='rule'&&node.selector==='.studio-camera');
 assert.ok(overlay);
 assert.ok(overlay.nodes.some(node => node.prop === 'position' && node.value === 'fixed'));
 assert.ok(overlay.nodes.some(node => node.prop === 'height' && node.value === '100dvh'));
 assert.match(source, /safe-area-inset-bottom/);
 assert.match(source, /orientation:landscape/);
 assert.ok(rules.has('.studio-viewfinder'));
 assert.ok(rules.has('.studio-shutter'));
});
