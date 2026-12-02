/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildOutfit, currentSeason, filterByWarmth, targetWarmth, type OutfitItem } from './outfit.ts';

const item = (id: string, category: string, warmth: number, extra: Partial<OutfitItem> = {}): OutfitItem => ({
  id,
  category,
  warmth_rating: warmth,
  seasons: [],
  last_worn_at: null,
  ...extra,
});

const fixed = () => 0.9; // elbise/aksesuar/ceket rastlantısını kapatır
const today = new Date('2026-12-02T10:00:00');

test('targetWarmth eşikleri', () => {
  assert.equal(targetWarmth(32), 1);
  assert.equal(targetWarmth(24), 2);
  assert.equal(targetWarmth(18), 3);
  assert.equal(targetWarmth(10), 4);
  assert.equal(targetWarmth(-3), 5);
});

test('currentSeason kuzey ve güney yarımküre', () => {
  assert.equal(currentSeason(today, 39), 'winter');
  assert.equal(currentSeason(today, -33), 'summer');
  assert.equal(currentSeason(new Date('2026-07-01'), 39), 'summer');
});

test('filterByWarmth ±1 dereceyi tutar', () => {
  const items = [item('a', 'top', 1), item('b', 'top', 3), item('c', 'top', 5)];
  assert.deepEqual(filterByWarmth(items, 4).map((i) => i.id), ['b', 'c']);
});

test('soğuk havada üst + alt + dış giyim + ayakkabı önerir', () => {
  const items = [
    item('tshirt', 'top', 1),
    item('sweater', 'top', 4),
    item('jeans', 'bottom', 3),
    item('coat', 'outerwear', 5),
    item('boots', 'shoes', 4),
  ];
  const outfit = buildOutfit(items, { feelsLike: 5, precipitationProbability: 0 }, { random: fixed, today });
  assert.equal(outfit.target, 5);
  assert.deepEqual(
    outfit.pieces.map((p) => p.item.id).sort(),
    ['boots', 'coat', 'jeans', 'sweater'],
  );
  assert.deepEqual(outfit.missing, []);
});

test('eksik parçaları bildirir', () => {
  const outfit = buildOutfit([item('tshirt', 'top', 1)], { feelsLike: 30, precipitationProbability: 0 }, { random: fixed, today });
  assert.deepEqual(outfit.missing, ['bottom', 'shoes']);
});

test('alt yoksa elbise kullanır', () => {
  const items = [item('top', 'top', 2), item('dress', 'dress', 2), item('sandals', 'shoes', 1)];
  const outfit = buildOutfit(items, { feelsLike: 25, precipitationProbability: 0 }, { random: fixed, today });
  assert.deepEqual(outfit.pieces.map((p) => p.slot), ['dress', 'shoes']);
});

test('yağmurda ılık havada da dış giyim ekler', () => {
  const items = [item('t', 'top', 2), item('b', 'bottom', 2), item('rain', 'outerwear', 2)];
  const outfit = buildOutfit(items, { feelsLike: 23, precipitationProbability: 80 }, { random: fixed, today });
  assert.ok(outfit.pieces.some((p) => p.item.id === 'rain'));
});

test('dün giyileni yerine yakın zamanda giyilmemiş olanı tercih eder', () => {
  const items = [
    item('worn', 'top', 3, { last_worn_at: '2026-12-01' }),
    item('fresh', 'top', 3),
    item('b', 'bottom', 3),
  ];
  const outfit = buildOutfit(items, { feelsLike: 18, precipitationProbability: 0 }, { random: () => 0, today });
  assert.equal(outfit.pieces.find((p) => p.slot === 'top')?.item.id, 'fresh');
});
