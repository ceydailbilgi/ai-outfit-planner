/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localDate, upcomingMornings } from './morningPlan.ts';

test('saat geçmediyse bugünden başlar', () => {
  const now = new Date(2026, 11, 18, 6, 0);
  const list = upcomingMornings(now, 8, 0, 3);
  assert.deepEqual(list.map(localDate), ['2026-12-18', '2026-12-19', '2026-12-20']);
  assert.equal(list[0].getHours(), 8);
});

test('saat geçtiyse yarından başlar ve ay/yıl sonunu aşar', () => {
  const now = new Date(2026, 11, 30, 9, 0);
  assert.deepEqual(upcomingMornings(now, 8, 30, 3).map(localDate), ['2026-12-31', '2027-01-01', '2027-01-02']);
});

test('14 sabah planlanır', () => {
  assert.equal(upcomingMornings(new Date(2026, 0, 1, 12, 0), 7, 0).length, 14);
});
