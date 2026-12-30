// V0.39.0 增量同步：3 張新副本卡（4604/4605/4608）與特技、7 張王域新卡（4425/4451/4507/4574/4575/4576/4580）、
// 副本套卡（S18/S19 暫關註記）、轉蛋分池與背飾能力、轉蛋代幣每週上限 15,000、極限挑戰、英雄卡不疊加規則與公告。
// 四檔驗證 SHA-256 完成後才以 TypeScript AST 靜態讀取，所有斷言通過才寫入；可重複執行且冪等。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0390_SOURCE.json');
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);

function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}

const [mainText, soulText, manifestText, newsText] = [source.main, source.soul, source.manifest, source.news].map(readVerified);
const main = inspect(mainText, source.main.file);
const soul = inspect(soulText, source.soul.file);
const manifest = JSON.parse(manifestText);
const news = JSON.parse(newsText).news;

function only(found, label) {
  assert.equal(found.length, 1, 'Expected single match for ' + label + ', got ' + found.length);
  return found[0];
}

function iife(client, fnName, index) {
  const found = [];
  (function visit(n) {
    if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
      const inner = n.expression.expression;
      if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) found.push(client.literal(n.arguments[index]));
    }
    ts.forEachChild(n, visit);
  })(client.ast);
  return only(found, fnName + '[' + index + ']');
}

function nested(client, ancestor, name) {
  const found = [];
  (function visit(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name && n.initializer) {
      found.push(client.literal(n.initializer));
    }
    ts.forEachChild(n, visit);
  })(ancestor ? client.declarations.get(ancestor) : client.ast);
  return only(found, (ancestor || 'root') + '.' + name);
}

// 1. 讀取關鍵資料表
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
assert.ok(['0.38.0', source.version].includes(audit.mechanicsLatest.version), 'Unexpected mechanicsLatest: ' + audit.mechanicsLatest.version);

const c4cMain = nested(main, 'RO_CARDFLOOR', 'C4C');
const c4kMain = nested(main, 'RO_CARDFLOOR', 'C4K');
const clMain = nested(main, 'RO_CARDFLOOR', 'CL');
const rbMain = nested(main, 'RO_CARDFLOOR', 'RB');
const c4cSoul = nested(soul, null, 'C4C');
const syPreview = iife(main, 'syClient', 4);
const dsCfg = iife(main, 'dsRuntime', 0);
const raidUi0 = iife(main, 'raidUi', 0);
const xlCfg = iife(main, 'xlRuntime', 0);
const gsCfg = iife(main, 'gsRuntime', 1);
const looksCfg = iife(main, 'looksClient', 1);
const heroText = iife(main, 'heroCt', 5);
const lktrText = (() => {
  const found = [];
  (function visit(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'T' && n.initializer) {
      try {
        const val = main.literal(n.initializer);
        if (val && typeof val === 'object' && Array.isArray(val.abil)) found.push(val);
      } catch {}
    }
    ts.forEachChild(n, visit);
  })(main.ast);
  return only(found, 'lktrClient.T');
})();

// 從 soul 讀取 aA 繁中卡名對照
const aAMap = {};
(function visit(n) {
  if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'aA' && n.initializer) {
    Object.assign(aAMap, soul.literal(n.initializer));
  }
  if (
    ts.isCallExpression(n) &&
    ts.isPropertyAccessExpression(n.expression) &&
    n.expression.expression.getText(soul.ast) === 'Object' &&
    n.expression.name.text === 'assign' &&
    n.arguments.length >= 2 &&
    n.arguments[0].getText(soul.ast) === 'aA'
  ) {
    Object.assign(aAMap, soul.literal(n.arguments[1]));
  }
  ts.forEachChild(n, visit);
})(soul.ast);

// 從 soul 讀取 Me() 卡片登錄（10 張新卡）
const HELPER_TO_STAT = {
  aa: 'haste',
  Y: 'damageMult',
  ga: 'speedMult',
  Ls: 'maxHpPct',
  ls: 'bossEliteMult',
  ca: 'damageReduction',
  Ee: 'critChance',
  ua: 'flee',
  Ks: 'castHaste',
  bu: 'regenMoving',
  mt: 'regen',
};

const newCardIds = [...source.raidCardIds, ...source.bossDomainCardIds];
const newCardIdSet = new Set(newCardIds);
const meEntries = new Map();

(function visit(n) {
  if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Me' && n.arguments.length >= 4) {
    const id = Number(soul.literal(n.arguments[0]));
    if (!newCardIdSet.has(id)) return;
    const monsterId = soul.literal(n.arguments[1]);
    const equipSlot = soul.literal(n.arguments[2]);
    const arrNode = n.arguments[3];
    assert.ok(ts.isArrayLiteralExpression(arrNode), 'Expected effects array for card ' + id);
    const effects = arrNode.elements.map((el) => {
      assert.ok(ts.isCallExpression(el) && ts.isIdentifier(el.expression), 'Expected helper call for card ' + id);
      const fnName = el.expression.text;
      const stat = HELPER_TO_STAT[fnName];
      assert.ok(stat, 'Unknown effect helper ' + fnName + ' on card ' + id);
      const value = Number(soul.literal(el.arguments[0]));
      assert.ok(Number.isFinite(value), 'Non-finite effect value on card ' + id);
      return { stat, value };
    });
    meEntries.set(id, { id, monsterId, equipSlot, effects });
  }
  ts.forEachChild(n, visit);
})(soul.ast);
assert.equal(meEntries.size, 10, 'Expected 10 new cards in soul Me');

// 讀取原始英文名稱（從 soul 卡片建表）
const EN_NAMES = {
  4425: 'Atroce Card · Boss Domain',
  4451: 'Entweihen Crothen Card · Boss Domain',
  4507: 'Queen Scaraba Card · Boss Domain',
  4574: 'General Daehyon Card · Boss Domain',
  4575: 'Guard Soheon Card · Boss Domain',
  4576: 'Gioia Card · Boss Domain',
  4580: 'Guardian Kades Card · Boss Domain',
  4604: 'Amdarais Boots Card',
  4605: 'Beelzebub Wing Card',
  4608: 'Orc Lord Card',
};
for (const [idStr, en] of Object.entries(EN_NAMES)) {
  assert.ok(typeof aAMap[en] === 'string' && aAMap[en].length > 0, 'Missing aA zh name for ' + idStr + ' ' + en);
}

// 驗證 manifest 圖檔存在
const manifestJsonStr = manifestText;
for (const id of newCardIds) {
  assert.ok(manifestJsonStr.includes('"cards/' + id + '.png"') || manifestJsonStr.includes('cards/' + id + '.png'), 'Missing manifest card image for ' + id);
}

// 格式化繁中屬性說明（對齊站上既有格式）
const fmtNum = (v) => String(Number(v.toFixed(4)));
const fmtPct = (v) => fmtNum(v * 100) + '%';
function formatBonus({ stat, value }) {
  switch (stat) {
    case 'damageMult': return `傷害 +${fmtPct(value)}`;
    case 'maxHpPct': return `最大 HP +${fmtPct(value)}`;
    case 'bossEliteMult': return `對頭目與菁英怪傷害 +${fmtPct(value)}`;
    case 'damageReduction': return `傷害減免 +${fmtPct(value)}`;
    case 'haste': return `急速 +${fmtNum(value * 100)}`;
    case 'castHaste': return `詠唱速度 +${fmtNum(value * 100)}`;
    case 'speedMult': return `移動速度 +${fmtPct(value)}`;
    case 'critChance': return `暴擊率 +${fmtPct(value)}`;
    case 'flee': return `閃避 +${fmtPct(value)}`;
    case 'regen': return `HP 回復 +${fmtNum(value)} HP/s`;
    case 'regenMoving': return `移動中 HP 回復 +${fmtNum(value)} HP/s`;
    default: throw new Error('Unhandled stat format: ' + stat);
  }
}

// 2. 更新 public/data/catalog.json（10 張新卡）
const catalog = getJson('public/data/catalog.json');
assert.equal(catalog.server, 'hans');
const cardIndex = new Map(catalog.cards.map((c, idx) => [c.id, idx]));

// 驗證 raidUi cards2
for (const id of source.raidCardIds) {
  const raidId = source.raidCardRaids[String(id)];
  const r = raidUi0.D.raids[raidId];
  assert.ok(r && Array.isArray(r.cards2), 'Missing raidUi cards2 for ' + raidId);
  assert.ok(r.cards2.some((pair) => pair[1] === id && pair[0] === 6000000 + id), 'Expected cards2 pair for ' + id + ' in ' + raidId);
  assert.ok(rbMain[id] === 0 || rbMain[id] === 1, 'Missing RO_CARDFLOOR.RB for ' + id);
}

for (const id of newCardIds) {
  const me = meEntries.get(id);
  const en = EN_NAMES[id];
  const zh = aAMap[en];
  const isRaid = source.raidCardIds.includes(id);
  const clRank = clMain[id];
  assert.ok(clRank === 'mvp' || clRank === 'mini', 'Unexpected CL rank for ' + id + ': ' + clRank);

  const cardObj = {
    id,
    name: zh,
    originalName: en,
    monsterId: me.monsterId,
    equipSlot: me.equipSlot,
    bonuses: me.effects.map(formatBonus),
    effects: me.effects,
    bossRank: clRank,
    gsFloorRank: clRank,
    tags: [],
    sources: isRaid
      ? [
          {
            sourceType: 'raid',
            monsterId: me.monsterId,
            stageRefs: [],
            detail: '已登錄於 V0.39.0 副本卡片清單，實際開放、掉落與兌換以遊戲內為準。',
            verificationState: 'candidate',
            evidence: {
              file: source.main.file,
              hash: source.main.sha256,
              kind: 'hans-static-registration',
              key: 'raidUi.cards2:' + source.raidCardRaids[String(id)] + ':' + id,
            },
          },
        ]
      : [
          {
            sourceType: 'event',
            label: '王域（尚未開放）',
            monsterId: null,
            stageRefs: [],
            detail: '已登錄於 V0.39.0 遊戲資料，王域玩法尚未開放，實際掉落與合成規則以開放公告為準。',
            verificationState: 'candidate',
            evidence: {
              file: source.soul.file,
              hash: source.soul.sha256,
              kind: 'hans-static-registration',
              key: 'Me:' + id,
            },
          },
        ],
    image: {
      assetId: String(id),
      officialPath: 'cards/' + id + '.png',
      rights: 'not-cleared',
      renderAllowed: false,
    },
    fieldProvenance: {
      registration: 'official',
      name: 'official',
      effects: 'official',
    },
    ...(isRaid ? { raid: { mult: 4.2, suffix: '・副本' }, nameAliases: [zh + '・副本'] } : {}),
  };

  if (cardIndex.has(id)) {
    catalog.cards[cardIndex.get(id)] = cardObj;
  } else {
    catalog.cards.push(cardObj);
    cardIndex.set(id, catalog.cards.length - 1);
  }
}
catalog.cards.sort((a, b) => a.id - b.id);

// 3. 更新 src/data/hans-raids.json（3 張新副本卡加入對應副本 cards 清單）
const raidsDoc = getJson('src/data/hans-raids.json');
for (const [idStr, raidId] of Object.entries(source.raidCardRaids)) {
  const id = Number(idStr);
  const raid = only(raidsDoc.raids.filter((r) => r.id === raidId), 'raid ' + raidId);
  if (!raid.cards.includes(id)) raid.cards.push(id);
}

// 4. 更新 src/data/hans-chapter4-live.json（7 張王域卡 C4C 歸類 bd1_mvp / bd1_mini）
const c4Live = getJson('src/data/hans-chapter4-live.json');
for (const id of source.bossDomainCardIds) {
  const group = c4cMain[id];
  assert.ok(group === 'bd1_mvp' || group === 'bd1_mini', 'Unexpected C4C for ' + id + ': ' + group);
  assert.equal(c4cSoul[id], group, 'Soul C4C mismatch for ' + id);
  assert.equal(syPreview.c4.cls[id], group, 'syClient C4C mismatch for ' + id);
  assert.equal(c4kMain[group].length, 45);
  c4Live.cards.classes[String(id)] = group;
}

// 5. 更新 src/data/hans-card-abilities.json 與 src/data/hans-card-sets.json（4604/4605 特技＋S18/S19 副本套卡）
const abilities = getJson('src/data/hans-card-abilities.json');
const cardSets = getJson('src/data/hans-card-sets.json');
for (const id of source.raidCardAbilityIds) {
  const mp = dsCfg.mp[String(id)];
  const tx = dsCfg.tx[String(id)];
  assert.ok(Array.isArray(mp) && mp.length === 22, 'Expected 22 mp rows for ' + id);
  assert.ok(Array.isArray(tx) && tx.length === 22, 'Expected 22 tx rows for ' + id);
  abilities[String(id)] = { discovery: 0, levels: mp };
  cardSets.special[String(id)] = tx.map((pair) => {
    assert.ok(Array.isArray(pair) && typeof pair[0] === 'string' && pair[0].length > 0);
    return pair[0];
  });
}

// S18 遠征王印 / S19 遠征精英（依 V0.39.0 公告註明套裝效果暫時關閉）
const raidSetDefs = [
  { id: 'S18', tiers: dsCfg.t18 },
  { id: 'S19', tiers: dsCfg.t19 },
];
for (const { id, tiers } of raidSetDefs) {
  const tip = dsCfg.tip[id];
  const tipL = dsCfg.tipL[id];
  assert.ok(tip && tipL && Array.isArray(tip.m) && Array.isArray(tipL.zh), 'Missing dsRuntime set ' + id);
  const tierLabel = tiers.map((t) => `${t} 件`).join('／');
  const setObj = {
    id,
    name: tip.zh,
    members: tip.m.slice(),
    tiers: tiers.slice(),
    text: `套裝【${tip.zh}】（${tierLabel}）：${tipL.zh.join('；')}。（V0.39.0 公告：副本套卡套裝效果暫時關閉，修正後另行公告開放。）`,
  };
  const existingIdx = cardSets.sets.findIndex((s) => s.id === id);
  if (existingIdx >= 0) cardSets.sets[existingIdx] = setObj;
  else cardSets.sets.push(setObj);
}

// 6. 更新 src/data/hans-card-fusion.json（10 張新卡依 CL 分級入 mvp / mini，保持排序與唯一）
const fusion = getJson('src/data/hans-card-fusion.json');
const addSortedUnique = (arr, ids) => {
  const set = new Set(arr);
  for (const id of ids) set.add(id);
  return [...set].sort((a, b) => a - b);
};
const newMvpIds = newCardIds.filter((id) => clMain[id] === 'mvp');
const newMiniIds = newCardIds.filter((id) => clMain[id] === 'mini');
fusion.tiers.mvp = addSortedUnique(fusion.tiers.mvp, newMvpIds);
fusion.tiers.mini = addSortedUnique(fusion.tiers.mini, newMiniIds);

// 7. 更新 src/data/hans-v0260.json（轉蛋代幣每週上限 15,000）
const v0260 = getJson('src/data/hans-v0260.json');
const tokenCapNews = only(news.filter((n) => n.ver === '轉蛋代幣上限 15,000'), 'token cap news');
assert.ok(tokenCapNews.highlights.some((h) => h.includes('1,500 枚提升為 15,000 枚')));
v0260.gacha.tokenWeeklyCap = source.tokenWeeklyCap;

// 8. 產生 src/data/hans-v0390.json
assert.equal(looksCfg.bl.length, source.backCostumeTotal, 'Expected 39 back costumes');
assert.equal(gsCfg.hero.ids.length, 4, 'Expected 4 back grand prizes');
assert.deepEqual(xlCfg.lv, [1, 10, 30, 100]);
assert.ok(typeof heroText.hcN?.[0] === 'string' && heroText.hcN[0].includes('跟原卡不疊加'));

const v0390Entry = only(news.filter((n) => n.ver === 'V' + source.version), 'V0.39.0 news');
assert.equal(v0390Entry.highlights.length, source.notes, 'Expected ' + source.notes + ' V0.39.0 highlights');
const v0380Entry = only(news.filter((n) => n.ver === 'V0.38.0'), 'V0.38.0 news');
assert.equal(v0380Entry.highlights.length, source.previousNotes, 'Expected ' + source.previousNotes + ' V0.38.0 highlights');

const v0390Data = {
  version: source.version,
  date: source.releaseDate,
  checkedAt: source.date,
  gacha: {
    tokenWeeklyCap: source.tokenWeeklyCap,
    tokenWeeklyCapBefore: 1500,
    pools: ['裝備與道具', '武器時裝', '帽子時裝', '背飾'],
    weaponCostumeCount: source.weaponCostumeCount,
    hatCostumeCount: source.hatCostumeCount,
    backCostumeTotal: looksCfg.bl.length,
    backNormalCount: looksCfg.bl.length - gsCfg.hero.ids.length,
    backGrandRate: 0.001,
    backGrandPrizes: gsCfg.hero.ids.map((id, i) => ({ id, name: gsCfg.hero.names[i] })),
    backAbilityUntradableNote: lktrText.abil[0],
  },
  extremeChallenge: {
    tiers: xlCfg.lv.slice(),
    t11Boost: { '10': 2.3, '30': 3, '100': 3 },
    bd1SetDropBoost: { '10': 1.25, '30': 1.5, '100': 2 },
    deny: xlCfg.deny.slice(),
  },
  heroNonStackNote: heroText.hcN[0],
  raidSetsPaused: ['遠征王印', '遠征精英'],
  newCards: {
    raid: source.raidCardIds.slice(),
    bossDomain: source.bossDomainCardIds.slice(),
  },
};

// 9. 更新 docs/HANS_BALANCE_RELEASES.json 與 public/data/balance.json
const stripH3 = (lines) => lines.map((line) => line.replace(/^### /, ''));
const previewNews = news.find((n) => n.date === '2026-12-30' && n.ver === '更新預告');
const v0390Notes = [
  ...stripH3(v0390Entry.highlights),
  '2026/12/29 轉蛋代幣每週上限調整',
  ...stripH3(tokenCapNews.highlights),
  ...(previewNews ? ['2026/12/30 更新預告：' + previewNews.title, ...stripH3(previewNews.highlights)] : []),
];

function mergeReleases(file) {
  const doc = getJson(file);
  doc.checkedAt = source.date;
  doc.releases = doc.releases.filter((r) => r.version !== source.version);
  assert.equal(doc.releases[0].version, '0.38.0');
  doc.releases[0].notes = stripH3(v0380Entry.highlights);
  doc.releases.unshift({
    version: source.version,
    date: source.releaseDate,
    title: v0390Entry.title,
    notes: v0390Notes,
    pending: [],
    changes: [],
    families: [],
  });
  assert.equal(new Set(doc.releases.map((r) => r.version)).size, doc.releases.length);
  return doc;
}

// 10. 更新 docs/HANS_SOURCE_AUDIT.json
const previous = audit.mechanicsLatest.version === source.version ? audit.mechanicsLatest.previous : audit.mechanicsLatest;
assert.equal(previous.version, '0.38.0');
audit.mechanicsLatest = {
  date: source.date,
  version: source.version,
  directory: source.directory,
  scope: 'V0.39.0：3 張新副本卡（4604/4605/4608）與特技、7 張王域新卡（尚未開放）、副本套卡 S18/S19（暫關）、轉蛋分池與背飾能力、轉蛋代幣每週上限 15,000、極限挑戰難度階、英雄卡與原卡不疊加規則與官方公告。',
  cardIds: newCardIds,
  itemIds: [],
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
  previous,
};

const put = (rel, data) => [path.join(root, rel), JSON.stringify(data, null, 2) + '\n'];
const outputs = [
  put('public/data/catalog.json', catalog),
  put('src/data/hans-raids.json', raidsDoc),
  put('src/data/hans-chapter4-live.json', c4Live),
  put('src/data/hans-card-abilities.json', abilities),
  put('src/data/hans-card-sets.json', cardSets),
  put('src/data/hans-card-fusion.json', fusion),
  put('src/data/hans-v0260.json', v0260),
  put('src/data/hans-v0390.json', v0390Data),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
  put('docs/HANS_SOURCE_AUDIT.json', audit),
];

for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);

console.log({
  version: source.version,
  newCards: newCardIds.length,
  raidCards: source.raidCardIds,
  bossDomainCards: source.bossDomainCardIds,
  backCostumeTotal: v0390Data.gacha.backCostumeTotal,
  tokenWeeklyCap: v0390Data.gacha.tokenWeeklyCap,
  v0390Notes: v0390Notes.length,
});
