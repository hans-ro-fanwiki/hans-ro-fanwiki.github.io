// HANS V0.35.0（hans-20261224b）靜態增量匯入：15 張異●卡片、15 張前面章節卡的新效果、公告，以及職業增幅說明更正。
// 只以 TypeScript AST 讀取字面值，不執行上游程式碼；快照先驗 SHA-256，全部檢查通過才寫檔，可重複執行。
// 職業增幅表由 import-hans-v0340.cjs 產生；重跑它之後要再跑一次本檔。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0350_SOURCE.json');
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);
function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}
const main = inspect(readVerified(source.main), source.main.file);
const soul = inspect(readVerified(source.soul), source.soul.file);
const manifest = JSON.parse(readVerified(source.manifest));
const news = JSON.parse(readVerified(source.news)).news;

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
  (function visit(n) {
    if (ts.isCallExpression(n) && ts.isParenthesizedExpression(n.expression)) {
      const inner = n.expression.expression;
      if (ts.isFunctionExpression(inner) && inner.name?.text === fnName) found.push(client.literal(n.arguments[index]));
    }
    ts.forEachChild(n, visit);
  })(client.ast);
  return only(found, fnName);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byNum = (a, b) => a - b;

const newIds = Object.keys(source.aberrantCards).map(Number);
const oldIds = Object.keys(source.quarterCards).map(Number);
const touched = new Set([...newIds, ...oldIds]);
assert.equal(touched.size, 30);

const levels = iife(main, 'cmRuntime', 0);
const heroText = iife(main, 'heroCt', 5);
// 舊卡 → 指定原卡：與用戶端的宿主對照表逐組比對。
const hosts = iife(main, 'cmRuntime', 5).wk;
assert.deepEqual(Object.fromEntries(Object.entries(hosts).map(([id, [base]]) => [id, base])), source.quarterCards, 'Quarter card mapping changed');
const meta = nested(soul, 'RO_CMB', 'T');
const abilities = getJson('src/data/hans-card-abilities.json');
const model = getJson('src/data/hans-card-model.json');
const cardSets = getJson('src/data/hans-card-sets.json');
const descriptions = getJson('src/data/hans-mvp-descriptions.json');
const links = getJson('src/data/hans-v02840.json');
const fusion = getJson('src/data/hans-card-fusion.json');
const catalog = getJson('public/data/catalog.json');

// =========================================================================
// 1. 特殊能力與戰力：全表比對，只允許這 30 張新增
// =========================================================================
for (const id of new Set([...Object.keys(levels), ...Object.keys(abilities)])) {
  if (!touched.has(Number(id))) { assert.ok(same(levels[id], abilities[id]?.levels), 'Unreviewed ability change ' + id); continue; }
  assert.equal(levels[id].length, 22, 'Ability levels ' + id);
  abilities[id] = { discovery: meta[id]?.d || 0, levels: levels[id] };
}
for (const key of ['MX', 'MV2', 'CHM', 'RF', 'MC']) {
  const table = nested(main, 'RO_CARDFLOOR', key);
  for (const id of new Set([...Object.keys(table), ...Object.keys(model[key])])) {
    if (!touched.has(Number(id))) { assert.ok(same(table[id], model[key][id]), 'Unreviewed card score change ' + key + ' ' + id); continue; }
    assert.ok(['MX', 'MV2'].includes(key) && table[id].length === 22, 'Unexpected score table ' + key + ' ' + id);
    model[key][id] = table[id];
  }
}
for (const id of touched) assert.ok(model.MX[id] && model.MV2[id], 'Missing score ' + id);
for (const [id, text] of Object.entries(descriptions.descriptions)) assert.deepEqual(meta[id].zh, text, 'Card text changed ' + id);
Object.assign(descriptions, { reviewedAt: source.date, version: source.version, soulSha256: source.soul.sha256 });

// =========================================================================
// 2. 說明：與遊戲 heroCt.fill 相同的取位方式
// =========================================================================
const fill = (text, params) => text.replace(/\{(\w+)(%?)\}/g, (all, key, pct) => {
  assert.ok(Number.isFinite(params[key]), 'Missing parameter ' + key);
  return pct ? Number((params[key] * 100).toFixed(2)) + '%' : String(Number(params[key].toFixed(2)));
});
for (const id of touched) {
  const template = heroText.ft[id]?.[0];
  const limit = heroText.pf[id]?.[0];
  const share = heroText.wk[id]?.[0];
  assert.ok(template, 'Missing template ' + id);
  assert.equal(share, oldIds.includes(id) ? '每張 25%，可跟原卡相加' : undefined, 'Share note ' + id);
  // 有兩張的對戰限制欄是整段改寫的敘述：與填好數值的說明只差括號內的附註，不重複接上。
  const replaces = source.limitReplacesText.includes(id);
  assert.equal(replaces, !!limit?.startsWith('【'), 'Limit format ' + id);
  if (replaces) assert.ok(levels[id].every((row) => same(row, levels[id][0])), 'Fixed text on a scaling card ' + id);
  // 遊戲只寫「原卡」，這裡補上是哪一張。
  const baseName = share && only(catalog.cards.filter((c) => c.id === source.quarterCards[id]), 'base card ' + id).name;
  const tail = [limit, share?.replace('原卡', '原卡（' + baseName + '）')].filter((text) => text && !(replaces && text === limit));
  cardSets.special[id] = levels[id].map((row) => {
    const filled = fill(template, row);
    if (replaces) assert.ok(limit.startsWith(filled.replace(/）$/, '')), 'Rewritten text differs ' + id);
    const line = [replaces ? limit : filled, ...tail].join('。');
    assert.doesNotMatch(line, /[{}]|undefined|NaN/);
    return line;
  });
  if (heroText.lk[id]) links.links[id] = heroText.lk[id][0];
  if (heroText.mc[id]) links.mercCardNotes[id] = heroText.mc[id][0];
}
for (const [id, text] of Object.entries(links.links)) assert.ok((heroText.lk[id] || heroText.lk[cardSets.hero[id]])?.[0].includes(text), 'Link text changed ' + id);

// =========================================================================
// 3. 異●卡片登錄
// =========================================================================
const labels = getJson('src/data/hans-stat-labels.json');
const statOf = {
  Y: 'damageMult', aa: 'haste', la: 'armor', ca: 'damageReduction', ga: 'speedMult', Ee: 'critChance', ua: 'flee', mt: 'regen', Js: 'stunChance',
  mn: 'zenyMult', Fn: 'expMult', za: 'critMult', Sp: 'int', ON: 'pierceChance', IA: 'dotDmg',
};
const flat = new Set(['armor', 'int']);
const points = new Set(['haste']);
const stages = new Map(catalog.stages.map((s) => [s.id, s]));
const monsters = new Map(catalog.monsters.map((m) => [m.id, m]));
const registrations = new Map(soul.calls(['Me']).map((r) => [r.args[0], r]));
const known = new Set([...catalog.cards.map((c) => c.id), ...newIds]);
assert.deepEqual([...registrations.keys()].sort(byNum), [...known].sort(byNum), 'Card registration list changed');
const newCards = newIds.map((id) => {
  const row = registrations.get(id);
  const [originalName, monsterKey, slot] = describe(row);
  const base = monsters.get(source.aberrantCards[id]);
  assert.ok(base && !base.boss, 'Base monster ' + id);
  assert.equal(monsterKey, 'ab_' + base.id, 'Monster key ' + id);
  const refs = base.stages.filter((s) => !s.boss && stages.get(s.id) && !stages.get(s.id).story);
  assert.ok(refs.length, 'No stage for ' + base.id);
  assert.ok(manifest.cards[id]?.image, 'Missing art ' + id);
  const effects = row.effectCalls.filter((e) => e.fn !== 'RO_CMB').map((e) => {
    assert.ok(statOf[e.fn] && Number.isFinite(e.value), 'Unknown modifier ' + JSON.stringify(e));
    return { stat: statOf[e.fn], value: e.value };
  });
  return {
    id, name: '異●' + base.name + '卡片', originalName, monsterId: base.id, equipSlot: slot,
    bonuses: effects.map(formatEffect), effects, bossRank: 'mini', gsFloorRank: 'normal', tags: [],
    sources: [{
      sourceType: 'monsterDrop', monsterId: base.id,
      stageRefs: refs.map((s) => ({ stageId: s.id, boss: false, verified: true, verificationState: 'official' })),
      verificationState: 'official',
      evidence: { file: source.soul.file, hash: source.soul.sha256, kind: 'hans-static-registration', key: 'Me:' + id },
      detail: '一般關卡的' + base.name + '有機會掉落；機率未公開',
    }],
    image: { assetId: String(id), officialPath: manifest.cards[id].image, rights: 'not-cleared', renderAllowed: false },
    fieldProvenance: { registration: 'official', name: 'official', effects: 'official' },
  };
});
const announced = only(news.filter((n) => n.ver === 'V0.35.0'), 'V0.35.0').highlights.find((l) => l.startsWith('[新增] 異●卡片'));
assert.deepEqual(announced.match(/15 種怪物（([^）]+)）/)[1].split('、').sort(), newCards.map((c) => monsters.get(c.monsterId).name).sort());
catalog.cards = [...catalog.cards.filter((c) => !newIds.includes(c.id)), ...newCards].sort((a, b) => a.id - b.id);
assert.equal(catalog.cards.length, 482);

function describe(row) {
  const strings = row.args.slice(1).filter((a) => typeof a === 'string');
  const slot = strings.find((s) => ['weapon', 'shield', 'armor', 'garment', 'shoes', 'accessory', 'headgear'].includes(s));
  const monster = strings.find((s) => s.startsWith('ab_'));
  const name = strings.find((s) => / Card$/.test(s)) || manifest.cards[row.args[0]].name;
  assert.ok(slot && monster && name, 'Registration shape ' + JSON.stringify(row.args));
  return [name, monster, slot];
}
function formatEffect({ stat, value }) {
  const isPoint = points.has(stat);
  const unit = flat.has(stat) || isPoint ? '' : stat === 'regen' ? ' HP/s' : '%';
  const n = Number(((unit === '%' || isPoint ? 100 : 1) * value).toFixed(2));
  assert.ok(labels[stat]?.label, 'Missing stat label ' + stat);
  return labels[stat].label + ' ' + (n >= 0 ? '+' : '') + n + unit;
}

// =========================================================================
// 4. 合成分級：異●卡片走小王規則
// =========================================================================
const cl = nested(main, 'RO_CARDFLOOR', 'CL');
for (const id of newIds) assert.equal(cl[id], 'mini', 'Fusion tier ' + id);
for (const id of oldIds) assert.equal(cl[id] === 'mini', fusion.tiers.mini.includes(id), 'Fusion tier ' + id);
fusion.tiers.mini = [...new Set([...fusion.tiers.mini, ...newIds])].sort(byNum);
assert.deepEqual(Object.keys(cl).filter((id) => cl[id] === 'mini').map(Number).sort(byNum), fusion.tiers.mini);

// =========================================================================
// 5. 職業增幅說明更正：對照「職業平衡」公告與 RO_JB 回呼
// =========================================================================
const SCOPE = '以下額外效果以第一～五章為準，在無際、副本、世界王可能減弱或沒有';
const STAGE = '不諧和音打中時疊 1 層舞台（每 0.4 秒最多 1 層），每層 +5%，最多 4 層，2 秒沒疊就歸零（已算進倍率）';
const FIELD = '站在元素領域內，崩裂術、地震術與兩種領域冷卻 −25%';
const SWAP = '換天體時傷害 +60%，3 秒最多一次（已算進倍率）';
// [職業, 技能（null＝整職業每列）, 舊字串（null＝新增一項）, 新字串]
const FIXES = [
  ['swordsman', 'bash', null, '怒爆後 10 秒內 +10%（已算進倍率）；短劍普攻不加成'],
  ['royal_guard', 'cannon_spear', '盾壓冷卻歸零', '盾壓冷卻歸零，每秒最多一次'],
  ['rune_knight', 'charge_attack', null, '撞到一般怪時，自動接上的招式是 75% 傷害'],
  ['mage', 'firebolt', '每放 3 次，追加一次 50% 傷害', '同一招每放 3 次，追加一次 50% 傷害'],
  ['sage', 'heavens_drive', '站在元素領域內 ×1.4（已算進倍率），冷卻也變快', '站在元素領域內 ×1.4（已算進倍率）'],
  ['sage', 'heavens_drive', null, FIELD],
  ['sage', 'volcano', null, FIELD],
  ['sorcerer', 'firebolt', null, '元素精靈在場 12 秒內，同元素法術 +3%（已算進倍率）'],
  ['archer', 'arrow_rain', '段數 10 → 14', '箭數 12 → 16（1 級時）'],
  ['bard', 'dissonance', null, STAGE],
  ['minstrel', 'dissonance', null, STAGE],
  ['arch_bishop', 'judex', '讚美詩生效時，受傷最多的一個目標 ×3（已算進倍率）', '讚美詩生效時，受傷最多的一個目標第 2、3 道各 ×3，三道合計等於 7 道（已算進倍率）'],
  ['monk', 'chain_combo', '命中時縮短猛龍誇強的冷卻', '每打中一下，猛龍誇強冷卻 −0.1 秒'],
  ['sura', 'tiger_cannon', null, '身邊每顆蓄氣 +5%，最多 3 顆，不會用掉（已算進倍率）'],
  ['merchant', 'mammonite', '留下 6 秒印記，手推車攻擊打印記內的怪 +15%（已算進倍率）', '留下 6 秒印記，最多 4 個，手推車攻擊打印記內的怪 +15%（已算進倍率）'],
  ['genetic', 'acid_demonstration', null, '每瓶讓目標腐蝕 +1 層，最多 14 層，持續 10 秒'],
  ['star_gladiator', 'warmth_sun', null, SWAP],
  ['star_gladiator', 'new_moon_kick', '換天體的加成對首領無效', '身邊有首領時，換天體不加傷害'],
  ['star_gladiator', 'new_moon_kick', null, SWAP],
  ['star_gladiator', 'falling_star', null, SWAP],
  ['star_emperor', 'warmth_sun', null, '換天體時傷害 +25%（已算進倍率）'],
  ['star_emperor', 'full_moon_kick', null, '換天體時傷害 +25%（已算進倍率）'],
  ['star_emperor', 'new_moon_kick', null, '換天體時傷害 +25%（已算進倍率）'],
  ['star_emperor', 'nova_explosion', null, '換天體時傷害 +25%（已算進倍率）'],
  ['star_emperor', 'flash_kick', '段數 2 → 6（副本 3、世界王 5）', '星之印記：附近多標記 2 → 6 個敵人（副本 3、世界王 5）'],
  ['star_emperor', 'flash_kick', null, '換天體時傷害 +25%（已算進倍率）'],
  ['super_novice', 'bash', '每次換成不同職業系的招式，傷害 +10%，最多 +50%（已算進倍率）', '每換一次不同職業系的招式疊 1 層，每層傷害 +10%，最多 +50%；6 秒沒換掉 1 層；三轉階段再 ×1.1（已算進倍率）'],
  ['super_novice', 'bash', '換滿 6 次後，下一招多半會再放一次（移動技能除外），層數退回 3 層', '疊到第 6 層時退回 3 層，下一招會再放一次（移動技能除外；同一秒已命中 30 次時不會放）'],
  // 次數欄位實際控制的東西：目標、波、把、瓶、發（照公告的單位）。
  ...['soul_linker', 'soul_reaper'].flatMap((job) => [
    [job, 'esma', '段數 1 → 2（副本 1、世界王 1）', '目標 1 → 2 個（副本 1、世界王 1）'],
    [job, 'esma', '光束數量 ×1.25', '每個目標的連數 ×1.25（四捨五入）'],
    [job, 'estin', '段數 1 → 3（副本 1、世界王 2）', '波數 1 → 3（副本 1、世界王 2）'],
  ]),
  ['blacksmith', 'axe_boomerang', '段數 1 → 2（副本 1）', '一次丟 1 → 2 把（副本 1）'],
  ['mechanic', 'axe_boomerang', '段數 1 → 2（副本 1）', '一次丟 1 → 2 把（副本 1）'],
  ['mechanic', 'vulcan_arm', '段數 5 → 9（副本 5）', '發數 5 → 9（副本 5）'],
  ['genetic', 'acid_demonstration', '段數 5 → 7（副本 5）', '瓶數 5 → 7（副本 5）'],
  ['rebellion_rank3', 'round_trip', '段數 12 → 15（副本 12、世界王 12）', '發數 12 → 15（副本 12、世界王 12）'],
];
// 摘要與實際條件不符的職業：交替兩個職業系也會疊層，不必六系都換過。
const SUMMARIES = { super_novice: '百家輪轉：輪流換不同職業系的招式，越換越強' };
const COMET = { skills: [{ id: 'comet', name: '彗星術' }], field: '不加成', raid: '不加成', worldBoss: '不加成', effects: ['放出元素法球後，下一次彗星術詠唱時間 −50%'] };
function fixBoost(families) {
  const jobs = new Map(families.flatMap((f) => f.jobs).map((j) => [j.id, j]));
  for (const [jobId, skill, from, to] of FIXES) {
    const job = jobs.get(jobId);
    const row = only(job.boost.rows.filter((r) => r.skills.some((s) => s.id === skill)), jobId + ' ' + skill);
    if (!row.effects.includes(to)) {
      if (from) {
        assert.ok(row.effects.includes(from), 'Text to correct not found: ' + jobId + ' ' + from);
        row.effects[row.effects.indexOf(from)] = to;
      } else row.effects.push(...to.split('；').filter((text) => !row.effects.includes(text)));
    }
    job.boost.extra ??= SCOPE;
  }
  for (const [id, summary] of Object.entries(SUMMARIES)) jobs.get(id).boost.summary = summary;
  const warlock = jobs.get('warlock').boost.rows;
  if (!warlock.some((r) => r.skills.some((s) => s.id === 'comet'))) warlock.push(COMET);
  return families;
}

// =========================================================================
// 6. 公告：同為 V0.34.0 的「職業平衡」以日期當版本代號
// =========================================================================
const notesOf = (entry) => entry.highlights.filter((line) => !line.startsWith('### '));
function mergeReleases(file) {
  const doc = getJson(file);
  const prior = only(doc.releases.filter((r) => r.version === '0.34.0'), '0.34.0');
  const releases = source.releases.map((want) => {
    const entry = only(news.filter((n) => n.ver === want.ver && n.title === want.title), want.title);
    assert.equal(entry.date, source.date);
    const notes = notesOf(entry);
    assert.equal(notes.length, want.notes, want.title);
    const base = want.version === '0.34.0' ? prior : { pending: [], changes: [], families: [] };
    return { version: want.version, date: entry.date, title: entry.title, notes, pending: base.pending, changes: base.changes, families: want.version === '0.34.0' ? fixBoost(base.families) : base.families };
  });
  doc.checkedAt = source.date;
  doc.releases = [...releases, ...doc.releases.filter((r) => !releases.some((a) => a.version === r.version))];
  assert.equal(new Set(doc.releases.map((r) => r.version)).size, doc.releases.length);
  return doc;
}

// =========================================================================
// 7. 來源稽核
// =========================================================================
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const previous = audit.mechanicsLatest.directory === source.directory ? audit.mechanicsLatest.previous : audit.mechanicsLatest;
assert.equal(previous.directory, 'hans-20261224');
audit.mechanicsLatest = {
  date: source.date, version: source.version, directory: source.directory,
  scope: 'V0.35.0：新增 15 張異●卡片，15 張前面章節卡片各加入指定卡片 25% 的效果；外觀欄、坐騎外觀與鍛造發光只影響外觀。其他卡片、裝備、技能、怪物與 37 個職業的增幅登錄不變。',
  cardIds: [...touched].sort(byNum), itemIds: [], main: source.main, soul: source.soul, manifest: source.manifest, previous,
};

const put = (rel, data) => [path.join(root, rel), JSON.stringify(data, null, 2) + '\n'];
const outputs = [
  put('public/data/catalog.json', catalog),
  put('src/data/hans-card-abilities.json', abilities),
  put('src/data/hans-card-model.json', model),
  put('src/data/hans-card-sets.json', cardSets),
  put('src/data/hans-card-fusion.json', fusion),
  put('src/data/hans-mvp-descriptions.json', descriptions),
  put('src/data/hans-v02840.json', links),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
  put('docs/HANS_SOURCE_AUDIT.json', audit),
];
if (process.env.DRY_RUN) { console.log(newCards.map((c) => [c.id, c.name, c.originalName, c.equipSlot, c.bonuses.join('／'), c.sources[0].stageRefs.map((r) => r.stageId).join()].join(' ')).join('\n')); process.exit(0); }
for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);
console.log({ cards: catalog.cards.length, added: newIds.length, extended: oldIds.length, notes: source.releases.map((r) => r.notes) });
