import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import catalog from '../public/data/catalog.json' with { type: 'json' };
import releases from '../public/data/balance.json' with { type: 'json' };
import audit from '../docs/HANS_SOURCE_AUDIT.json' with { type: 'json' };
import source from '../docs/HANS_V0390_SOURCE.json' with { type: 'json' };
import v0390 from '../src/data/hans-v0390.json' with { type: 'json' };
import v0260 from '../src/data/hans-v0260.json' with { type: 'json' };
import raids from '../src/data/hans-raids.json' with { type: 'json' };
import { chapter4CardClass } from '../src/chapter4-live.ts';
import { cardMultiplier, cardScore, plusCardScore, gsRepresentativeJob } from '../src/laps.ts';
import { RAID_GS_RULES, plusLimit, plusMultiplier } from '../src/card-gs-rules.ts';
import { levelMultiplier, fusionTier } from '../src/card-fusion.ts';
import { cardAbilityText, cardSetsOf, chapterSets, isRaidCardSet, resolveSetMemberCard } from '../src/card-abilities.ts';
import { catalogCardVariants } from '../src/card-ranking.ts';
import { addRaidSources } from '../src/raids.ts';
import { entryMatches, matchedEffect } from '../src/search.ts';
import { findLookupResults } from '../src/site-lookup.ts';

const readText = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('V0.39.0 來源鏈、公告與轉蛋／極限挑戰資料完整', () => {
  const at = releases.releases.findIndex(r => r.version === '0.39.0');
 assert.ok(at >= 0);
 let cur = audit.mechanicsLatest;
 while (cur && cur.version !== '0.39.0') cur = cur.previous;
  for (const key of ['version', 'main', 'soul', 'manifest']) assert.deepEqual(cur[key], source[key]);
  assert.equal(cur.previous.version, '0.38.0');
  const rel0390 = releases.releases[at];
  const rel0380 = releases.releases[at+1];
  assert.equal(rel0380.version, '0.38.0');
  assert.equal(rel0380.notes.length, source.previousNotes);
  assert.match(rel0390.notes.join(''), /轉蛋分池.*背飾大獎.*極限挑戰.*15,000/);

  assert.equal(v0260.gacha.tokenWeeklyCap, 15000);
  assert.equal(v0390.gacha.tokenWeeklyCap, 15000);
  assert.equal(v0390.gacha.backCostumeTotal, 39);
  assert.equal(v0390.gacha.backGrandPrizes.length, 4);
  assert.deepEqual(v0390.extremeChallenge.tiers, [1, 10, 30, 100]);
  assert.match(v0390.heroNonStackNote, /跟原卡不疊加/);
});

test('V0.39.0 3 張新副本卡（4604/4605/4608）資料、特技、套卡、候選來源與三系 GS 一致', () => {
  const withRaids = addRaidSources(catalog);
  const rules = withRaids.lapRules;
  const expanded = catalogCardVariants(withRaids.cards, rules);
  const expectedRaidGs = { 4604: 145, 4605: 147, 4608: 84 };
  for (const [idStr, raidId] of Object.entries(source.raidCardRaids)) {
    const id = Number(idStr);
    const base = withRaids.cards.find((c) => c.id === id);
    assert.ok(base && base.raid, 'Missing base raid card ' + id);
    assert.ok(RAID_GS_RULES[id], 'Missing RAID_GS_RULES for ' + id);
    assert.equal(RAID_GS_RULES[id].coefficient, 3.5);
    const raid = raids.raids.find((r) => r.id === raidId);
    assert.ok(raid.cards.includes(id), raidId + ' missing card ' + id);

    // High-01 回歸：addRaidSources 與高難度變體不得將候選來源覆寫為 official 或舊版證據
    const baseSrc = base.sources.find((s) => s.sourceType === 'raid');
    assert.equal(baseSrc.verificationState, id===4608?'candidate':'official', id + ' source status');
    assert.equal(baseSrc.raidId, raidId);
    assert.equal(baseSrc.evidence.hash, source.main.sha256);

    const raidVariants = expanded.filter((c) => c.raidVariant && c.id % rules.cardStep === id);
    assert.equal(raidVariants.length, 7);
    for (const v of raidVariants) {
      assert.equal(v.sources[0].verificationState, id===4608||v.raidDifficulty?'candidate':'official', v.id + ' source status');
      assert.equal(v.sources[0].evidence.hash, source.main.sha256);
      if (v.raidDifficulty) assert.match(v.sources[0].detail, id===4608?/預覽.*以遊戲內為準/:/公告確認.*個別難度、機率與兌換條件尚未確認/);
    }

    const raidCard = expanded.find((c) => c.id === 6000000 + id);
    assert.ok(raidCard && raidCard.raidVariant, 'Missing expanded raid variant for ' + id);
    for (const scaling of ['melee', 'magic', 'ranged']) {
      const job = gsRepresentativeJob(rules, scaling);
      const gs = cardScore(raidCard, rules, 1, job);
      assert.equal(gs, expectedRaidGs[id], id + ' ' + scaling);
    }
  }

  assert.match(cardAbilityText(4604, 7) || '', /【闇影步】.*移動速度 \+15%/);
  assert.match(cardAbilityText(4605, 7) || '', /【蠅翼護幕】.*-48%/);
  assert.match(cardAbilityText(4605, 22) || '', /【蠅翼護幕】.*-50%/);

  // High-01 複審回歸：既有 15 張維持 official；V0.40.0 公告確認兩張，#4608 仍 candidate
  const allRaidVariants = expanded.filter((c) => c.raidVariant);
  assert.equal(allRaidVariants.filter((c) => c.sources[0].verificationState === 'official').length, 15 * 7 + 2);
  assert.equal(allRaidVariants.filter((c) => c.sources[0].verificationState === 'candidate').length, 3 * 7 - 2);

  // Medium-02 複審回歸：普通 4143 不算 S18 遠征王印，只有副本變體 6004143 才算
  const c4143Normal = expanded.find((c) => c.id === 4143);
  const c4143Raid = expanded.find((c) => c.id === 6004143);
  assert.equal(entryMatches(c4143Normal, '遠征王印', 'all'), false);
  assert.equal(entryMatches(c4143Raid, '遠征王印', 'all'), true);
  assert.equal(cardSetsOf(4143, false).some((s) => s.id === 'S18'), false);
  assert.equal(cardSetsOf(4143, true).some((s) => s.id === 'S18'), true);

  // Medium-02／Medium-03 回歸：搜尋與特技篩選依副本難度與 ＋N 使用對應等級數值，與詳情一致
  const c4605Normal = expanded.find((c) => c.id === 6004605);
  const c4605Nightmare = expanded.find((c) => c.id === 30004605);
  assert.equal(entryMatches(c4605Normal, '蠅翼護幕 -48%', 'all'), true);
  assert.equal(entryMatches(c4605Normal, '蠅翼護幕 -30%', 'all'), false);
  assert.match(matchedEffect(c4605Normal, '', 'special', 0) || '', /-48%/);
  assert.match(matchedEffect(c4605Normal, '', 'special', 1) || '', /-50%/);
  assert.equal(entryMatches(c4605Nightmare, '蠅翼護幕 -50%', 'all'), true);
  assert.match(matchedEffect(c4605Nightmare, '', 'special', 0) || '', /-50%/);

  // Medium-01 回歸：套裝頁使用變體 Map 時 S18/S19 所有成員都能解析到真實卡名與副本 ID
  const variantMap = new Map(expanded.map((c) => [c.id, c]));
  for (const setId of ['S18', 'S19']) {
    const set = chapterSets.find((s) => s.id === setId);
    assert.ok(set && isRaidCardSet(set.id));
    for (const memberId of set.members) {
      const resolved = resolveSetMemberCard(variantMap, memberId, true);
      assert.ok(resolved && resolved.name && !resolved.name.startsWith('卡片 #'), setId + ' missing member ' + memberId);
      assert.equal(resolved.id, 6000000 + memberId, setId + ' member ' + memberId + ' should resolve to raid variant');
    }
  }
  assert.ok(cardSetsOf(4604).some((s) => s.id === 'S18'));
  assert.ok(cardSetsOf(4608).some((s) => s.id === 'S19'));
});

test('V0.39.0 7 張王域新卡（尚未開放）分類、倍率與三系 GS 一致', () => {
  const rules = catalog.lapRules;
  const expectedClass = {
    4425: 'bd1_mvp',
    4451: 'bd1_mvp',
    4507: 'bd1_mvp',
    4574: 'bd1_mini',
    4575: 'bd1_mini',
    4576: 'bd1_mvp',
    4580: 'bd1_mvp',
  };
  for (const [idStr, cls] of Object.entries(expectedClass)) {
    const id = Number(idStr);
    const card = catalog.cards.find((c) => c.id === id);
    assert.ok(card, 'Missing boss-domain card ' + id);
    assert.match(card.name, /・王域$/);
    assert.equal(card.sources[0].label, '王域（尚未開放）');
    assert.equal(chapter4CardClass(id), cls);
    assert.ok(cardMultiplier(card, rules, 1) > 4);
    for (const scaling of ['melee', 'magic', 'ranged']) {
      const job = gsRepresentativeJob(rules, scaling);
      let prev = 0;
      for (let lap = 1; lap <= 6; lap++) {
        const score = cardScore(card, rules, lap, job);
        assert.ok(Number.isFinite(score) && score >= prev, id + ' lap ' + lap);
        prev = score;
      }
      for (let p = 0; p <= plusLimit(id); p++) {
        assert.equal(plusMultiplier(id, p), levelMultiplier(fusionTier(card), p, id));
        if (p) {
          const score = plusCardScore(card, rules, p, job);
          assert.ok(Number.isFinite(score) && score >= prev, id + ' plus ' + p);
          prev = score;
        }
      }
    }
  }
});

test('V0.39.0 活動頁主題卡與站內搜尋路由正確', () => {
  const gameNotes = readText('src/game-notes.tsx');
  assert.ok(gameNotes.includes('id="v0390"') && gameNotes.includes('極限挑戰（難度階）') && gameNotes.includes('v0390.raidSetsPaused'));
  for (const q of ['轉蛋分池', '背飾大獎', '極限挑戰', '15000', '王域']) {
    const hrefs = findLookupResults([], q, 'route').map((r) => r.href);
    assert.ok(hrefs.includes('?page=events#v0390'), 'Missing #v0390 lookup for ' + q);
  }
});
