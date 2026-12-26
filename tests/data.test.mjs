// What the page says about a birthday: ranks, shares and the written notes.
//   node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { DATASET_ORDER, getConceptionWindow, getContextualFact, getDataset, getYearDataset } from '../data.js';

const IDS = [...DATASET_ORDER, 'all', 'us1969'];
// The page fetches the yearly files; here they come from the same folder.
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(await fs.readFile(new URL(`../${url}`, import.meta.url), 'utf8')) });

test('every dataset has 366 days with a birth count, each ranked: once, or tied where the source ties them', () => {
  for (const id of IDS) {
    const { days } = getDataset(id);
    assert.equal(days.length, 366, id);
    assert.ok(days.every((d) => Number.isFinite(d.avgBirths) && d.avgBirths > 0), id);
    const ranks = days.map((d) => d.rank).sort((a, b) => a - b);
    if (!getDataset(id).officialRanks) { assert.deepEqual(ranks, Array.from({ length: 366 }, (_, i) => i + 1), id); continue; }
    // Stats NZ publishes its own ranks and gives equal days the same one.
    assert.deepEqual([ranks[0], ranks.at(-1)], [1, 366], id);
    const counts = new Map();
    for (const d of days) { assert.equal(counts.get(d.rank) ?? d.avgBirths, d.avgBirths, `${id} #${d.rank}`); counts.set(d.rank, d.avgBirths); }
  }
});

test('rank 1 is the rarest and 366 the most common, by the counts themselves', () => {
  for (const id of IDS) {
    const sorted = [...getDataset(id).days].sort((a, b) => a.rank - b.rank);
    for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].avgBirths >= sorted[i - 1].avgBirths, `${id} #${i + 1}`);
  }
});

test('29 February is the rarest day everywhere', () => {
  for (const id of IDS) assert.equal(getDataset(id).rarest.key, '2-29', id);
});

test('the shares of a year add up to one', () => {
  for (const id of IDS) assert.ok(Math.abs(getDataset(id).days.reduce((s, d) => s + d.shareOfYear, 0) - 1) < 1e-9, id);
});

test('a note that names the most common birthday names the one in the data', () => {
  let checked = 0;
  for (const id of IDS) {
    const set = getDataset(id);
    for (const day of set.days) {
      const fact = getContextualFact(day, set);
      if (/most common .*birthday \(#366/.test(fact)) { assert.equal(day.key, set.mostCommon.key, `${id}: ${fact}`); checked++; }
      if (/rarest everyday .*birthday \(#2/.test(fact)) { assert.equal(day.rank, 2, `${id}: ${fact}`); checked++; }
    }
  }
  assert.ok(checked >= IDS.length, `only ${checked} notes were checked`);
});

test('a single year has its own number of days, weekdays and total', async () => {
  const { availableYears } = getDataset('us');
  const leap = availableYears.find((y) => y % 4 === 0);
  const plain = availableYears.find((y) => y % 4 !== 0);
  const a = await getYearDataset('us', leap);
  const b = await getYearDataset('us', plain);
  assert.deepEqual([a.days.length, b.days.length], [366, 365]);
  assert.equal(b.byKey.has('2-29'), false);
  assert.equal(a.totalYearBirths, a.days.reduce((s, d) => s + d.avgBirths, 0));
  assert.deepEqual(b.days.map((d) => d.rank).sort((x, y) => x - y), Array.from({ length: 365 }, (_, i) => i + 1));
  if (availableYears.includes(2000)) assert.equal((await getYearDataset('us', 2000)).byKey.get('1-1').weekday, 'Saturday');
});

test('a year with no data, or an unknown country, falls back instead of showing nothing', async () => {
  assert.equal((await getYearDataset('us', 1850)).isSingleYear, false);
  assert.equal(getDataset('nowhere').id, 'us');
});

test('conception is 266 days before the birthday, across the new year', () => {
  assert.equal(getConceptionWindow(1, 1), 'April 10');
  assert.equal(getConceptionWindow(9, 24), 'January 1');
});
