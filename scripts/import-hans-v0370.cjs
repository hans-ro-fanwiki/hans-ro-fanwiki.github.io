// V0.37.0 增量同步：無際篇章屬性自動轉無屬性與馬來亞區提示、衣帽間武器外觀統計、物品來源種類、公告與來源雜湊。
// 四檔驗證 SHA-256 完成後才以 TypeScript AST 靜態讀取，所有斷言通過才寫入；可重複執行且冪等。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0370_SOURCE.json');
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);

function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}

const [mainText, , , newsText] = [source.main, source.soul, source.manifest, source.news].map(readVerified);
const main = inspect(mainText, source.main.file);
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

const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
assert.ok(['0.36.0', source.version].includes(audit.mechanicsLatest.version), 'Unexpected mechanicsLatest: ' + audit.mechanicsLatest.version);

// 1. 無際篇章：武器屬性不利（低於無屬性）自動改無屬性（eleRuntime）
const eleCfg = iife(main, 'eleRuntime', 1);
assert.equal(eleCfg.NF, 1, 'Expected eleRuntime.NF === 1');
assert.ok(typeof eleCfg.nfTxt?.nz?.zh === 'string' && eleCfg.nfTxt.nz.zh.includes('無屬性'), 'Missing nfTxt.nz.zh');

// 2. 無際篇章：馬來亞區屬性提示與防具推薦（bd1Client）
const bd1Cfg = iife(main, 'bd1Client', 0);
const malayaSrc = only(bd1Cfg.regions.filter((r) => r.id === 'b1_malaya'), 'bd1Client.regions.b1_malaya');
assert.deepEqual(malayaSrc.hintEls, ['shadow', 'earth', 'wind', 'water']);
assert.deepEqual(malayaSrc.armor, [
  { ele: 'shadow', card: 4119 },
  { ele: 'undead', card: 4141 },
  { ele: 'wind', card: 4098 },
]);

const ELE_ZH = {
  neutral: '無', water: '水', earth: '地', fire: '火', wind: '風',
  poison: '毒', holy: '聖', shadow: '暗', ghost: '念', undead: '不死',
};
const bd1 = getJson('src/data/hans-bd1.json');
const malayaDst = only(bd1.regions.filter((r) => r.id === 'b1_malaya'), 'hans-bd1.regions.b1_malaya');
malayaDst.elements = malayaSrc.els.slice();
malayaDst.elementNames = malayaSrc.els.map((e) => {
  assert.ok(ELE_ZH[e], 'Unknown element: ' + e);
  return ELE_ZH[e];
});
malayaDst.hintElements = malayaSrc.hintEls.slice();
malayaDst.hintElementNames = malayaSrc.hintEls.map((e) => {
  assert.ok(ELE_ZH[e], 'Unknown element: ' + e);
  return ELE_ZH[e];
});
malayaDst.armor = malayaSrc.armor.map((entry) => ({ ele: entry.ele, card: entry.card }));

// 3. 衣帽間武器外觀（wdrbRuntime）與物品來源分類（srcRt）
const wdrbCfg = iife(main, 'wdrbRuntime', 0);
assert.equal(wdrbCfg.on, 1, 'Expected wdrbRuntime.on === 1');
assert.ok(Array.isArray(wdrbCfg.wl) && wdrbCfg.wl.length === source.wardrobeCount, 'Unexpected wardrobe count: ' + wdrbCfg.wl?.length);
const byTypeMap = new Map();
const lookIds = new Set();
const weaponIds = new Set();
for (const entry of wdrbCfg.wl) {
  assert.ok(Array.isArray(entry) && entry.length >= 4 && Number.isInteger(entry[0]) && Number.isInteger(entry[1]), 'Invalid wl row');
  assert.ok(!lookIds.has(entry[0]), 'Duplicate wardrobe lookId: ' + entry[0]);
  assert.ok(!weaponIds.has(entry[1]), 'Duplicate wardrobe weaponId: ' + entry[1]);
  lookIds.add(entry[0]);
  weaponIds.add(entry[1]);
  byTypeMap.set(entry[2], (byTypeMap.get(entry[2]) || 0) + 1);
}
const wardrobeByType = [...byTypeMap.entries()].map(([type, count]) => ({ type, count }));

const srcCfg = iife(main, 'srcRt', 0);
assert.ok(Array.isArray(srcCfg.kinds) && srcCfg.kinds.length === source.sourceKindCount, 'Unexpected srcRt.kinds count: ' + srcCfg.kinds?.length);
const sourceKinds = srcCfg.kinds.map((row) => row[2]);
assert.equal(new Set(sourceKinds).size, source.sourceKindCount, 'Duplicate srcRt kind');

// 4. 官方公告（hans-news.json）
const entry = only(news.filter((n) => n.ver === 'V' + source.version), source.version);
assert.equal(entry.date, source.date);
assert.equal(entry.highlights.length, source.notes, 'Expected ' + source.notes + ' V0.37.0 highlights, got ' + entry.highlights.length);
assert.equal(entry.highlights[0], '### 更新內容');

const hell5Line = only(entry.highlights.filter((line) => line.includes('地獄Ⅴ裝備強化')), 'hell5Line');
assert.ok(
  hell5Line.includes('1.36→1.65') &&
    hell5Line.includes('1.64→1.94') &&
    hell5Line.includes('1.96→2.44') &&
    hell5Line.includes('PvP／公會戰／主戰場／世界王依原規則減半計算'),
  'Unexpected hell5 multiplier text'
);

const v0370Data = {
  version: source.version,
  date: source.date,
  neutralFallback: {
    enabled: eleCfg.NF === 1,
    summary: eleCfg.nfTxt.nz.zh,
  },
  wardrobe: {
    total: wdrbCfg.wl.length,
    byType: wardrobeByType,
  },
  itemSource: {
    kindCount: srcCfg.kinds.length,
  },
  hell5Multipliers: {
    hell5: { before: 1.36, after: 1.65 },
    t11Hell5: { before: 1.64, after: 1.94 },
    gachaT11: { before: 1.96, after: 2.44 },
    pvpHalvedModes: ['PvP', '公會戰', '主戰場', '世界王'],
  },
};

function mergeReleases(file) {
  const doc = getJson(file);
  doc.checkedAt = source.date;
  doc.releases = doc.releases.filter((r) => r.version !== source.version);
  assert.equal(doc.releases[0].version, '0.36.0');
  doc.releases.unshift({
    version: source.version,
    date: entry.date,
    title: entry.title,
    notes: entry.highlights.map((line) => line.replace(/^### /, '')),
    pending: [],
    changes: [],
    families: [],
  });
  assert.equal(new Set(doc.releases.map((r) => r.version)).size, doc.releases.length);
  return doc;
}

const previous = audit.mechanicsLatest.directory === source.directory ? audit.mechanicsLatest.previous : audit.mechanicsLatest;
assert.equal(previous.directory, 'hans-20261225');
audit.mechanicsLatest = {
  date: source.date,
  version: source.version,
  directory: source.directory,
  scope: 'V0.37.0：無際篇章武器屬性不利自動改用無屬性與馬來亞區提示更新、衣帽間 61 款武器外觀、物品來源顯示、地獄Ⅴ裝備倍率強化（1.65／1.94／2.44）與傭兵背包（採集）正式開放。',
  cardIds: [],
  itemIds: [],
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
  previous,
};

const put = (rel, data) => [path.join(root, rel), JSON.stringify(data, null, 2) + '\n'];
const outputs = [
  put('src/data/hans-v0370.json', v0370Data),
  put('src/data/hans-bd1.json', bd1),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
  put('docs/HANS_SOURCE_AUDIT.json', audit),
];

for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);
console.log({
  version: source.version,
  wardrobeTotal: v0370Data.wardrobe.total,
  wardrobeTypes: v0370Data.wardrobe.byType.length,
  malayaElements: malayaDst.elementNames,
  notes: entry.highlights.length,
});
