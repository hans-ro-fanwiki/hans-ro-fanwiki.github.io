import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cardScore} from '../src/laps.ts';
import {setBonusLines,summarizeSetBonuses} from '../src/gear-sets.ts';
import {hasConfirmedAcquisition} from '../src/acquisition.ts';

const readJson = (rel) => JSON.parse(readFileSync(new URL('../' + rel, import.meta.url), 'utf8'));
const catalog = readJson('public/data/catalog.json');
const bd1 = readJson('src/data/hans-bd1.json');
const bd1Source = readJson('docs/HANS_BD1_SOURCE.json');
const cardSets = readJson('src/data/hans-card-sets.json');
const gearSets = readJson('src/data/hans-gear-sets.json');
const cardModel = readJson('src/data/hans-card-model.json');
const cardAbilities = readJson('src/data/hans-card-abilities.json');

test('BD1 catalog counts and stage invariants match source manifest', () => {
  const bd1Stages = catalog.stages.filter((s) => s.chapter === 60);
  assert.equal(bd1Stages.length, 13);
  assert.deepEqual(bd1Stages.map((s) => s.id), bd1Source.stageIds);
  for (const stage of bd1Stages) {
    assert.equal(stage.open, true, stage.id);
    assert.equal(stage.planned, false, stage.id);
    assert.deepEqual(stage.lapTiers, [10, 10, 10, 10, 10, 10], stage.id);
    assert.deepEqual(stage.lapGS, [17000, 17700, 18400, 19100, 19900, 20700], stage.id);
  }
  assert.equal(bd1.regions.length, 5);
  assert.equal(bd1.keys.length, 5);
  assert.equal(bd1.hiddenBosses.length, 5);
  for (const hb of bd1.hiddenBosses) {
    assert.equal(hb.at, 480, hb.id);
    assert.equal(hb.chance, 0.1, hb.id);
    assert.equal(hb.pity, 60, hb.id);
    assert.ok(catalog.cards.some((c) => c.id === hb.cardId), 'missing hidden card ' + hb.cardId);
  }
});

test('BD1 monsters, cards, and items are registered with verified evidence hashes', () => {
  const monsterIds = new Set(catalog.monsters.map((m) => m.id));
  for (const id of bd1Source.monsterIds) assert.ok(monsterIds.has(id), 'missing monster ' + id);
  const cardById = new Map(catalog.cards.map((c) => [c.id, c]));
  assert.equal(bd1Source.cardIds.length, 75);
  for (const id of bd1Source.cardIds) {
    const card = cardById.get(id);
    assert.ok(card, 'missing card ' + id);
    assert.ok(card.sources.some((s) => s.evidence?.hash === bd1Source.soul.sha256), 'bad card evidence ' + id);
    assert.ok(card.sources.every((s) => typeof s.detail === 'string' && s.detail.length > 0), 'missing card detail ' + id);
  }
  const itemIds = new Set(catalog.items.map((i) => i.id));
  assert.equal(bd1Source.itemIds.length, 54);
  for (const id of bd1Source.itemIds) assert.ok(itemIds.has(id), 'missing item ' + id);
});

test('BD1 exclusive items expose ids and official image references', () => {
  assert.equal(bd1.itemIds.length, 54);
  assert.deepEqual(bd1.itemIds, bd1Source.itemIds);
  assert.ok(bd1.itemIds.includes(19295), 'world boss headgear must be listed');
  const itemById = new Map(catalog.items.map((i) => [i.id, i]));
  for (const id of bd1.itemIds) {
    const item = itemById.get(id);
    assert.ok(item, 'missing item ' + id);
    assert.ok(hasConfirmedAcquisition(item), 'unconfirmed acquisition ' + id);
    for (const field of ['image', 'icon']) {
      const ref = item[field];
      assert.ok(ref, 'missing ' + field + ' ' + id);
      assert.equal(ref.assetId, String(id));
      assert.match(ref.officialPath, /^items\/\d+(?:_art)?\.png$/, field + ' ' + id);
      assert.equal(ref.rights, 'not-cleared');
      assert.equal(ref.renderAllowed, false);
    }
  }
});

test('BD1 element forge exposes 10 stones and 23 fixed-element weapons', () => {
  assert.equal(bd1.eleForge.stones.length, 10);
  const regionIds = new Set(bd1.regions.map((r) => r.id));
  for (const stone of bd1.eleForge.stones) {
    assert.ok(regionIds.has(stone.region), 'unknown stone region ' + stone.id);
    assert.ok(stone.name && stone.elementName, 'missing stone labels ' + stone.id);
  }
  assert.equal(bd1.eleForge.fixedWeapons.length, 23);
  for (const weapon of bd1.eleForge.fixedWeapons) {
    assert.ok(Number.isInteger(weapon.id) && weapon.element && weapon.elementName, JSON.stringify(weapon));
  }
  assert.equal(bd1.worldBossLostDragon.id, 'giant_lost_dragon');
  assert.equal(bd1.worldBossLostDragon.headgear.id, 19295);
});

test('BD1 element chart exports the full 10×10×4 table', () => {
  const chart = bd1.eleChart;
  assert.equal(chart.elements.length, 10);
  assert.equal(chart.names.length, 10);
  assert.equal(chart.table.length, 400);
  assert.ok(chart.table.every((v) => Number.isFinite(v) && v >= 0));
  assert.deepEqual(chart.elements, bd1.eleForge.elements.map((e) => e.id));
  const rate = (atk, def, lv) => chart.table[(chart.names.indexOf(atk) * 10 + chart.names.indexOf(def)) * 4 + lv - 1];
  assert.equal(rate('火', '地', 1), 1.5);
  assert.equal(rate('聖', '暗', 4), 2);
  assert.equal(rate('無', '念', 3), 0);
});

test('BD1 card sets, gear sets, abilities, and GS calculations stay consistent', () => {
  const newCardSets = cardSets.sets.filter((s) => Number(s.id.slice(1)) >= 9);
  assert.equal(newCardSets.length, 9);
  for (const set of newCardSets) {
    assert.ok(set.members.every((id) => catalog.cards.some((c) => c.id === id)), set.id);
  }
  const boundlessGearSets = gearSets.sets.filter((s) => s.boundless);
  assert.deepEqual(
    boundlessGearSets.map((s) => s.id),
    ['south_sea', 'b1_lava', 'b1_marsh', 'b1_relic', 'b1_phantom'],
  );
  for (const set of boundlessGearSets) assert.equal(set.needT11, true, set.id);

  const bd1Multipliers = cardModel.bd1?.multipliers || {};
  for (const grade of ['bd1_normal', 'bd1_mini', 'bd1_mvp', 'bd1_hidden']) {
    assert.ok(Array.isArray(bd1Multipliers[grade]) && bd1Multipliers[grade].length > 0, 'missing card grade ' + grade);
  }
  let positiveGsCount = 0;
  for (const id of bd1Source.cardIds) {
    const card = catalog.cards.find((c) => c.id === id);
    const gs = cardScore(card, catalog.lapRules, 1, 'swordsman');
    assert.ok(gs === null || (Number.isFinite(gs) && gs >= 0), 'invalid GS for card ' + id + ': ' + gs);
    if (typeof gs === 'number' && gs > 0) positiveGsCount++;
  }
  assert.ok(positiveGsCount >= 70, 'expected >= 70 BD1 cards with positive GS, got ' + positiveGsCount);
  assert.equal(Object.keys(cardAbilities).length, 140);

  // Verify full gear-set special effects & decimal percentage summary merging.
  const phantom = gearSets.sets.find((s) => s.id === 'b1_phantom');
  const phantomLines = setBonusLines(phantom);
  assert.deepEqual(phantomLines.map((r) => r.pieces), [2, 3, 4]);
  assert.match(phantomLines[0].text, /技能冷卻 −5%/);
  assert.match(phantomLines[1].text, /念屬性/);
  assert.match(phantomLines[2].text, /時間超越/);
  const southSea = gearSets.sets.find((s) => s.id === 'south_sea');
  assert.match(summarizeSetBonuses(southSea.bonuses), /頭目 \+33%/);
});

test('BD1 enhanced preview, gear set eligibility, labels, and lookup shortcuts', async () => {
  const diff = await import('../src/equipment-difficulty.ts');
  const {tierLabel} = await import('../src/gear-sets.ts');
  const {findLookupResults} = await import('../src/site-lookup.ts');
  const preview = diff.BOUNDLESS_ENHANCED_PREVIEW;
  assert.equal(diff.gearVersionKey(preview), 'bd1:10:6');
  assert.equal(diff.gearVersionLabel(preview), 'T10・無際（精良品）');
  assert.equal(diff.gearVersionSuffix(preview), '・T10・無際');
  assert.equal(diff.gearEffectiveTier(preview), 11);
  assert.equal(diff.gearDifficultyMultiplier(preview), 1.08);
  assert.ok(bd1.stageIds.every(diff.isBoundlessStage));
  const southSea = gearSets.sets.find((s) => s.id === 'south_sea');
  const sand = gearSets.sets.find((s) => s.id === 'sand_dynasty');
  const piece = southSea.pieces[0][0].id;
  assert.equal(diff.gearSetPieceEligible(southSea, piece, preview), true);
  assert.equal(diff.gearSetPieceEligible(southSea, piece, diff.CHAPTER5_ENHANCED_PREVIEW), false);
  assert.equal(diff.gearSetPieceEligible(southSea, piece, {tier: 10, raid: false}), false);
  assert.equal(diff.gearSetPieceEligible(sand, sand.pieces[0][0].id, preview), false);
  assert.equal(tierLabel(southSea), '限 T10・無際');
  assert.equal(tierLabel(sand), '限 T10・第五章／英雄');
  const hrefs = (q) => findLookupResults([], q, 'route').map((r) => r.href);
  assert.ok(hrefs('無際篇章').includes('?page=stages&ch=60#boundless-summary'));
  for (const region of bd1.regions) assert.ok(hrefs(region.name).includes('?page=stages&ch=60#boundless-summary'), region.name);
  assert.ok(hrefs('屬性鍛造').includes('?page=stages&ch=60#element-forge'));
  assert.ok(hrefs('屬性石').includes('?page=stages&ch=60#element-forge'));
  for (const q of ['屬性剋制', '屬性相剋', '屬性表']) assert.ok(hrefs(q).includes('?page=stages&ch=60#element-chart'), q);
  for (const q of ['轉屬', '屬性轉換器', '忽克連']) assert.ok(hrefs(q).includes('?page=stages&ch=60#element-forge'), q);
  assert.ok(hrefs('失落之龍').includes('?page=events#world-boss-lost-dragon'));
  assert.ok(hrefs('黃龍天翼').includes('?page=events#world-boss-lost-dragon'));
  assert.ok(hrefs('南海秘境套裝').includes('?page=sets'));
});
