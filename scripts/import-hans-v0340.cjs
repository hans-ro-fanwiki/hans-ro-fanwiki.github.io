// HANS V0.34.0（hans-20261224）靜態增量匯入：地獄套裝 18 件、職業技能增幅、圖示與公告。
// 只以 TypeScript AST 讀取字面值，不執行上游程式碼；快照先驗 SHA-256，全部檢查通過才寫檔，可重複執行。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0340_SOURCE.json');
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);
function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}
const mainText = readVerified(source.main);
const main = inspect(mainText, source.main.file);
const soul = inspect(readVerified(source.soul), source.soul.file);
const manifest = JSON.parse(readVerified(source.manifest));
const news = JSON.parse(readVerified(source.news)).news;

function walk(client, visit) {
  (function next(n) { visit(n); ts.forEachChild(n, next); })(client.ast);
}
function only(found, label) {
  assert.equal(found.length, 1, 'Expected single match for ' + label + ', got ' + found.length);
  return found[0];
}
function nested(client, ancestor, name) {
  const found = [];
  (function visit(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name) found.push(client.literal(n.initializer));
    ts.forEachChild(n, visit);
  })(client.declarations.get(ancestor));
  return only(found, ancestor + '.' + name);
}
function iife(client, fnName, index) {
  const found = [];
  walk(client, (n) => {
    if (!ts.isCallExpression(n) || !ts.isParenthesizedExpression(n.expression)) return;
    const inner = n.expression.expression;
    if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) found.push(client.literal(n.arguments[index]));
  });
  return only(found, fnName);
}

// =========================================================================
// 1. 卡片表不應變動
// =========================================================================
const levels = iife(main, 'cmRuntime', 0);
const abilities = getJson('src/data/hans-card-abilities.json');
assert.deepEqual(Object.keys(levels).sort(), Object.keys(abilities).sort(), 'Ability card list changed');
for (const [id, entry] of Object.entries(abilities)) assert.deepEqual(levels[id], entry.levels, 'Ability changed ' + id);
const model = getJson('src/data/hans-card-model.json');
for (const key of ['MX', 'MV2', 'CHM', 'RF', 'MC']) assert.deepEqual(nested(main, 'RO_CARDFLOOR', key), model[key], 'Card score changed ' + key);
const descriptions = getJson('src/data/hans-mvp-descriptions.json');
const meta = nested(soul, 'RO_CMB', 'T');
for (const [id, text] of Object.entries(descriptions.descriptions)) assert.deepEqual(meta[id].zh, text, 'Card text changed ' + id);
Object.assign(descriptions, { reviewedAt: source.date, version: source.version, soulSha256: source.soul.sha256 });

// =========================================================================
// 2. 地獄套裝 18 件：以既有裝備為底複製，全職業可穿
// =========================================================================
const h5 = iife(main, 'h5Client', 0);
const rawSets = iife(main, 'gsetClient', 2).filter((s) => s.needH5);
assert.deepEqual(rawSets.map((s) => s.id), source.gearSetIds);
assert.deepEqual(h5.sets.map((s) => [s.id, s.name, s.pieces]), rawSets.map((s) => [s.id, s.name, s.pieces]));
assert.deepEqual(rawSets.flatMap((s) => s.pieces.flat()), source.itemIds);
assert.equal(h5.def.swapN, 3);
assert.equal(h5.def.pvpK, 0.5);
assert.deepEqual([h5.dg9.m, h5.dg9.x], [1.13, 2.3]);

const cloneTables = [];
walk(soul, (n) => {
  if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== 'forEach') return;
  if (!ts.isArrayLiteralExpression(n.expression.expression)) return;
  const table = soul.literal(n.expression.expression);
  if (table?.[0]?.[0] === source.itemIds[0]) cloneTables.push(table);
});
const clones = new Map(only(cloneTables, 'hell set registration').map(([id, base, slot]) => [id, { base, slot }]));
assert.deepEqual([...clones.keys()], source.itemIds);

const zhNames = [];
walk(soul, (n) => {
  if (ts.isPropertyAssignment(n) && ts.isStringLiteral(n.name) && ts.isStringLiteral(n.initializer) && /[\u4e00-\u9fff]/.test(n.initializer.text))
    zhNames.push([n.name.text, n.initializer.text]);
});
const zhName = (en) => only([...new Set(zhNames.filter(([key]) => key === en).map(([, zh]) => zh))], 'Chinese name of ' + en);

const catalog = getJson('public/data/catalog.json');
const eqRules = getJson('src/data/hans-equipment-rules.json');
const raids = getJson('src/data/hans-raids.json');
const fixedAffix = soul.findLiteral('s6');
const known = new Map(catalog.items.map((i) => [i.id, i]));
const imageRef = (id, officialPath) => {
  assert.match(officialPath, /^items\/\d+(_art)?\.png$/);
  return { assetId: String(id), officialPath, rights: 'not-cleared', renderAllowed: false };
};
const newItems = source.itemIds.map((id) => {
  const { base, slot } = clones.get(id);
  const origin = known.get(base);
  assert.ok(origin, 'Unknown base ' + base);
  const asset = manifest.items[String(id)];
  const fixed = fixedAffix[id];
  assert.ok(asset && fixed?.length, 'Missing manifest or fixed affix ' + id);
  for (const key of fixed) assert.ok(key in eqRules.fixedValues, 'Unknown fixed affix ' + key);
  eqRules.records[id] = { slot, fixed };
  const set = rawSets.find((s) => s.pieces.flat().includes(id));
  return {
    id, name: zhName(asset.name), originalName: asset.name, slot, jobs: [], gender: null, bonuses: [],
    sources: raids.raids.map((raid) => ({
      sourceType: 'raid', raidId: raid.id, sourceTier: 10, hell5: true, monsterId: null, stageRefs: [],
      detail: '地獄Ⅴ首領掉落的裝備有小機率換成' + set.name + '部件（機率未公開）', verificationState: 'official',
      evidence: { file: source.main.file, hash: source.main.sha256, kind: 'hans-static-registration', key: 'RO_H5X:' + set.id + ':' + id },
    })),
    image: imageRef(id, asset.art), icon: imageRef(id, asset.icon),
    fieldProvenance: { registration: 'official', name: 'official' },
    baseStats: { atk: 0, matk: 0, def: origin.baseStats?.def ?? 0 },
    chapterThree: false,
  };
});

// 官方這版補上的裝備原圖；名稱與登錄不變。
const newIds = new Set(source.itemIds);
const boundlessItems = new Set(getJson('docs/HANS_BD1_SOURCE.json').itemIds);
let artUpdated = 0;
const items = catalog.items.filter((i) => !newIds.has(i.id)).map((item) => {
  const asset = manifest.items[String(item.id)];
  if (!boundlessItems.has(item.id) || !asset?.art || asset.art === item.image?.officialPath) return item;
  artUpdated++;
  return { ...item, image: imageRef(item.id, asset.art), icon: imageRef(item.id, asset.icon) };
});

// 世界王頭飾：這版把道具名稱改成「寶貝紅龍帽」，黃龍天翼是它附送的外觀。
const HEADGEAR = 19295;
const headgear = items.find((i) => i.id === HEADGEAR);
const bd1 = getJson('src/data/hans-bd1.json');
const lookEn = 'Yellow Dragon Wings';
assert.ok(manifest.items[String(bd1.worldBossLostDragon.headgear.look)] === undefined || manifest.items[String(bd1.worldBossLostDragon.headgear.look)].name === zhName(lookEn));
const hatEn = 'Red Baby Dragon Hat';
assert.equal(manifest.items[String(HEADGEAR)].name, zhName(hatEn));
Object.assign(headgear, { name: zhName(hatEn), nameAliases: [zhName(lookEn)], originalName: hatEn });
Object.assign(bd1.worldBossLostDragon.headgear, { name: zhName(hatEn), nameEn: hatEn, lookName: zhName(lookEn) });
catalog.items = [...items, ...newItems].sort((a, b) => a.id - b.id);
assert.equal(catalog.items.length, 878);

// =========================================================================
// 3. 裝備套裝
// =========================================================================
const setStats = iife(main, 'gsetClient', 3);
const statLabel = (key, value) => {
  const [, kind, label] = setStats[key] || [];
  assert.ok(label, 'Unknown set stat ' + key);
  return kind === 'flat' ? label + ' +' + value : label + ' +' + Number((value * 100).toFixed(2)) + '%';
};
const itemById = new Map(catalog.items.map((i) => [i.id, i]));
const gearSets = getJson('src/data/hans-gear-sets.json');
const cap = rawSets[0].h5cap;
for (const s of rawSets) {
  assert.deepEqual(s.h5cap, cap);
  assert.equal(s.h5pvp, 0.5);
  assert.equal(s.tier, 10);
}
gearSets.sets = [...gearSets.sets.filter((s) => !source.gearSetIds.includes(s.id)), ...rawSets.map((s) => ({
  id: s.id, name: s.name, tier: s.tier, needH5: true, source: s.src,
  get: [
    '副本：8 個副本的地獄Ⅴ，首領掉落的裝備有小機率換成部件（三套平均、部位隨機）；地獄Ⅳ不會掉',
    '兌換：遠征副本管理員「地獄套裝」分頁，任 ' + h5.def.swapN + ' 件部件換 1 件指定部件',
    '交易：可以交易（拍賣所、擺攤）',
  ],
  pieces: s.pieces.map((group) => group.map((id) => ({ id, name: itemById.get(id).name, slot: itemById.get(id).slot }))),
  bonuses: Object.entries(s.bonus).map(([n, stats]) => ({ pieces: Number(n), effects: Object.entries(stats).map(([k, v]) => statLabel(k, v)) })),
}))];
gearSets.hellCap = Object.entries(cap).filter(([, v]) => v > 0).map(([k, v]) => statLabel(k, v));
gearSets.policy = gearSets.policy.replace(/；地獄套裝三套.*$/, '').replace(/。$/, '') +
  '；地獄套裝三套（黑龍冥騎、赤焰煉獄、墮天深淵）只有地獄Ⅴ首領掉落換成的部件（或兌換來的）才算，三套合計不超過一整套的上限。';

// =========================================================================
// 4. 職業技能增幅（RO_JB.reg）
// =========================================================================
const specs = [];
walk(main, (n) => {
  if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.getText() === 'RO_JB' && n.expression.name.text === 'reg')
    specs.push(main.literal(n.arguments[0]));
});
assert.equal(specs.length, source.jobCount);
assert.equal(new Set(specs.map((s) => s.job)).size, specs.length);
for (const id of source.jobsWithoutBoost) assert.ok(!specs.some((s) => s.job === id));
const TOTAL_MAX = Number(mainText.match(/"capFirst":1,"jmMax":2,"totMax":(\d+)/)[1]);
assert.equal(TOTAL_MAX, 6);
const NEVER = ['pvp', 'gwar', 'bf', 'tower', 'gboss', 'sraid'];

const skillData = getJson('public/data/skills.json');
const skillName = new Map(skillData.skills.map((s) => [s.id, s.name]));
const TRAPS = new Set(['ankle_snare', 'land_mine', 'blast_mine', 'freezing_trap', 'skid_trap', 'flasher', 'shockwave_trap', 'spring_trap']);
const JOB_ID = { kagerou: 'kagerou_rank3', rebellion: 'rebellion_rank3' };
const KIND_TEXT = { spl: '範圍', r: '範圍', area: '範圍', splash: '範圍' };
const round = (v) => Number(v.toFixed(2));
const X = (v) => '×' + round(v);
const span = ([lo, hi]) => (round(lo) === round(hi) ? X(lo) : X(lo) + '～' + round(hi));
// 與遊戲 cv() 相同：物件缺一邊時以另一邊代替，沒有設定就是 0。
function clampOf(spec, type) {
  if (spec == null) return 0;
  if (typeof spec === 'number') return spec;
  const boss = spec.boss ?? spec.mob ?? 0;
  const mob = spec.mob ?? spec.boss ?? 0;
  if (type === 'boss') return boss;
  if (type === 'mob') return mob;
  return spec.hits ?? Math.min(boss, mob);
}
/** 一個技能在某模式對首領或小怪的倍率 [平時, 滿足條件時最高]。 */
function damage(job, row, mode, type) {
  if (!row.modes[mode]) return [1, 1];
  const bd = mode === 'bd' ? row.bd : null;
  const table = type === 'boss' ? bd?.bossTbl ?? row.bossTbl : bd?.mobMul ?? Math.max(1, row.mobMul ?? 1);
  const limited = mode === 'raid' || mode === 'wb';
  const c = limited ? clampOf(row.clamp?.[mode] ?? job.clamp?.[mode], type) : bd?.c ? clampOf(bd.c, type) : 1;
  const base = row.coefMul * table;
  return [base, base * Math.max(1, row.dynMax || 1)].map((value) => {
    if (!(c > 0)) return 1;
    let f = 1 + (Math.min(TOTAL_MAX, value) - 1) * c;
    if (mode === 'wb') f *= row.wbMul >= 1 && row.wbMul <= 2 ? row.wbMul : 1;
    const top = limited ? job.cap?.[mode] : null;
    return top >= 1 && f > top ? top : f;
  });
}
function damageText(job, row, mode) {
  if (!row.modes[mode]) return '不加成';
  const boss = span(damage(job, row, mode, 'boss'));
  if (mode === 'wb') return boss === '×1' ? '不加成' : boss;
  const mob = span(damage(job, row, mode, 'mob'));
  if (boss === mob) return boss === '×1' ? '不加成' : boss;
  const part = (label, text) => label + (text === '×1' ? '不加成' : ' ' + text);
  return part('首領', boss) + '、' + part('小怪', mob);
}
function effects(job, row) {
  const out = [];
  if (row.hits) {
    const inMode = (mode) => (row.modes[mode] ? Math.round(row.hits.from + (row.hits.to - row.hits.from) * clampOf(row.clamp?.[mode] ?? job.clamp?.[mode], 'hits')) : row.hits.from);
    const limited = [['副本', inMode('raid')], ['世界王', inMode('wb')]].filter(([, v]) => v !== row.hits.to);
    out.push('段數 ' + row.hits.from + ' → ' + row.hits.to + (limited.length ? '（' + limited.map(([label, v]) => label + ' ' + v).join('、') + '）' : ''));
  }
  for (const c of row.consts || []) {
    const pct = (v) => Math.round(v * 100) + '%';
    if (c.kind === 'radius') { assert.ok(KIND_TEXT[c.name], 'Unknown radius ' + c.name); out.push('範圍 ' + c.from + ' → ' + c.to); }
    else if (c.kind === 'duration') out.push('持續 ' + c.from + ' → ' + c.to + ' 秒');
    else if (c.kind === 'prob') { const label = { stun: '暈眩', frz: '凍結' }[c.name]; assert.ok(label); out.push(label + '機率 ' + pct(c.from) + ' → ' + pct(c.to)); }
    else if (c.name === 'fer') out.push('每次施放多祝福 ' + c.to + ' 次普通攻擊');
    else if (c.name === 'burst') out.push('光束數量 ' + X(c.to));
    else assert.fail('Unknown constant ' + job.job + ' ' + c.name);
  }
  if (row.cdCut) out.push('冷卻 −' + Math.round(row.cdCut * 100) + '%');
  assert.ok(!row.castCut, 'Unhandled castCut');
  if (row.returns) out.push('回程也會打');
  if (row.raidMaxTargets) out.push('副本最多打 ' + row.raidMaxTargets + ' 個目標');
  if (row.cost) out.push('自身扣血 ' + X(row.cost.manual) + (row.cost.auto === 0 ? '，自動追加的不扣血' : ''));
  return out;
}
function boostOf(job) {
  const groups = new Map();
  for (const row of job.rows) {
    for (const mode of NEVER) assert.equal(row.modes[mode] || 0, 0, 'Unexpected mode ' + job.job + ' ' + mode);
    for (const mode of ['hero', 'solo', 'bd']) assert.equal(row.modes[mode], row.modes.stage, 'Mode split ' + job.job);
    const field = damageText(job, row, 'stage');
    const boundless = damageText(job, row, 'bd');
    const entry = {
      field, ...(boundless !== field && { boundless }), raid: damageText(job, row, 'raid'), worldBoss: damageText(job, row, 'wb'),
      effects: effects(job, row),
    };
    const name = skillName.get(row.skill);
    const skill = name ? { id: row.skill, name } : { id: null, name: TRAPS.has(row.skill) ? '其他陷阱' : /^atk_/.test(row.skill) ? '普通攻擊' : assert.fail('Unnamed skill ' + row.skill) };
    const key = JSON.stringify(entry);
    if (!groups.has(key)) groups.set(key, { skills: [], ...entry });
    const list = groups.get(key).skills;
    if (!list.some((s) => s.id === skill.id && s.name === skill.name)) list.push(skill);
  }
  const rows = [...groups.values()];
  const idle = (r) => !r.effects.length && [r.field, r.boundless ?? '不加成', r.raid, r.worldBoss].every((t) => t === '不加成');
  return { summary: job.name.zh, rows: rows.filter((r) => !idle(r)) };
}

const FAMILY = [
  ['swordsman', '劍士系', ['swordsman', 'knight', 'crusader', 'rune_knight', 'royal_guard']],
  ['mage', '魔法師系', ['mage', 'wizard', 'sage', 'warlock', 'sorcerer']],
  ['archer', '弓箭手系', ['archer', 'hunter', 'bard', 'ranger', 'minstrel']],
  ['acolyte', '服事系', ['acolyte', 'priest', 'monk', 'arch_bishop', 'sura']],
  ['thief', '盜賊系', ['rogue', 'shadow_chaser']],
  ['merchant', '商人系', ['merchant', 'blacksmith', 'alchemist', 'mechanic', 'genetic']],
  ['taekwon', '跆拳少年系', ['taekwon', 'star_gladiator', 'soul_linker', 'star_emperor', 'soul_reaper']],
  ['ninja', '忍者系', ['ninja', 'kagerou']],
  ['gunslinger', '神槍手系', ['gunslinger', 'rebellion']],
  ['super_novice', '超級初心者', ['super_novice']],
];
assert.deepEqual(FAMILY.flatMap((f) => f[2]).sort(), specs.map((s) => s.job).sort());
const jobInfo = new Map(skillData.jobs.map((j) => [j.id, j]));
const families = FAMILY.map(([id, name, jobs]) => ({
  id, name,
  jobs: jobs.map((key) => {
    const info = jobInfo.get(JOB_ID[key] || key);
    assert.ok(info, 'Unknown job ' + key);
    return { id: info.id, name: info.name, rank: info.rank, skillIds: [], boost: boostOf(specs.find((s) => s.job === key)) };
  }),
}));

// =========================================================================
// 5. 公告
// =========================================================================
const notesOf = (entry) => entry.highlights.filter((line) => !line.startsWith('### '));
const latest = only(news.filter((n) => n.ver === 'V' + source.version), 'release note');
const bulletin = only(news.filter((n) => n.ver === source.bulletin.ver && n.date === source.bulletin.version && n.title === source.bulletin.title), 'bulletin');
const releases = [
  { version: source.version, date: latest.date, title: latest.title, notes: notesOf(latest), pending: [], changes: [], families },
  { version: source.bulletin.version, date: bulletin.date, title: bulletin.title, notes: notesOf(bulletin), pending: [], changes: [], families: [] },
];
function mergeReleases(file) {
  const doc = getJson(file);
  doc.checkedAt = source.date;
  doc.releases = [...releases, ...doc.releases.filter((r) => !releases.some((a) => a.version === r.version))];
  assert.equal(new Set(doc.releases.map((r) => r.version)).size, doc.releases.length);
  return doc;
}

// =========================================================================
// 6. 來源稽核
// =========================================================================
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const reviewed = {
  date: source.date, version: source.version, directory: source.directory,
  scope: 'V0.34.0：新增地獄套裝 3 套 18 件、37 個職業的技能增幅、地獄Ⅴ／T11 裝備提高（倍率由伺服器設定）、魔法鍛造加成、修煉場與移除鍛造屬性。卡片、關卡與怪物登錄不變。',
  cardIds: [], itemIds: source.itemIds, main: source.main, soul: source.soul, manifest: source.manifest,
};
const previous = audit.mechanicsLatest.directory === source.directory ? audit.mechanicsLatest.previous : audit.mechanicsLatest;
assert.equal(previous.directory, 'hans-20261223');
audit.mechanicsLatest = { ...reviewed, previous };
audit.gearSetsLatest = { version: source.version, date: source.date, directory: source.directory, main: source.main };

const put = (rel, data) => [path.join(root, rel), JSON.stringify(data, null, 2) + '\n'];
const outputs = [
  put('public/data/catalog.json', catalog),
  put('src/data/hans-equipment-rules.json', eqRules),
  put('src/data/hans-bd1.json', bd1),
  put('src/data/hans-gear-sets.json', gearSets),
  put('src/data/hans-mvp-descriptions.json', descriptions),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
  put('docs/HANS_SOURCE_AUDIT.json', audit),
];
for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);
console.log({ items: catalog.items.length, artUpdated, sets: rawSets.length, jobs: specs.length, notes: releases.map((r) => r.notes.length) });
