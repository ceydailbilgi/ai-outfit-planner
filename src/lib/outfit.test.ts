/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildOutfit, currentSeason, filterByWarmth, isLayer, targetWarmth, type OutfitItem } from './outfit.ts';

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

test('hırka ve kabanı aynı kombine koymaz, altına temel bir üst seçer', () => {
  const items = [
    item('hirka', 'top', 4, { sub_category: 'hırka' }),
    item('kazak', 'top', 4, { sub_category: 'kazak' }),
    item('jean', 'bottom', 4),
    item('kaban', 'outerwear', 5, { sub_category: 'kaban' }),
    item('bot', 'shoes', 4),
  ];
  for (let i = 0; i < 20; i++) {
    const outfit = buildOutfit(items, { feelsLike: 4, precipitationProbability: 0 }, { today });
    const ids = outfit.pieces.map((p) => p.item.id);
    assert.ok(!(ids.includes('hirka') && ids.includes('kaban')), `iki dış katman: ${ids}`);
    assert.ok(ids.includes('kazak'), `temel üst seçilmeli: ${ids}`);
  }
});

test('üst olarak yalnızca hırka varsa ayrıca kaban eklemez', () => {
  const items = [
    item('hirka', 'top', 4, { sub_category: 'Hırka' }),
    item('jean', 'bottom', 4),
    item('kaban', 'outerwear', 5),
  ];
  const outfit = buildOutfit(items, { feelsLike: 4, precipitationProbability: 80 }, { random: fixed, today });
  const layers = outfit.pieces.filter((p) => isLayer(p.item));
  assert.equal(layers.length, 1);
});

test('isLayer: dış giyim ve hırka/ceket gibi üstler katmandır', () => {
  assert.ok(isLayer({ category: 'outerwear', sub_category: 'mont' }));
  assert.ok(isLayer({ category: 'top', sub_category: 'Kot ceket' }));
  assert.ok(isLayer({ category: 'top', sub_category: 'HIRKA' }));
  assert.ok(!isLayer({ category: 'top', sub_category: 'tişört' }));
  assert.ok(isLayer({ category: 'top', sub_category: 'Denim JACKET' }));
  assert.ok(isLayer({ category: 'top', sub_category: 'WINDBREAKER' }));
  assert.ok(!isLayer({ category: 'top', sub_category: 'T-shirt' }));
  assert.ok(!isLayer({ category: 'bottom', sub_category: 'ceket' }));
});

test('soğukta sıcak montun altına tişört de önerebilir (katmanlı sıcaklık)', () => {
  const items = [
    item('tisort', 'top', 1, { sub_category: 'tişört' }),
    item('bluz', 'top', 2, { sub_category: 'bluz' }),
    item('kazak', 'top', 4, { sub_category: 'kazak' }),
    item('jean', 'bottom', 4),
    item('mont', 'outerwear', 5, { sub_category: 'mont' }),
    item('bot', 'shoes', 4),
  ];
  const tops = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const outfit = buildOutfit(items, { feelsLike: 5, precipitationProbability: 0 }, { today });
    const ids = outfit.pieces.map((p) => p.item.id);
    assert.ok(ids.includes('mont'), `mont olmalı: ${ids}`);
    tops.add(outfit.pieces.find((p) => p.slot === 'top')!.item.id);
  }
  assert.ok(tops.has('tisort') || tops.has('bluz'), `hafif üst hiç seçilmedi: ${[...tops]}`);
  assert.ok(tops.has('kazak'), `kazak da seçilebilmeli: ${[...tops]}`);
});

test('dış katman yetersizse (ince hırka) soğukta sıcak üst seçer', () => {
  const items = [
    item('tisort', 'top', 1),
    item('kazak', 'top', 5),
    item('jean', 'bottom', 4),
    item('hirka', 'top', 2, { sub_category: 'hırka' }),
  ];
  for (let i = 0; i < 20; i++) {
    const outfit = buildOutfit(items, { feelsLike: 2, precipitationProbability: 0 }, { today });
    assert.equal(outfit.pieces.find((p) => p.slot === 'top')?.item.id, 'kazak');
  }
});
