// V0.36.0 副本卡增量。四檔驗證完成後才解析，所有比對通過才寫入。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0360_SOURCE.json');
const directory = path.join(root, 'evidence', source.directory);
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
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
const levels = iife(main, 'cmRuntime', 0);
const heroText = iife(main, 'heroCt', 5);
const meta = nested(soul, 'RO_CMB', 'T');
const abilities = getJson('src/data/hans-card-abilities.json');
const model = getJson('src/data/hans-card-model.json');
const descriptions = getJson('src/data/hans-mvp-descriptions.json');
const links = getJson('src/data/hans-v02840.json');
const catalog = getJson('public/data/catalog.json');

function callArg(client, fnName, index) {
  const found = [];
  (function visit(n) {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === fnName) {
      found.push(client.literal(n.arguments[index]));
    }
    ts.forEachChild(n, visit);
  })(client.ast);
  return only(found, fnName);
}
const rawRfk = callArg(soul, 'RFK', 1);
const raidStatFactors = {};
for (const [idKey, entries] of Object.entries(rawRfk)) {
  const id = Number(idKey);
  const card = catalog.cards.find(c => c.id === id);
  assert.ok(card, 'Missing RFK card ' + idKey);
  const factors = {};
  for (const [stat, factor] of entries) {
    assert.ok(card.effects.some(e => e.stat === stat), 'Missing RFK stat ' + idKey + '.' + stat);
    assert.ok(Number.isFinite(factor) && factor > 0, 'Invalid RFK factor ' + idKey + '.' + stat);
    if (factor !== 1) factors[stat] = factor;
  }
  if (Object.keys(factors).length) raidStatFactors[idKey] = factors;
}
model.raidStatFactors = raidStatFactors;
const abilityCapNotes = {};
for (const [idKey, byLevel] of Object.entries(heroText.cap)) {
  const zhByLevel = {};
  for (const [lv, pair] of Object.entries(byLevel)) {
    assert.ok(Array.isArray(pair) && typeof pair[0] === 'string' && pair[0].length > 0, 'Invalid cap note ' + idKey + ':' + lv);
    zhByLevel[lv] = pair[0];
  }
  if (Object.keys(zhByLevel).length) abilityCapNotes[idKey] = zhByLevel;
}
links.abilityCapNotes = abilityCapNotes;

const { cardIds, abilityIds } = source;
assert.equal(catalog.server, 'hans');
assert.ok(['0.35.0', source.version].includes(audit.mechanicsLatest.version));
assert.ok(cardIds.every(id => catalog.cards.some(card => card.id === id)));
assert.equal(new Set(cardIds).size, 12);
assert.equal(new Set(abilityIds).size, 8);
const merc = iife(main, 'cmRuntime', 5).mo;
assert.deepEqual(Object.keys(merc).map(Number), abilityIds);
assert.deepEqual(Object.fromEntries(Object.entries(heroText.mc).map(([id, texts]) => [id, texts[0]])), links.mercCardNotes);
const notes = Object.values(links.mercCardNotes);
assert.equal(notes.filter(text => text === '不適用傭兵').length, 27);
assert.equal(notes.filter(text => text === '插在傭兵身上時，代價由主人承擔').length, 7);
assert.deepEqual(Object.keys(levels), Object.keys(abilities));
for (const [key, rows] of Object.entries(levels)) {
  const id = Number(key);
  if (abilityIds.includes(id)) {
    assert.equal(rows.length, 22);
    assert.equal(meta[id].zh.length, 22);
    assert.equal(merc[id].length, 22);
    assert.deepEqual(rows.slice(0, 12), abilities[id].levels.slice(0, 12));
    if (audit.mechanicsLatest.version === '0.35.0') assert.deepEqual(merc[id], abilities[id].levels);
    assert.deepEqual(meta[id].zh.slice(0, 12), descriptions.descriptions[id].slice(0, 12));
    assert.equal(abilities[id].discovery, meta[id].d || 0);
    abilities[id].levels = rows;
    descriptions.descriptions[id] = meta[id].zh;
  } else assert.deepEqual(rows, abilities[id].levels, 'Ability ' + id);
}
for (const [id, text] of Object.entries(descriptions.descriptions)) assert.deepEqual(meta[id].zh, text, 'Description ' + id);
Object.assign(descriptions, { reviewedAt: source.date, version: source.version, soulSha256: source.soul.sha256 });
for (const key of ['MX', 'MV2', 'CHM', 'RF', 'MC']) {
  const table = nested(main, 'RO_CARDFLOOR', key);
  if (['MX', 'MV2'].includes(key)) {
    assert.equal(table[4145].length, 22);
    assert.deepEqual(table[4145].slice(0, 12), model[key][4145].slice(0, 12));
    model[key][4145] = table[4145];
  }
  assert.deepEqual(table, model[key], key);
}

const labels = getJson('src/data/hans-stat-labels.json');
const statOf = {
  ua:'flee', Ee:'critChance', Ue:'maxHp', ro:'projSpeedMult', Y:'damageMult', ga:'speedMult',
  aa:'haste', la:'armor', mt:'regen', Js:'stunChance', rl:'pickupRadius', ca:'damageReduction',
  Lt:'bossUndeadMult', Ls:'maxHpPct', HA:'revives', ja:'areaMult', ON:'pierceChance', Uy:'dex',
  IA:'dotDmg', Ks:'castHaste', zt:'doubleChance', ls:'bossEliteMult', mn:'zenyMult', za:'critMult',
  Sp:'int', NA:'luk', Fn:'expMult', Dd:'potionMult', qd:'str', _u:'agi', Ld:'regenStill', bu:'regenMoving', Oy:'vit',
};
const points = new Set(['haste','castHaste']);
function formatEffect({ stat, value }) {
  const isPoint = points.has(stat);
  const unit = isPoint ? '' : stat === 'regen' ? ' HP/s' : '%';
  const n = Number(((unit === '%' || isPoint ? 100 : 1) * value).toFixed(2));
  assert.ok(labels[stat]?.label, 'Missing stat label ' + stat);
  return labels[stat].label + ' ' + (n >= 0 ? '+' : '') + n + unit;
}


const rows = soul.calls(['Me']);
const registrations = new Map(rows.map(row => [row.args[0], row]));
assert.equal(rows.length, 482);
assert.deepEqual(new Set(catalog.cards.map(c => c.id)), new Set(registrations.keys()));
assert.equal(catalog.cards.length, rows.length);
for (const card of catalog.cards) {
  const { id } = card;
  const effects = [];
  for (const e of registrations.get(id).effectCalls) {
    if (!e && id === 4001) continue;
    if (['RO_CMB','RO_BSP'].includes(e.fn)) continue;
    assert.ok(statOf[e.fn] && Number.isFinite(e.value), 'Modifier ' + id);
    effects.push({ stat: statOf[e.fn], value: e.value });
  }
  if (cardIds.includes(id)) {
    assert.ok(manifest.cards[id] && effects.length, 'Card ' + id);
    card.effects = effects;
    card.bonuses = effects.map(formatEffect);
  } else assert.deepEqual(effects, card.effects, 'Effects ' + id);
}

const entry = only(news.filter(n => n.ver === 'V' + source.version), source.version);
assert.equal(entry.date, source.date);
assert.equal(entry.highlights.length, source.notes);
assert.equal(entry.highlights[0], '### 更新內容');
function mergeReleases(file) {
  const doc = getJson(file);
  doc.checkedAt = source.date;
  doc.releases = doc.releases.filter(r => r.version !== source.version);
  assert.equal(doc.releases[0].version, '0.35.0');
  doc.releases.unshift({ version: source.version, date: entry.date, title: entry.title, notes: entry.highlights.map(line => line.replace(/^### /, '')), pending: [], changes: [], families: [] });
  assert.equal(new Set(doc.releases.map(r => r.version)).size, doc.releases.length);
  return doc;
}
const previous = audit.mechanicsLatest.directory === source.directory ? audit.mechanicsLatest.previous : audit.mechanicsLatest;
assert.equal(previous.directory, 'hans-20261224b');
audit.mechanicsLatest = {
  date: source.date, version: source.version, directory: source.directory,
  scope: 'V0.36.0：12 張副本卡基礎素質、獸人英雄（4143）副本系列最大 HP 詞條 ×1.5、8 張副本王卡特技與上限提示、別西卜戰力更新。傭兵副本卡沿用原值。',
  cardIds: [...new Set([...cardIds, ...abilityIds])].sort((a,b) => a-b), itemIds: [], main: source.main, soul: source.soul, manifest: source.manifest, previous,
};

const put = (rel, data) => [path.join(root, rel), JSON.stringify(data, null, 2) + '\n'];
const outputs = [
  put('public/data/catalog.json', catalog),
  put('src/data/hans-card-abilities.json', abilities),
  put('src/data/hans-card-model.json', model),
  put('src/data/hans-mvp-descriptions.json', descriptions),
  put('src/data/hans-v02840.json', links),
  put('docs/HANS_BALANCE_RELEASES.json', mergeReleases('docs/HANS_BALANCE_RELEASES.json')),
  put('public/data/balance.json', mergeReleases('public/data/balance.json')),
  put('docs/HANS_SOURCE_AUDIT.json', audit),
];
for (const [file, content] of outputs) fs.writeFileSync(file + '.tmp', content);
for (const [file] of outputs) fs.renameSync(file + '.tmp', file);
