import verifySnapshots from '../scripts/verify-hans-snapshots.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import audit from '../docs/HANS_SOURCE_AUDIT.json' with { type: 'json' };
import source from '../docs/HANS_V0400_SOURCE.json' with { type: 'json' };
import balance from '../public/data/balance.json' with { type: 'json' };
import balanceDoc from '../docs/HANS_BALANCE_RELEASES.json' with { type: 'json' };
import cardSets from '../src/data/hans-card-sets.json' with { type: 'json' };
import v0400 from '../src/data/hans-v0400.json' with { type: 'json' };
import skills from '../public/data/skills.json' with { type: 'json' };
import talents from '../public/data/talents.json' with { type: 'json' };
import catalog from '../public/data/catalog.json' with { type: 'json' };
import wikiUpdates from '../src/data/wiki-updates.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { cardAbilityText, splitSetText, setTierLines } from '../src/card-abilities.ts';
import { catalogCardVariants } from '../src/card-ranking.ts';
import { addRaidSources } from '../src/raids.ts';
import { cardScore, gsRepresentativeJob } from '../src/laps.ts';
import { findLookupResults } from '../src/site-lookup.ts';

const readText = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('V0.40.0 來源鏈、雜湊與公告同步完整', () => {
  const cur = audit.mechanicsLatest;
  for (const key of ['version', 'main', 'soul', 'manifest', 'news']) {
    assert.deepEqual(cur[key], source[key]);
  }
  assert.equal(cur.version, '0.40.0');
  assert.equal(cur.previous.version, '0.39.0');
  assert.equal(cur.previous.previous.version, '0.38.0');

  assert.deepEqual(cur.clientInput.rc6b, {maxAccepted: 0.12, invalidFallback: 0});
  assert.equal(cur.directory, source.directory);
  assert.equal(cur.newsStatus, 'snapshot-verified');
  assert.equal(cur.diffReportStatus, 'unverified');
});

test('新版官方公告與元旦活動保留原文，舊版 28 條保留', () => {
  assert.equal(balance.releases[0].version, source.version);
  assert.equal(balance.releases[0].notes.length, source.notes);
  assert.equal(balance.releases[1].notes.length, 28);
  assert.match(balance.releases[0].notes.join(' '),/戰士減傷 10%.*法師傷害 \+8%.*弓手爆擊 \+6%.*盜賊跑速 \+10%/);
  assert.match(balance.releases[0].notes.join(' '),/永久加速坐騎.*150,000.*24 小時 3,000/);
  assert.match(balance.releases[0].notes.join(' '),/每週里程碑最多 200 遠征勳章/);
  assert.equal(balance.checkedAt, balanceDoc.checkedAt);
  assert.deepEqual(balance.releases[0], balanceDoc.releases[0]);
});

const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
test('技能與天賦增量雜湊', () => {
  const {skills: s, talents: t} = audit.mechanicsLatest.increments;
  assert.equal(sha([skills.jobs,skills.skills]), '7a410d471f14e7ec494314c5489081a20ef2d7f3781561bbfabbd160746803fa');
  assert.equal(s.after, sha([skills.jobs,skills.skills]));
  assert.equal(s.description, skills.skills.find(x=>x.id==='feint_bomb').description);
  assert.equal(t.after, sha(talents.jobs));
  const jobs = structuredClone(talents.jobs);
  const node = jobs.find(j=>j.job==='shadow_chaser').branches.flatMap(b=>b.talents).find(n=>n.id==='shadow_chaser.1.s2a1');
  assert.equal(node.notes.pop(), t.note);
  assert.equal(sha(jobs), 'a2e539100a37c347e74dc0795dc0cc971aaeeaa9f01174090b36c829f9a76aea');
  assert.equal(sha(jobs), t.before);
});

test('V0.40.0 莫洛克化身・憤怒卡片（#4690）22 階受擊判定規則完整', () => {
  const rows = cardSets.special['4690'];
  assert.equal(Array.isArray(rows), true);
  assert.equal(rows.length, 22);
  assert.equal(sha(rows), '89f83c798437d975396b7425656cf046d536aa3376dc4a650610c7a3c27a7674');
  const original = structuredClone(cardSets.special);
  original['4690'] = rows.map(row => row
    .replace('變身 6 秒','進入憤怒形態 6 秒')
    .replace(/。閃避、.*$/, '（冷卻 35 秒）'));
  assert.equal(sha(original), '05275eb042fd1ebf92947d53ba098b73b198e7346d001d8f4dd6d0f3c248093e');
  for (const row of rows) {
    assert.match(row, /【憤怒化身】受擊 15 次後變身 6 秒/);
    assert.match(row, /閃避、自動防禦格擋、守護之牆擋下、無敵時的攻擊不算/);
    assert.match(row, /被護盾吸收的攻擊會算/);
    assert.match(row, /變身後 35 秒冷卻中不累計，冷卻結束才重新計算/);
  }
  assert.match(cardAbilityText(4690, 1) || '', /被護盾吸收的攻擊會算/);
  assert.match(cardAbilityText(4690, 22) || '', /35 秒冷卻中不累計/);
});

test('V0.40.0 遠征王印（S18）規則與開放狀態', () => {
  const s18 = cardSets.sets.find((s) => s.id === 'S18');
  assert.ok(s18, 'Missing S18 set');
  assert.deepEqual(s18.tiers,[2,4,6]);
  const lines = setTierLines(splitSetText(s18.text).effect);
  assert.equal(lines.length,3);
  const b6 = lines[2];
  assert.match(b6,/^6 件：/);
  for (const key of ['red6','red6b','drop6','share']) assert.deepEqual(s18.params[key],v0400.raidSets.s18[key]);
  assert.match(b6, /受到的所有傷害 −6%，再 −7%/);
  assert.match(b6, /額外 6%～7\.5% 機率多得一件王裝備/);
  assert.match(b6, /王卡機率 \+10%/);

  assert.equal(v0400.raidSets.s18.red6, 0.06);
  assert.equal(v0400.raidSets.s18.red6b, 0.07);

  assert.deepEqual(v0400.raidSets.s18.drop6, { gear: 0.1, card: 0.1 });
  assert.deepEqual(v0400.raidSets.s18.share, [0.6, 0.75]);
  for (const id of ['S18','S19']) assert.match(cardSets.sets.find(s=>s.id===id).text,/實際開放尚待確認/);
  assert.doesNotMatch(JSON.stringify(v0400),/rset|card2|rc6b|red6bCap/);
});

test('V0.40.0 副本變體來源', () => {
  const withRaids = addRaidSources(catalog);
  const rules = withRaids.lapRules;
  const expanded = catalogCardVariants(withRaids.cards, rules);
  const allRaidVariants = expanded.filter((c) => c.raidVariant);
  assert.equal(allRaidVariants.filter((c) => c.sources[0].verificationState === 'official').length, 15 * 7 + 2);
  assert.equal(allRaidVariants.filter((c) => c.sources[0].verificationState === 'candidate').length, 3 * 7 - 2);
  for(const id of [4604,4605]){
    const card=withRaids.cards.find(c=>c.id===id);
    assert.deepEqual(card.sources[0].announcementEvidence,{file:source.news.file,hash:source.news.sha256,kind:'hans-official-news',key:'V0.40.0:raid-drop:'+id});
    assert.ok(allRaidVariants.filter(c=>c.id%rules.cardStep===id&&c.raidDifficulty).every(c=>c.sources[0].verificationState==='candidate'));
  }

});

test('V0.40.0 三系 GS', () => {
  const {cards,lapRules: rules} = addRaidSources(catalog);
  const expanded = catalogCardVariants(cards,rules);
  const expectedRaidGs = { 4604: 145, 4605: 147, 4608: 84 };
  for (const [idStr, expected] of Object.entries(expectedRaidGs)) {
    const id = Number(idStr);
    const raidCard = expanded.find((c) => c.id === 6000000 + id);
    assert.ok(raidCard, 'Missing raid variant ' + id);
    for (const scaling of ['melee', 'magic', 'ranged']) {
      const job = gsRepresentativeJob(rules, scaling);
      assert.equal(cardScore(raidCard, rules, 1, job), expected, `${id} ${scaling} GS`);
    }
  }
});

test('V0.40.0 假爆彈（feint_bomb）與 Second Decoy 天賦說明更新且保留原數值', () => {
  const skill = skills.skills.find((s) => s.id === 'feint_bomb');
  assert.ok(skill, 'Missing feint_bomb skill');
  assert.match(skill.description, /範圍內傷害都一樣、外圍不減/);
  assert.match(skill.description, /多個分身同時爆炸，重疊處會被炸 2～3 次/);

  const sc = talents.jobs.find(j=>j.job==='shadow_chaser');
  const secondDecoy = sc.branches.flatMap((b) => b.talents).find((n) => n.id === 'shadow_chaser.1.s2a1');
  assert.ok(secondDecoy, 'Missing shadow_chaser s2a1 talent');
  assert.match(secondDecoy.notes.join(''), /範圍重疊的地方會被炸到不只一次/);
});

test('V0.40.0 系統資料、8 件武器時裝、UI 路由與公開紀錄檢查', () => {
  assert.equal(v0400.weaponCostumes.totalBefore, 61);
  assert.equal(v0400.weaponCostumes.totalAfter, 69);
  assert.equal(v0400.weaponCostumes.added.length, 8);
  assert.deepEqual(
    v0400.weaponCostumes.added.map((w) => w.id),
    [7000001, 7000002, 7000003, 7000004, 7000005, 7000006, 7000007, 7400001],
  );
  assert.equal(v0400.mercenaryBuffs.clientCap, 0.15);
  assert.equal(v0400.mercenaryBuffs.classes.length, 4);
  assert.deepEqual(v0400.raidDeathLimit.options, ['不限', 3, 5, 10]);
  assert.equal(v0400.endlessTower.weeklyMedalsMax, 200);
  assert.deepEqual(v0400.mercenaryBuffs.classes.map(c=>c.officialPercent),[10,8,6,10]);
  assert.match(v0400.endlessTower.weeklyReset,/本週未領取的週獎勵重置即失效.*本週欠獎.*本週補領.*一次性獎勵不會過期.*一次性欠獎永不過期.*等額度重置再領/);
  assert.match(v0400.endlessTower.medalRule,/塔幣週上限.*一般週上限.*副本通關額度.*綁定遠征刻印.*零頭.*若確認仍領取.*不補發.*照給.*已領/);
  assert.deepEqual(v0400.mercenaryBuffs.classes.map(c=>c.referenceEffect),['減少受到的傷害','提高傷害','提高暴擊率','提高步行速度']);
  assert.equal(v0400.endlessTower.towerCoinCarryOver, true);
  assert.match(v0400.permanentMount.note,/150,000.*3,000.*24 小時.*14 天.*舊租約到期時間不變/);
  assert.doesNotMatch(v0400.permanentMount.note,/48 小時|待確認/);
  assert.match(v0400.hellEssence.rules,/兌換裝可升階.*倉庫.*取出.*不改變詞綴種類.*尚未開放/);
  assert.equal(v0400.hellEssence.sources.filter(x=>x.includes('待確認')).length,2);
  assert.match(v0400.gachaPity.rule,/沒有大獎清單.*不提供.*已擁有.*不能再選/);
  assert.match(v0400.gachaPity.backMvpCardNote,/額外取得的王卡張數.*未設定時不顯示/);
  assert.equal(v0400.hellEssence.itemId, 7543);
  assert.match(v0400.gachaPity.thresholdNote, /由伺服器設定/);

  assert.match(v0400.compactDrops.requires,/精簡掉落顯示.*寶箱、傳說也精簡/);
  assert.match(v0400.endlessTower.mailNote,/退回.*已扣幣.*再送一次.*不重複扣幣/);
});

test('V0.40.0 路由與全站搜尋', () => {
  assert.ok(readText('src/main.tsx').includes("'#v0400'"));
  assert.ok(readText('src/game-notes.tsx').includes('id="v0400"'));
  for (const kw of ['烈陽神盔','太陽神頭盔','5353','Second Decoy','遠征精英','S18','S19','分池保底','轉換性別','貓咪拳套・三花','V0.40.0', '傭兵出戰加成', '個人死亡上限', '塔幣商店', '地獄精華', '永久坐騎', '裝備組合', '雷神拳']) {
    const hits = findLookupResults([],kw,'route');
    assert.ok(hits.some((h) => h.href === '?page=events#v0400'), 'site-lookup missing #v0400 for ' + kw);
  }

});

test('V0.40.0 公開更新紀錄', () => {
  assert.equal(wikiUpdates[0].date, '2027-01-01');
  assert.match(wikiUpdates[0].title, /V0\.40\.0/);
  const changelog = readText('CHANGELOG.md');
  assert.match(changelog, /^# Changelog\r?\n\r?\n## 2027-01-01/);
  for (const rel of ['CHANGELOG.md', 'src/data/wiki-updates.json', 'src/data/hans-v0400.json', 'src/game-notes.tsx']) {
    // 套裝圖鑑既有的完整站內網址。
    const txt = readText(rel).replaceAll('?page=combat&codex=1#newsys', '');
    assert.doesNotMatch(txt, /OpenChatX|小豆|Gemini|Claude|Codex|Antigravity|hckClient/i, rel + ' contains forbidden private/AI/anti-cheat token');
  }
});

test('V0.40.0 英雄時裝更名與公告限制',()=>{
  const {before,after,id}=v0400.otherNotes.heroHelmetRename;
  assert.equal(id,5353);
  assert.equal(JSON.parse(readText('src/data/hans-hero.json')).tiers.find(t=>t.costume?.id===id).costume.name,after);
  assert.equal(JSON.parse(readText('src/data/hans-cosmetics.json')).bossAchievements.find(r=>r.itemId===5022).itemName,before);
  assert.match(readText('src/game-notes.tsx'),/2027\/1\/1 官方公告與同版公開客戶端資料/);
});

test('公告、技能與歷史快照分別驗證，拒絕 dates 或 payload 混用',()=>{
  assert.equal(verifySnapshots(audit,skills,balance).version,'0.28.31');
  assert.throws(()=>verifySnapshots(audit,skills,{...balance,checkedAt:'2026-12-30'}));
  assert.throws(()=>verifySnapshots(audit,{...skills,reviewedAt:'2026-12-30'},balance));
  assert.throws(()=>verifySnapshots(audit,{...skills,jobs:skills.jobs.slice(1)},balance));
  const copy=structuredClone(audit);
  copy.skillHistory.at(-2).sha256=source.soul.sha256;
  assert.throws(()=>verifySnapshots(copy,skills,balance));
});
