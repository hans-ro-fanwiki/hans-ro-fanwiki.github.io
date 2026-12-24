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
// 動態倍率：用戶端的 dynMax 只是安全上限，實際何時觸發寫在各職業的回呼裡。
// 以下依 main 內 RO_JB.reg 的第二個參數逐職業人工核對，回傳 [平時, 滿足條件時最高]；沒回傳＝不觸發。
const inField = (m) => m !== 'raid' && m !== 'wb';
const both = (v) => [v, v];
const DYN = {
  alchemist: (m) => (m === 'raid' ? both(3.87) : null),
  arch_bishop: () => [1, 3],
  bard: (m, t, sk) => (m === 'raid' && sk === 'dissonance' ? [1.12, 1.344] : [1, 1.2]),
  crusader: (m, t) => (!inField(m) && t === 'boss' ? [1, 2] : null),
  genetic: (m, t, sk) => (m === 'wb' && t === 'boss' ? [1, sk === 'cart_cannon' ? 4.6 : 1.15] : null),
  hunter: (m) => (m === 'raid' ? both(1.25 / 1.15) : null),
  knight: (m) => both(m === 'raid' ? 1.022 * 1.13 : 1.022),
  mage: (m, t) => (m === 'wb' && t === 'boss' ? both(1.2) : null),
  mechanic: (m) => (m === 'wb' ? [1, 2] : null),
  merchant: (m) => (m === 'raid' ? both(1.2) : null),
  minstrel: () => [1, 1.2],
  monk: (m) => (m === 'raid' ? both(1.37) : null),
  ranger: (m, t, sk) => (m === 'wb' ? both(sk === 'warg_strike' ? 1.5 : t === 'boss' ? 2.29 : 1.41) : null),
  royal_guard: (m, t, sk) => (sk === 'grand_cross' ? [1, 2] : inField(m) ? null : both(1.4109)),
  rune_knight: (m, t, sk) => {
    if (sk === 'ignition_break') return m === 'bd' ? both(2) : null;
    const v = { raid: { pierce: 1.18, bowling_bash: 1.317, dragon_breath: 1.444 }, wb: { pierce: 1.464, bowling_bash: 1.668, dragon_breath: 1.855, hundred_spear: 1.7446 } }[m]?.[sk];
    return v ? both(v) : null;
  },
  sage: () => [1, 1.4],
  sorcerer: (m, t, sk) => {
    if (m === 'raid') return both(1.5);
    const shared = ['elemental_spirit', 'psychic_wave', 'vacuum_extreme', 'napalm', 'soul_strike', 'fire_wall', 'sight'];
    return ['stage', 'hero', 'solo'].includes(m) && !shared.includes(sk) ? [1, 1.03] : null;
  },
  soul_linker: (m, t) => (t === 'boss' ? [1, 1.3] : null),
  soul_reaper: (m, t) => (t === 'boss' ? [1, 2.05] : null),
  star_emperor: () => [1, 1.25],
  star_gladiator: (m, t, sk) => (sk === 'new_moon_kick' && t === 'boss' ? null : [1, 1.6]),
  super_novice: () => [1, 1.5 * 1.098726],
  sura: () => [1, 1.15],
  swordsman: () => [1, 1.1],
  wizard: (m) => (m === 'wb' ? both(6) : null),
};
// 同一下攻擊直接追加的傷害（佔該下傷害的比例 [平時, 最高]），折減用 mech 的 key。
const ADDED = {
  crusader: { grand_cross: (m, t) => (inField(m) && t === 'boss' ? [0, 1] : null) },
  genetic: {
    cart_cannon: (m) => (m === 'wb' ? null : [0, 3.15]),
    cart_revolution: (m) => (m === 'wb' ? null : [0, 0.15]),
    cart_tornado: (m) => (m === 'wb' ? null : [0, 0.15]),
  },
  merchant: { cart_revolution: (m, t) => (m === 'bd' && t === 'boss' ? null : [0, 0.15]), key: 'mark' },
  wizard: { jupitel_thunder: (m) => (m === 'wb' ? null : both(5)), key: 'jup' },
};
// 不能換算成單一倍率的追加攻擊與條件，用文字說明。
const KICKS = (rate, n) => '踢技冷卻時，普攻有 ' + rate + ' 機率自動踢一下（60% 傷害）；每次間隔 5 秒內，滿 ' + n + ' 次再接一次迴旋踢（要學會）';
const EMPEROR_KICKS = '踢技冷卻時，普攻有 25% 機率自動踢一下（60% 傷害，與滿月腳追加合計 1 秒最多一次）；每次間隔 5 秒內，連踢 4 次後，第 5 次改放完整威力的迴旋踢（要學會）';
const BUMP = (v) => '被擊退的怪撞到後面的怪，造成 ' + v + ' 傷害';
const AGAIN = '0.55 秒後自動再放一次';
const AXE = '回程打中首領後 8 秒內，去程打中首領都多打一下';
const ORE = '附近只有首領時，追加一次 38% 傷害';
const STIG = '受傷累積聖痕，每層 +10%，最多 10 層（已算進倍率）';
const LOAD3 = '普攻裝彈滿 3 發後，下一次多打一發';
const STAR = '換天體時，附近最多 4 個目標落下流星（4 秒一次）';
const LINK = '換招時 35% 傷害連到附近 3 隻怪；打中首領每層 +21%，最多 5 層（已算進倍率）';
const NOTES = {
  alchemist: { demonstration: AGAIN + '；燃燒中的怪死亡時，附近再丟一瓶（50% 傷害）', summon_flora: AGAIN, acid_terror: '命中時濺射周圍 60% 傷害', call_homunculus: '召喚後 18 秒內，每 6 秒自動丟一次火煙瓶' },
  arch_bishop: { judex: '讚美詩生效時，受傷最多的一個目標 ×3（已算進倍率）' },
  archer: { arrow_shower: BUMP('60%') },
  bard: { arrow_shower: BUMP('50%') },
  blacksmith: { axe_boomerang: AXE, ore_discovery: ORE },
  crusader: { grand_cross: STIG + '（只對首領）；滿 10 層再放一次，附近沒有首領時 5 層就會' },
  genetic: { cart_cannon: '目標每 2 層腐蝕多一發，最多 3 發（已算進倍率）', acid_terror: '命中時濺射周圍 60% 傷害', mammonite: '留下 8 秒印記，推車技能打印記內的怪 +15%（已算進倍率）', demonstration: '0.55 秒後自動再放一次', summon_flora: '0.55 秒後自動再放一次', hells_plant: '0.55 秒後自動再放一次' },
  gunslinger: { triple_action: LOAD3, desperado: '普攻裝彈滿 6 發後施放，打中的目標裡最近 8 個各多打一發' },
  hunter: { claymore_trap: '學會閃電衝擊時，老鷹撲擊陷阱周圍，造成 33% 傷害', arrow_shower: BUMP('50%') },
  kagerou: { cross_slash: '飛鏢、飛刀、風魔飛鏢、八方苦無命中累積忍印，滿 3 印再放一次' },
  knight: { charge_attack: '撞到怪後，已學會的連刺攻擊、怪物互擊會自動接上', bowling_bash: '往後連撞最多 3 隻怪，各受同等傷害' },
  mage: { firebolt: '每放 3 次，追加一次 50% 傷害', coldbolt: '每放 3 次，追加一次 50% 傷害', lightning: '每放 3 次，追加一次 50% 傷害', thunderstorm: '每 1.2 秒自動在身邊放一次 54% 傷害，對首領無效' },
  mechanic: { arms_cannon: '機關砲臂命中累積熱度，滿 12 自動多開一砲；臂砲先前打中過時，再追加 2 發，各約平常傷害的 65%（世界王改為 7 秒內 ×2，已算進倍率）', axe_boomerang: AXE, ore_discovery: ORE },
  merchant: { mammonite: '留下 6 秒印記，手推車攻擊打印記內的怪 +15%（已算進倍率）' },
  monk: { chain_combo: '命中時縮短猛龍誇強的冷卻' },
  ninja: { shuriken: '滿 3 個忍印時多射 2 個小怪', lightning_strike: '消耗忍印，每印再放一次，最多 3 次', flaming_petals: '消耗忍印，每印再放一次，最多 3 次' },
  priest: { sanctuary: '站在光耀之堂內治療時，對最強的敵人追加神聖之光（12% 傷害，首領 43%）' },
  ranger: { warg_strike: '同一次施放咬中同一目標 2 次後，再咬一次，旁邊的怪受 50% 傷害；6 秒後冷卻歸零', aimed_bolt: '座狼咬過 1.5 秒內的目標，再受一次同等傷害（世界王改為固定倍率，已算進倍率）', arrow_shower: BUMP('50%') },
  rebellion: { triple_action: LOAD3, desperado: '普攻裝彈滿 6 發後施放，打中的目標裡最近 8 個各多打一發', round_trip: '子彈追蹤被緋紅標記的目標；彈匣滿 6 發時才是最多段' },
  rogue: { back_stab: '學會潛擊時，落地掃周圍一圈，造成潛擊 50% 傷害' },
  shadow_chaser: { back_stab: '學會潛擊時，落地掃周圍一圈，造成潛擊 50% 傷害', reproduce: '對小怪追加 20% 傷害', triangle_shot: '目標被複製的技能控制時（定住、致盲等），追加 50% 傷害' },
  royal_guard: { grand_cross: STIG, cannon_spear: '學會大地衝擊時，落地引爆 3 次，各 35% 傷害；盾壓冷卻歸零' },
  rune_knight: { charge_attack: '撞到怪後，已學會的連刺攻擊、百槍刺、怪物互擊、龍息會自動接上；撞到首領時，約 1 秒後再放一次百槍刺', hundred_spear: '每下間隔 0.3 秒內接連打中首領時，每 5 下多打 2 下', bowling_bash: '往後連撞最多 3 隻怪' },
  sage: { heavens_drive: '站在元素領域內 ×1.4（已算進倍率），冷卻也變快', volcano: '施放時追加 2 次崩裂術（350% 傷害，對首領無效）', deluge: '施放時追加 2 次崩裂術（350% 傷害，對首領無效）' },
  soul_linker: { esma: '換招時 30% 傷害連到附近 2 隻怪；打中首領每層 +6%，最多 5 層（已算進倍率）', estin: '換招時 30% 傷害連到附近 2 隻怪；打中首領每層 +6%，最多 5 層（已算進倍率）', estun: '換招時 30% 傷害連到附近 2 隻怪；打中首領每層 +6%，最多 5 層（已算進倍率）', tornado_kick: KICKS('25%', 5), heel_drop: KICKS('25%', 5), roundhouse: KICKS('25%', 5) },
  soul_reaper: { esma: LINK, estin: LINK, estun: LINK, eswhoo: LINK, espa: LINK + '；滿 5 層後再打中首領，追加一次 7 倍傷害並重新累積', tornado_kick: KICKS('15%', 5), heel_drop: KICKS('15%', 5), roundhouse: KICKS('15%', 5) },
  star_emperor: { new_moon_kick: '第一個目標追加 130% 傷害', full_moon_kick: '40% 機率再放一次（與自動踢合計 1 秒最多一次）', flash_kick: '10 秒內放過太陽與月亮招式時，第一個目標追加 200% 傷害', tornado_kick: EMPEROR_KICKS, heel_drop: EMPEROR_KICKS, roundhouse: EMPEROR_KICKS },
  star_gladiator: { warmth_sun: STAR, solar_burst: STAR, full_moon_kick: STAR, new_moon_kick: STAR + '；第一個目標追加 130% 傷害（首領 144%）；換天體的加成對首領無效', tornado_kick: KICKS('25%', 5), heel_drop: KICKS('25%', 5), roundhouse: KICKS('25%', 5) },
  taekwon: { heel_drop: KICKS('40%', 4), tornado_kick: KICKS('40%', 4), roundhouse: KICKS('40%', 4) },
  super_novice: { '*': '每次換成不同職業系的招式，傷害 +10%，最多 +50%（已算進倍率）；換滿 6 次後，下一招多半會再放一次（移動技能除外），層數退回 3 層' },
  warlock: { tetra_vortex: '最多追加 25% 傷害，已有進階三轉增幅時較少' },
  wizard: { meteor_storm: '打中凍結的敵人時，再受一次同等傷害', fire_pillar: '打中凍結的敵人時，再受一次同等傷害' },
};
// 每種追加攻擊在各模式的折減都不同（逐機制、逐配裝），無法用一行概括，所以說明只寫第一～五章。
const EXTRA_SCOPE = '以下額外效果以第一～五章為準，在無際、副本、世界王可能減弱或沒有';
/** 一個技能在某模式對首領或小怪的倍率 [平時, 滿足條件時最高]。 */
function damage(job, row, mode, type) {
  if (!row.modes[mode]) return [1, 1];
  const bd = mode === 'bd' ? row.bd : null;
  const table = type === 'boss' ? bd?.bossTbl ?? row.bossTbl : bd?.mobMul ?? Math.max(1, row.mobMul ?? 1);
  const limited = mode === 'raid' || mode === 'wb';
  const c = limited ? clampOf(row.clamp?.[mode] ?? job.clamp?.[mode], type) : bd?.c ? clampOf(bd.c, type) : 1;
  const base = row.coefMul * table;
  const dyn = (row.dynMax > 1 && DYN[job.job](mode, type, row.skill)) || [1, 1];
  assert.ok(dyn[0] >= 1 && dyn[0] <= dyn[1] && (dyn[1] === 1 || dyn[1] <= row.dynMax + 1e-9), 'Dynamic multiplier over limit ' + job.job + ' ' + row.skill);
  const extra = ADDED[job.job]?.[row.skill]?.(mode, type) || [0, 0];
  const mech = job.mech?.[ADDED[job.job]?.key]?.[mode];
  const ec = limited ? clampOf(mech ?? job.clamp?.[mode], type) : c;
  return dyn.map((d, i) => boosted(base * d) * (1 + extra[i] * ec));
  function boosted(value) {
    if (!(c > 0)) return 1;
    let f = 1 + (Math.min(TOTAL_MAX, value) - 1) * c;
    if (mode === 'wb') f *= row.wbMul >= 1 && row.wbMul <= 2 ? row.wbMul : 1;
    const top = limited ? job.cap?.[mode] : null;
    return top >= 1 && f > top ? top : f;
  }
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
  const note = NOTES[job.job]?.[row.skill] ?? NOTES[job.job]?.['*'];
  if (note) out.push(...note.split('；'));
  if (row.cost) out.push('自身扣血 ' + X(row.cost.manual) + (row.cost.auto === 0 ? '，自動追加的不扣血' : ''));
  return out;
}
function boostOf(job) {
  const groups = new Map();
  for (const row of job.rows) assert.equal(row.dynMax > 1, row.dynMax > 1 && !!DYN[job.job], 'Unreviewed dynamic multiplier ' + job.job);
  const extraIds = Object.keys(NOTES[job.job] || {}).filter((id) => id !== '*' && !job.rows.some((r) => r.skill === id));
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
  // 只有追加攻擊、沒有倍率列的技能。
  for (const id of extraIds) {
    const effects = NOTES[job.job][id].split('；');
    const same = rows.find((r) => r.extraOnly && r.effects.join() === effects.join());
    const skill = { id, name: skillName.get(id) ?? assert.fail('Unnamed skill ' + id) };
    if (same) same.skills.push(skill);
    else rows.push({ skills: [skill], field: '不加成', raid: '不加成', worldBoss: '不加成', effects, extraOnly: true });
  }
  for (const r of rows) delete r.extraOnly;
  const idle = (r) => !r.effects.length && [r.field, r.boundless ?? '不加成', r.raid, r.worldBoss].every((t) => t === '不加成');
  const extra = NOTES[job.job] && EXTRA_SCOPE;
  return { summary: job.name.zh, ...(extra && { extra }), rows: rows.filter((r) => !idle(r)) };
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
// 4b. 副本裝備清單與屬性倍率
// =========================================================================
// 副本預覽的 pool 最多列 80 件；圖書館清單前段與預覽完全相同，多出的裝備另記於 libraryGear。
const previews = [], libraries = [];
walk(main, (n) => {
  if (!ts.isPropertyAssignment(n) || !ts.isStringLiteral(n.name) || n.name.text !== 'raids') return;
  if (ts.isArrayLiteralExpression(n.initializer)) libraries.push(main.literal(n.initializer));
  else if (ts.isObjectLiteralExpression(n.initializer) && n.initializer.properties.some((p) => p.name?.text === 'r1')) previews.push(main.literal(n.initializer));
});
const preview = only(previews.filter((p) => p.r1.pool), 'raid preview');
const library = libraries.filter((list) => list[0]?.rid === 'r1' && list[0].ids);
assert.ok(library.length >= 1, 'Raid library list missing');
for (const list of library) assert.deepEqual(list.map((r) => [r.rid, r.ids]), library[0].map((r) => [r.rid, r.ids]), 'Raid library lists differ');
assert.deepEqual(library[0].map((r) => r.rid), raids.raids.map((r) => r.id));
const registered = new Set([...catalog.items.map((i) => i.id), ...Object.keys(raids.extraItems).map(Number)]);
raids.libraryGear = {};
for (const raid of raids.raids) {
  const { ids, tier } = library[0].find((r) => r.rid === raid.id);
  const { pool } = preview[raid.id];
  assert.equal(tier, raid.tier);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.slice(0, pool.length), pool, 'Preview is not a prefix of the library list ' + raid.id);
  assert.ok(ids.every((id) => registered.has(id)), 'Unknown raid equipment ' + raid.id);
  raid.gear = ids;
  if (ids.length > pool.length) raids.libraryGear[raid.id] = ids.slice(pool.length);
}

// 倍率表 F[(攻擊 * 10 + 防禦) * 4 + (Lv - 1)]；速查只用最高的 Lv4。
const eleCfg = iife(main, 'eleRuntime', 0);
assert.equal(eleCfg.F.length, eleCfg.E.length ** 2 * 4);
bd1.elementRates = {
  level: 4,
  names: eleCfg.NZ,
  percent: eleCfg.E.map((_, atk) => eleCfg.E.map((__, def) => Math.round(eleCfg.F[(atk * eleCfg.E.length + def) * 4 + 3] * 100)).join(' ')),
};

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
  put('src/data/hans-raids.json', raids),
  put('src/data/hans-gear-sets.json', gearSets),
  put('src/data/hans-mvp-descriptions.json', descriptions),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
  put('docs/HANS_SOURCE_AUDIT.json', audit),
];
for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);
console.log({ items: catalog.items.length, artUpdated, sets: rawSets.length, jobs: specs.length, notes: releases.map((r) => r.notes.length) });
