import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gearDifficultyMultiplier, HELL5_MULTIPLIER, raidGearOption } from '../src/equipment-difficulty.ts';
import { RAID_DIFFICULTIES } from '../src/raid-difficulties.ts';
import { equipmentBaseValues } from '../src/equipment-stats.ts';
import { equipmentBaseGs } from '../src/equipment-gs.ts';
import { findLookupResults } from '../src/site-lookup.ts';

const readJson = (rel) => JSON.parse(readFileSync(new URL('../' + rel, import.meta.url), 'utf8'));
const readText = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

const source = readJson('docs/HANS_V0370_SOURCE.json');
const v0370 = readJson('src/data/hans-v0370.json');
const bd1 = readJson('src/data/hans-bd1.json');
const raids = readJson('src/data/hans-raids.json');
const audit = readJson('docs/HANS_SOURCE_AUDIT.json');
const balance = readJson('public/data/balance.json');
const catalog = readJson('public/data/catalog.json');

test('V0.37.0 metadata, wardrobe breakdown, and Hell V multipliers match source', () => {
  assert.equal(v0370.version, source.version);
  assert.equal(v0370.date, source.date);
  assert.equal(v0370.neutralFallback.enabled, true);
  assert.equal(v0370.wardrobe.total, 61);
  assert.equal(v0370.wardrobe.byType.length, 13);
  assert.equal(
    v0370.wardrobe.byType.reduce((sum, entry) => sum + entry.count, 0),
    61
  );
  assert.equal(v0370.itemSource.kindCount, 18);
  assert.deepEqual(v0370.hell5Multipliers.hell5, { before: 1.36, after: 1.65 });
  assert.deepEqual(v0370.hell5Multipliers.t11Hell5, { before: 1.64, after: 1.94 });
  assert.deepEqual(v0370.hell5Multipliers.gachaT11, { before: 1.96, after: 2.44 });
});

test('V0.37.0 Hell V equipment preview uses 1.65 multiplier while Hell IV stays 1.13', () => {
  const hell4 = raidGearOption(10, 5);
  const hell5 = raidGearOption(10, 6);
  assert.equal(HELL5_MULTIPLIER, 1.65);
  assert.equal(gearDifficultyMultiplier(hell4), 1.13);
  assert.equal(gearDifficultyMultiplier(hell5), 1.65);
  const diff4 = RAID_DIFFICULTIES.find((d) => d.id === 5);
  const diff5 = RAID_DIFFICULTIES.find((d) => d.id === 6);
  assert.deepEqual([diff4?.gearMultiplier, diff4?.affixMultiplier], [1.13, 2.3]);
  assert.deepEqual([diff5?.gearMultiplier, diff5?.affixMultiplier], [1.65, 2.3]);
  assert.ok(readText('src/main.tsx').includes('整件 ×{gearDifficultyMultiplier(option)}'));
  assert.ok(!readText('src/RaidRulesDrawer.tsx').includes("d.id === 6 ? ' 以上'"));

  const sample = catalog.items.find(
    (item) =>
      item.sources.some((s) => s.sourceType === 'raid') &&
      (() => {
        const b = equipmentBaseValues(item, hell4);
        return b && (b.atk > 0 || b.matk > 0 || b.def > 0);
      })()
  );
  assert.ok(sample);
  const stats4 = equipmentBaseValues(sample, hell4);
  const stats5 = equipmentBaseValues(sample, hell5);
  assert.ok(stats4 && stats5);
  assert.ok((stats5.atk || stats5.matk || stats5.def) > (stats4.atk || stats4.matk || stats4.def));
  const gs4 = equipmentBaseGs(sample, hell4);
  const gs5 = equipmentBaseGs(sample, hell5);
  assert.ok(gs4 && gs5 && Math.max(...Object.values(gs5.values)) > Math.max(...Object.values(gs4.values)));
});

test('V0.37.0 preserves Malaya base elements while adding 4-element hints and wind armor', () => {
  const malaya = bd1.regions.find((r) => r.id === 'b1_malaya');
  assert.ok(malaya);
  assert.deepEqual(malaya.elements, ['shadow', 'water']);
  assert.deepEqual(malaya.elementNames, ['暗', '水']);
  assert.deepEqual(malaya.hintElements, ['shadow', 'earth', 'wind', 'water']);
  assert.deepEqual(malaya.hintElementNames, ['暗', '地', '風', '水']);
  assert.deepEqual(malaya.armor[2], { ele: 'wind', card: 4098 });
  const notes = readText('src/boundless-notes.ts');
  assert.ok(notes.includes('暗／不死／風鎧甲'));
  const summary = readText('src/BoundlessSummary.tsx');
  assert.ok(summary.includes('V0.37.0 起') && summary.includes('原始 0%'));
});

test('V0.37.0 updates releases, source audit, raid rules, T11 panel, and site lookup', () => {
  let v0370Audit = audit.mechanicsLatest;
 while (v0370Audit && v0370Audit.version !== '0.37.0') v0370Audit = v0370Audit.previous;
  assert.equal(v0370Audit.version, '0.37.0');
  assert.equal(v0370Audit.main.sha256, source.main.sha256);
  assert.equal(v0370Audit.soul.sha256, source.soul.sha256);
  assert.equal(v0370Audit.manifest.sha256, source.manifest.sha256);
  const rel = balance.releases.find((r) => r.version === '0.37.0');
  assert.equal(rel.version, '0.37.0');
  assert.equal(rel.date, '2026-12-26');
  assert.equal(rel.notes.length, readJson('docs/HANS_V0380_SOURCE.json').previousNotes);
  assert.equal(rel.notes.length-source.notes, 4);
  assert.match(rel.notes.slice(-5).join(''),/地獄套裝.*圖鑑.*跳過確認.*衣帽間/);
  assert.ok(raids.difficultyRules.hell5.includes('×1.65') && raids.difficultyRules.hell5.includes('×1.94'));
  const gacha = readText('src/GachaT11Panel.tsx');
  assert.ok(gacha.includes('轉蛋可取得的兩種 T11') && gacha.includes('gachaT11.after') && gacha.includes('t11Hell5.after'));
  const gameNotes = readText('src/game-notes.tsx');
  assert.ok(gameNotes.includes('id="v0370"') && gameNotes.includes('衣帽間（武器時裝熔鑄）') && gameNotes.includes('下一場開始生效'));
  const lookup = findLookupResults([], '衣帽間', 'route').map((r) => r.href);
  assert.ok(lookup.includes('?page=events#v0370'));
});
