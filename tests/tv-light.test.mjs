import assert from 'node:assert/strict';
import { test } from 'node:test';
import { G, TONE, clear, createBuffer, put } from '../src/components/tv/cells.js';
import { EMIT, FLOOR, collapse, emitters, expose, floorWeights, shine } from '../src/components/tv/crt/light.js';

// a 4:3 picture over a floor, with the bezel lip in front (model units)
const GEO = { halfW: 0.46, halfH: 0.3375, y: 0.04, z: -0.056, floorY: -0.572, lipZ: 0.006, lipX: 0.558, lipY: 0.4355, spanX: 1.8, spanZ: 1.5 };
const ON = { sx: 1, sy: 1, beam: 1, white: 0, halo: 0 };

const picture = (draw) => {
  const buf = createBuffer(100, 37);
  clear(buf);
  for (let r = 0; r < buf.rows; r++) for (let c = 0; c < buf.cols; c++) draw?.(buf, c, r);
  return buf;
};
const measure = (buf) => emitters(buf.data, buf.cols, buf.rows, new Float32Array(EMIT.cols * EMIT.rows * 3));
const weights = floorWeights(GEO);
const light = (e) => shine(weights, e, new Float32Array(FLOOR.cols * FLOOR.rows * 3));
const sum = (a) => a.reduce((s, x) => s + x, 0);
// how much it lights, whatever its colour
const luminance = (a) => a.reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i % 3], 0);
const exposed = (e) => expose(Float32Array.from(e));
// luminance of one floor column of texels, from the TV outwards
const texel = (map, c, r) => map[(r * FLOOR.cols + c) * 3 + 1];

test('an empty picture gives no light, even with the glass background on', () => {
  const e = measure(picture());
  assert.equal(sum(e), 0);
  assert.equal(sum(light(exposed(e))), 0);
});

test('a green lower half lights only the lower emitters, in green', () => {
  const e = measure(picture((b, c, r) => r >= 20 && put(b, c, r, G['#'], 1, TONE.GREEN)));
  const row = EMIT.cols * 3;
  assert.equal(sum(e.slice(0, row * 3)), 0);
  const last = e.slice(row * (EMIT.rows - 1));
  for (let i = 0; i < last.length; i += 3) {
    assert.ok(last[i + 1] > last[i] * 1.5, 'more green than red');
    assert.ok(last[i + 1] > last[i + 2] * 1.5, 'more green than blue');
  }
});

test('light punctuation emits less than dense glyphs', () => {
  const dots = measure(picture((b, c, r) => put(b, c, r, G['.'], 1, TONE.PALE)));
  const dense = measure(picture((b, c, r) => put(b, c, r, G['#'], 1, TONE.PALE)));
  assert.ok(sum(dots) > 0);
  assert.ok(sum(dots) < sum(dense) * 0.5);
});

test('light on the left of the picture falls more on the left of the floor', () => {
  const map = light(measure(picture((b, c, r) => c < 30 && put(b, c, r, G['#'], 1, TONE.PALE))));
  let left = 0;
  let right = 0;
  for (let r = 0; r < FLOOR.rows; r++) {
    for (let c = 0; c < FLOOR.cols; c++) {
      if (c < FLOOR.cols / 2) left += texel(map, c, r);
      else right += texel(map, c, r);
    }
  }
  assert.ok(left > right * 1.3, `${left} vs ${right}`);
});

test('the lip leaves the floor next to the TV darker, then it peaks and fades', () => {
  const map = light(measure(picture((b, c, r) => put(b, c, r, G['#'], 1, TONE.PALE))));
  const col = Array.from({ length: FLOOR.rows }, (_, r) => texel(map, FLOOR.cols / 2, r));
  const top = col.indexOf(Math.max(...col));
  assert.equal(col[0], 0);
  assert.ok(top > 2 && top < FLOOR.rows - 2, `peak at ${top}`);
  assert.ok(col.at(-1) < col[top] * 0.4);
});

test('the upper rows reach the floor next to the TV before the lower ones', () => {
  const half = (top) => light(measure(picture((b, c, r) => r < 18 === top && put(b, c, r, G['#'], 1, TONE.PALE))));
  const first = (map) => Array.from({ length: FLOOR.rows }, (_, r) => texel(map, FLOOR.cols / 2, r)).findIndex((x) => x > 1e-5);
  assert.ok(first(half(true)) < first(half(false)));
});

test('a brighter picture never gives less light', () => {
  let before = 0;
  for (let b = 0.05; b <= 2; b += 0.05) {
    const now = luminance(light(exposed(measure(picture((buf, c, r) => put(buf, c, r, G['#'], b, TONE.PALE))))));
    assert.ok(now >= before, `brightness ${b}: ${now} < ${before}`);
    before = now;
  }
});

test('exposure makes a colour more vivid without changing how much it lights', () => {
  const e = measure(picture((b, c, r) => put(b, c, r, G['#'], 1, c % 2 ? TONE.RED : TONE.PALE)));
  const x = exposed(e);
  const gain = luminance(x) / luminance(e);
  for (let i = 0; i < e.length; i += 3) {
    const own = luminance(x.slice(i, i + 3)) / luminance(e.slice(i, i + 3));
    assert.ok(Math.abs(own - gain) < gain * 1e-3, 'same luminance');
  }
  assert.ok(x[0] / x[1] > e[0] / e[1], 'redder');
  assert.ok(x[1] >= 0 && x[2] >= 0);
  const dim = exposed(e.map((v) => v * 0.5));
  assert.ok(luminance(dim) < luminance(x), 'dimmer stays dimmer');
});

test('a small flame still shows after exposure, below a full picture', () => {
  const flame = sum(light(exposed(measure(picture((b, c, r) => c > 48 && c < 52 && r > 12 && r < 22 && put(b, c, r, G['#'], 1.2, TONE.AMBER))))));
  const full = sum(light(exposed(measure(picture((b, c, r) => put(b, c, r, G['#'], 1, TONE.PALE))))));
  assert.ok(flame > full * 0.06, `${flame / full}`);
  assert.ok(flame < full * 0.5, `${flame / full}`);
});

test('on power off the light gathers in the middle, whitens and goes out', () => {
  const e = measure(picture((b, c, r) => put(b, c, r, G['#'], 1, TONE.GREEN)));
  const at = (curve) => collapse(e, curve, new Float32Array(e.length));
  assert.ok(Math.abs(sum(at(ON)) - sum(e)) < 1e-4, 'untouched while on');
  const line = at({ ...ON, sy: 0.006, beam: 1.8, white: 1 });
  assert.equal(sum(line.slice(0, EMIT.cols * 3 * 2)), 0, 'nothing in the upper rows');
  assert.ok(sum(line) > 0 && sum(line) < sum(e));
  const mid = (EMIT.rows / 2) * EMIT.cols + EMIT.cols / 2;
  assert.ok(Math.abs(line[mid * 3] - line[mid * 3 + 1]) < line[mid * 3 + 1] * 0.1, 'white');
  assert.equal(sum(at({ ...ON, sx: 0.014, sy: 0.006, beam: 0, white: 1 })), 0);
});
