import test from 'node:test';
import assert from 'node:assert/strict';
import { isolateCoin } from '../../src/lib/localCoinMask.mjs';

function fixture(shape = 'round') {
  const width = 128, height = 128, rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = Math.abs(x - 64), dy = Math.abs(y - 64);
    const inside = shape === 'round' ? dx * dx + dy * dy <= 34 * 34
      : shape === 'square' ? dx <= 32 && dy <= 32
      : dx <= 34 && dy <= 34 && dx + dy <= 56;
    rgba.set(inside ? [65 + (x % 5), 57 + (y % 7), 42, 255] : [244, 241, 230, 255], (y * width + x) * 4);
  }
  return { rgba, width, height };
}

test('round, square and polygonal cutouts retain every foreground pixel without changing the source', () => {
  for (const shape of ['round', 'square', 'polygon']) {
    const { rgba, width, height } = fixture(shape), before = rgba.slice();
    const result = isolateCoin(rgba, width, height);
    assert.equal(result.ok, true, result.reason);
    assert.deepEqual(rgba, before);
    assert.equal(result.width, result.height);
    assert.equal(result.pixels[3], 0, 'outer margin is transparent');
    let retained = 0, expected = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (rgba[i] === 244) continue;
      expected++;
      const ox = result.offset.x + x - result.bounds.left, oy = result.offset.y + y - result.bounds.top;
      const p = (oy * result.width + ox) * 4;
      assert.deepEqual(result.pixels.slice(p, p + 4), rgba.slice(i, i + 4));
    }
    for (let i = 3; i < result.pixels.length; i += 4) if (result.pixels[i]) retained++;
    assert.equal(retained, expected, 'no new coin pixels are invented');
  }
});

test('ambiguous, disconnected and unsupported photos fall back instead of inventing an outline', () => {
  const f = fixture();
  assert.equal(isolateCoin(f.rgba, 32, f.height).ok, false);
  assert.equal(isolateCoin(f.rgba.slice(4), f.width, f.height).ok, false);
  const transparent = f.rgba.slice(); transparent[3] = 0;
  assert.match(isolateCoin(transparent, f.width, f.height).reason, /opaque/);
  const plain = new Uint8ClampedArray(f.rgba.length);
  for (let i = 0; i < plain.length; i += 4) plain.set([244, 241, 230, 255], i);
  assert.equal(isolateCoin(plain, f.width, f.height).ok, false);
  const disconnected = f.rgba.slice();
  disconnected.set([65, 57, 42, 255], (25 * f.width + 25) * 4);
  assert.equal(isolateCoin(disconnected, f.width, f.height).ok, false);
});
