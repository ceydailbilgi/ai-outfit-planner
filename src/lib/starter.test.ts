/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starterDone, starterSteps } from './starter.ts';

test('boş gardırop: üç adım da eksik', () => {
  assert.deepEqual(starterSteps([]).map((s) => s.done), [false, false, false]);
});

test('elbise üst ve alt adımlarını karşılar', () => {
  assert.deepEqual(starterSteps(['dress']).map((s) => s.done), [true, true, false]);
  assert.equal(starterDone(['dress', 'shoes']), true);
});

test('üst + alt + ayakkabı tamamlar; dış giyim tek başına saymaz', () => {
  assert.equal(starterDone(['top', 'bottom']), false);
  assert.equal(starterDone(['outerwear', 'bottom', 'shoes']), false);
  assert.equal(starterDone(['top', 'bottom', 'shoes', 'accessory']), true);
});
