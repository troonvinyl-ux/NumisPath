import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const source = read('src/lib/localCoinPhoto.ts');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  .replaceAll('import.meta.url', JSON.stringify(new URL('../../src/lib/localCoinPhoto.ts', import.meta.url).href));
const { prepareLocalCoin } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const file = () => new Blob(['original evidence'], { type: 'image/jpeg' });
const signal = () => new AbortController().signal;

function browser(t, mode = 'ready', encode) {
  const previous = new Map(['Worker', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => { for (const [key, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } });
  const state = { started: 0, terminated: 0, urls: 0, bytes: undefined };
  globalThis.Worker = class {
    constructor(url, options) { assert.ok(url.pathname.endsWith('/localCoinPhoto.worker.ts')); assert.equal(options.type, 'module'); state.started++; }
    postMessage(request) {
      assert.ok(request.file instanceof Blob);
      if (mode === 'pending') return;
      queueMicrotask(() => {
        if (mode === 'error') this.onerror();
        else this.onmessage({ data: mode === 'fallback' ? { ok: false, reason: 'Ambiguous boundary.' }
          : { ok: true, width: 1, height: 1, pixels: new Uint8ClampedArray([65, 57, 42, 255]) } });
      });
    }
    terminate() { state.terminated++; }
  };
  globalThis.document = { createElement(name) {
    assert.equal(name, 'canvas');
    return { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: image => { state.bytes = image.data; } }),
      toBlob(callback, type) { assert.equal(type, 'image/png'); if (encode) encode(); callback(new Blob(['png'], { type })); } };
  } };
  t.mock.method(URL, 'createObjectURL', () => { state.urls++; return 'blob:local-cutout'; });
  return state;
}

test('adds the missing typed adapter, worker and result controls without paid photo calls', () => {
  for (const path of ['src/lib/localCoinPhoto.ts', 'src/lib/localCoinPhoto.worker.ts', 'src/components/features/CoinResult.tsx']) {
    const code = read(path), parsed = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
    assert.deepEqual(parsed.parseDiagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')), []);
    if (path.includes('localCoinPhoto')) assert.doesNotMatch(code, /\bfetch\s*\(|functions\.invoke|localStorage|swish-coin-image-enhance/);
  }
  const result = read('src/components/features/CoinResult.tsx');
  assert.match(result, /prepared\?:string/);
  assert.match(result, /View original/);
  assert.match(result, /studioBusy\?:boolean/);
  assert.match(source, /export type \{ LocalCoinAttempt \}/);
});

test('encodes a private cutout as PNG and terminates its worker', async t => {
  const state = browser(t), attempt = await prepareLocalCoin(file(), signal());
  assert.equal(attempt.status, 'ready'); assert.equal(attempt.url, 'blob:local-cutout');
  assert.deepEqual(state.bytes, new Uint8ClampedArray([65, 57, 42, 255]));
  assert.equal(state.terminated, 1); assert.equal(state.urls, 1);
});

test('unclear boundaries return a fallback without a fabricated image', async t => {
  const state = browser(t, 'fallback'), attempt = await prepareLocalCoin(file(), signal());
  assert.equal(attempt.status, 'fallback'); assert.match(attempt.message, /Original retained/);
  assert.equal(state.urls, 0); assert.equal(state.terminated, 1);
});

test('worker errors preserve originals and never retry automatically', async t => {
  const state = browser(t, 'error');
  assert.equal((await prepareLocalCoin(file(), signal())).status, 'fallback');
  assert.equal(state.started, 1); assert.equal(state.terminated, 1);
});

test('cancellation terminates pending work and prevents late PNG URLs', async t => {
  const controller = new AbortController(), state = browser(t, 'ready', () => controller.abort());
  assert.equal((await prepareLocalCoin(file(), controller.signal)).status, 'fallback');
  assert.equal(state.urls, 0); assert.equal(state.terminated, 1);
});

test('pre-cancelled or unsupported input does not start a worker', async t => {
  const state = browser(t), controller = new AbortController(); controller.abort();
  assert.equal((await prepareLocalCoin(file(), controller.signal)).status, 'fallback');
  assert.equal((await prepareLocalCoin(new Blob(['bad'], { type: 'text/plain' }), signal())).status, 'fallback');
  assert.equal(state.started, 0);
});

test('unsupported browsers retain originals', async t => {
  browser(t); delete globalThis.Worker;
  const attempt = await prepareLocalCoin(file(), signal());
  assert.equal(attempt.status, 'fallback'); assert.match(attempt.message, /unsupported/);
});
