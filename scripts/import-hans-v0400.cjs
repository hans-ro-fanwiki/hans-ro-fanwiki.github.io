// V0.40.0 增量同步：4690 莫洛克化身・憤怒卡片受擊判定、S18 遠征王印六件組減傷再 −7% 與額外掉裝/王卡規則、
// S18/S19 開放待確認、魅影分身（feint_bomb）與 Second Decoy 天賦說明、8 件新武器時裝 AST 驗證、公告與來源審計。
// 檔案驗證 SHA-256 完成後才以 TypeScript AST 靜態讀取，所有斷言通過才寫入；可重複執行且冪等。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const writeJson = (rel, value) => fs.writeFileSync(path.join(root, rel), JSON.stringify(value, null, 2) + '\n', 'utf8');

const source = getJson('docs/HANS_V0400_SOURCE.json');
assert.equal(source.version, '0.40.0');
assert.equal(source.evidenceDir, 'evidence/' + source.directory);
const directory = process.argv[2] || (source.evidenceDir ? path.join(root, source.evidenceDir) : path.join(root, 'evidence', source.directory));

function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}

const [mainText, soulText, manifestText, newsText] = [source.main, source.soul, source.manifest, source.news].map(readVerified);
const news = JSON.parse(newsText).news;
const main = inspect(mainText, source.main.file);
const soul = inspect(soulText, source.soul.file);
const manifest = JSON.parse(manifestText);
assert.ok(manifest && typeof manifest.sprites === 'object', 'Manifest sprites missing');

function propName(node) {
  if (!node) return null;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return node.text;
  return null;
}

function findObjectByKeys(client, requiredKeys) {
  const found = [];
  (function visit(n) {
    if (ts.isObjectLiteralExpression(n)) {
      const names = new Set();
      for (const p of n.properties) {
        if (ts.isPropertyAssignment(p)) {
          const k = propName(p.name);
          if (k) names.add(k);
        }
      }
      if (requiredKeys.every((k) => names.has(k))) {
        found.push(n);
      }
    }
    ts.forEachChild(n, visit);
  })(client.ast);
  return found;
}

function getPropValue(client, objNode, key) {
  for (const p of objNode.properties) {
    if (ts.isPropertyAssignment(p) && propName(p.name) === key) {
      return client.literal(p.initializer);
    }
  }
  return undefined;
}

// 1. 檢查審計鏈前置版本（允許 0.39.0 首次升級，或 0.40.0 重跑冪等）
const audit = getJson('docs/HANS_SOURCE_AUDIT.json');
assert.ok(['0.39.0', source.version].includes(audit.mechanicsLatest.version), 'Unexpected mechanicsLatest: ' + audit.mechanicsLatest.version);

// 2. AST 提取 S18 f18 參數、sw 開關表、tipL.S18.zh 提示文字
const f18Objs = findObjectByKeys(main, ['bossRed2', 'sh4', 'shSecs4', 'shAt4', 'red6', 'red6b', 'drop6', 'share']);
assert.equal(f18Objs.length, 1, 'Expected single f18 object in main AST');
const f18 = main.literal(f18Objs[0]);
assert.equal(f18.red6, 0.06);
assert.equal(f18.red6b, 0.07);
assert.deepEqual(f18.drop6, { gear: 0.1, card: 0.1 });
assert.deepEqual(f18.share, [0.6, 0.75]);

// 僅驗證客戶端接收範圍，無法由此判定伺服器設定或總減傷上限。
let inputChecks = 0;
(function visit(node) {
  if (ts.isVariableDeclaration(node) && node.initializer?.getText(main.ast) === 'num(m.rc6b)') {
    const statement = node.parent.parent;
    const siblings = statement.parent.statements;
    assert.equal(node.name.getText(main.ast), 'b');
    assert.equal(siblings[siblings.indexOf(statement)+1].getText(main.ast), 'S.r6b = b > 0 && b <= 0.12 ? b : 0;');
    inputChecks++;
  }
  ts.forEachChild(node, visit);
})(main.ast);
assert.equal(inputChecks, 1);

const swObjs = findObjectByKeys(main, ['4604', '4605', '4608']);
const swObj = swObjs.map((o) => main.literal(o)).find((o) => o['4604'] === 'card2' && o['4605'] === 'card2' && o['4608'] === 'rset');
assert.ok(swObj, 'Expected sw flag map {4604:card2, 4605:card2, 4608:rset}');

const tipS18Objs = findObjectByKeys(main, ['S18', 'S19']);
const tipL = tipS18Objs
  .map((o) => ({ s18: getPropValue(main, o, 'S18'), s19: getPropValue(main, o, 'S19') }))
  .find((x) => x.s18 && Array.isArray(x.s18.zh) && x.s18.zh.some((line) => line.includes('−6%，再 −7%')));
assert.ok(tipL, 'Expected tipL.S18.zh with −6%，再 −7%');
assert.ok(tipL.s18.zh.some((line) => line.includes('額外 6%～7.5% 機率多得一件王裝備；王卡機率 +10%')));

// 3. AST 提取 4690 莫洛克化身・憤怒卡片 ft["4690"] 範本與 22 列參數，組出完整 22 列特技文字
let ft4690 = null;
let params4690 = null;
(function visit(n) {
  if (ts.isPropertyAssignment(n) && propName(n.name) === '4690' && ts.isArrayLiteralExpression(n.initializer)) {
    const arr = main.literal(n.initializer);
    if (Array.isArray(arr) && arr.length === 2 && typeof arr[0] === 'string' && arr[0].includes('憤怒化身') && arr[0].includes('被護盾吸收的攻擊會算')) {
      ft4690 = arr[0];
    } else if (Array.isArray(arr) && arr.length === 22 && arr[0] && typeof arr[0] === 'object' && arr[0].n === 15 && arr[0].cd === 35) {
      params4690 = arr;
    }
  }
  ts.forEachChild(n, visit);
})(main.ast);
assert.ok(ft4690, 'Expected ft["4690"] template in main AST');
assert.ok(params4690, 'Expected 22 param rows for card 4690 in main AST');
const pct = (v) => +(v * 100).toFixed(2) + '%';
const rows4690 = params4690.map((p) =>
  ft4690
    .replaceAll('{n}', String(p.n))
    .replaceAll('{secs}', String(p.secs))
    .replaceAll('{dmg%}', pct(p.dmg))
    .replaceAll('{splash%}', pct(p.splash))
    .replaceAll('{cd}', String(p.cd))
);
for (const line of rows4690) {
  assert.ok(line.includes('被護盾吸收的攻擊會算'), 'Missing shield rule in 4690 row: ' + line);
  assert.ok(line.includes('閃避、自動防禦格擋、守護之牆擋下、無敵時的攻擊不算'), 'Missing exclusion rule in 4690 row: ' + line);
}

// 4. AST 驗證 8 件新增武器時裝（7000001~7000007, 7400001）
const wiki = getJson('src/data/hans-v0400.json');
const costumes = wiki.weaponCostumes;
const expectedCostumeIds = source.newWeaponCostumeIds.map(String);
assert.deepEqual([costumes.totalBefore, costumes.totalAfter, costumes.added.length], [61, 69, 8]);
assert.deepEqual([source.weaponCostumeTotalBefore, source.weaponCostumeTotalAfter], [61, 69]);
assert.deepEqual(costumes.added.map(w => w.id), source.newWeaponCostumeIds);
const wardrobes = [];
const labels = [];
(function visit(n) {
  if (ts.isArrayLiteralExpression(n) && n.elements.length >= 8) {
    const last = n.elements.at(-1);
    if (ts.isObjectLiteralExpression(last) && getPropValue(main, last, 'id') === 7400001) {
      wardrobes.push(main.literal(n));
    }
    if (ts.isArrayLiteralExpression(last) && main.literal(last.elements[0]) === 7400001) {
      labels.push(n.elements.slice(-8).map(row => main.literal(row)));
    }
  }
  ts.forEachChild(n, visit);
})(main.ast);
assert.equal(wardrobes.length, 1);
assert.equal(wardrobes[0].length, costumes.totalAfter);
assert.deepEqual(wardrobes[0].slice(61).map(({id,name,wt}) => [id,name,wt]),
  costumes.added.map(({id,name},i) => [id,name,['수리검','수리검','수리검','카타르','도끼','악기','너클','hand'][i]]));
assert.deepEqual(labels, [costumes.added.map(w => [w.id, 0, w.weaponType, w.name])]);

// 5. AST 提取 soul_linker 魅影分身（feint_bomb）與 Second Decoy 天賦說明
const expectedFeintDesc = '在原地留下魅影分身、自己隱身 1.2 秒，之後分身爆炸。範圍內傷害都一樣、外圍不減；多個分身同時爆炸，重疊處會被炸 2～3 次。';
const expectedSecondDecoyAddon = '多的分身放在你身旁、同時爆炸；範圍重疊的地方會被炸到不只一次。';
assert.equal(wiki.feintBomb.description, expectedFeintDesc);
assert.equal(wiki.feintBomb.secondDecoyNote, expectedSecondDecoyAddon);
function containsLiteral(node, text) {
  return (ts.isStringLiteral(node) && node.text === text) || ts.forEachChild(node, child => containsLiteral(child, text));
}
let feintCalls = 0;
let decoyNodes = 0;
(function visit(n) {
  if (ts.isCallExpression(n)) {
    if (n.expression.getText(soul.ast) === 'Ce' && soul.literal(n.arguments[0]) === 'feint_bomb'
        && containsLiteral(n.arguments[4], expectedFeintDesc)) feintCalls++;
    if (ts.isParenthesizedExpression(n.expression) && ts.isArrowFunction(n.expression.expression)
        && containsLiteral(n.expression, expectedSecondDecoyAddon)
        && containsLiteral(n.arguments[0], 'Second Decoy') && containsLiteral(n.arguments[0], 'feint_bomb')) decoyNodes++;
  }
  ts.forEachChild(n, visit);
})(soul.ast);
assert.deepEqual([feintCalls, decoyNodes], [1, 1]);

// 6. 原始登錄與站內套用副本來源後的狀態分別驗證。
const catalog = getJson('public/data/catalog.json');
const previous = getJson('docs/HANS_V0390_SOURCE.json');
const preview = getJson('docs/HANS_RAID_SOURCE_20261123.json');
const { addRaidSources } = require('../src/raids.ts');
const official = {4143:'r1',4145:'r8',4456:'r4',4533:'r2',4534:'r2',4601:'r6',4603:'r6',
  4980:'r3',4981:'r3',4982:'r4',4983:'r5',4984:'r5',4985:'r7',4986:'r7',4987:'r8'};
assert.deepEqual(previous.raidCardRaids, {4604:'r6',4605:'r8',4608:'r1'});
// The official announcement confirms these two bosses now drop the tradeable cards.
assert.ok(news.find(n=>n.ver==='V'+source.version).highlights.some(n=>n.includes('舊格拉斯特海姆、封印神殿')&&n.includes('可以交易')));
for(const id of [4604,4605]){
  const card=catalog.cards.find(c=>c.id===id);
  const raw=card.sources.find(s=>s.sourceType==='raid');
  assert.ok(['candidate','official'].includes(raw.verificationState));
  assert.equal(raw.evidence.hash,previous.main.sha256);
  raw.verificationState='official';
  raw.announcementEvidence={file:source.news.file,hash:source.news.sha256,kind:'hans-official-news',key:'V0.40.0:raid-drop:'+id};
  raw.detail='V0.40.0 官方公告確認新增可交易王卡掉落；個別難度、機率與兌換條件尚未確認。';
}
const raidCards = addRaidSources(catalog).cards.filter(c => c.raid);
assert.equal(raidCards.length, 18);
for (const [id, raidId] of Object.entries({...official, ...previous.raidCardRaids})) {
  const candidate = id in previous.raidCardRaids;
  const sources = raidCards.find(c => c.id === Number(id)).sources.filter(s => s.sourceType === 'raid');
  assert.equal(sources.length, 1);
  const [src] = sources;
  assert.equal(src.raidId, raidId);
  assert.equal(src.verificationState, Number(id)===4608 ? 'candidate' : 'official');
  assert.equal(src.evidence.hash, (candidate ? previous : preview).main.sha256);
  assert.equal(src.evidence.key, candidate ? 'raidUi.cards2:'+raidId+':'+id : raidId+'.cards:'+id);
  if (candidate) {
    const raw = catalog.cards.find(c => c.id === Number(id)).sources.filter(s => s.sourceType === 'raid');
    assert.equal(raw.length, 1);
    assert.deepEqual({...raw[0], raidId}, src);
  }
}

// 7. 寫入 src/data/hans-card-sets.json（冪等）
const cardSets = getJson('src/data/hans-card-sets.json');
cardSets.special['4690'] = rows4690;

const s18 = cardSets.sets.find((s) => s.id === 'S18');
assert.ok(s18, 'Missing S18 in hans-card-sets.json');
s18.params = f18;
const s18Lines = tipL.s18.zh.length === 4
  ? [tipL.s18.zh[0], tipL.s18.zh[1], tipL.s18.zh[2] + '；' + tipL.s18.zh[3].replace(/^6 件：/, '')]
  : tipL.s18.zh;
s18.text =
  '套裝【遠征王印】（2 件／4 件／6 件）：' +
  s18Lines.join('；') +
  '。減傷採連乘。' + wiki.raidSets.s18.statusNote + wiki.raidSets.cardNote;

const s19 = cardSets.sets.find((s) => s.id === 'S19');
assert.ok(s19, 'Missing S19 in hans-card-sets.json');
s19.text =
  '套裝【遠征精英】（3 件／5 件／7 件）：3 件：受到精英／中首領的傷害 −8%（僅遠征副本）；5 件：受到的治療與回復 +10%（僅遠征副本）；7 件：給全隊共用的免死次數（每人 2 次，全隊最多 4 次）：致命傷改成回復 30% HP＋無敵 2 秒（僅遠征副本）。' + wiki.raidSets.s19.statusNote + wiki.raidSets.cardNote;

// 8. 寫入 public/data/skills.json（只更新 feint_bomb 文字，不動數值）
const skills = getJson('public/data/skills.json');
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const feintSkill = skills.skills.find(s => s.id === 'feint_bomb');
assert.ok(feintSkill);
const originalFeint = '在原地留下魅影分身、自己隱身 1.2 秒；之後分身爆炸，炸到周圍所有敵人。';
assert.ok([originalFeint, expectedFeintDesc].includes(feintSkill.description));
feintSkill.description = originalFeint;
const oldSkillsSha = sha([skills.jobs,skills.skills]);
assert.equal(oldSkillsSha, 'a7637c79c736aa733179726a8b9ddd1a8173af811bdf8fcddea8aac324d207c6');
feintSkill.description = expectedFeintDesc;
skills.reviewedAt = source.date;
skills.source = { ...source.soul, relativeFile: source.soul.file, version: source.version };
const skillsPayloadSha = sha([skills.jobs,skills.skills]);
assert.equal(skillsPayloadSha, '7a410d471f14e7ec494314c5489081a20ef2d7f3781561bbfabbd160746803fa');

// 9. 僅補上 Second Decoy 備註，保留整體基準。
const talents = getJson('public/data/talents.json');
const talent = talents.jobs.find(j => j.job === 'shadow_chaser').branches
  .flatMap(b => b.talents).find(n => n.id === 'shadow_chaser.1.s2a1');
if (talent.notes.at(-1) === expectedSecondDecoyAddon) talent.notes.pop();
const oldTalentsSha = sha(talents.jobs);
assert.equal(oldTalentsSha, 'a2e539100a37c347e74dc0795dc0cc971aaeeaa9f01174090b36c829f9a76aea');
talent.notes.push(expectedSecondDecoyAddon);
const talentsSha = sha(talents.jobs);
assert.equal(talentsSha, '9e0694bc95ed03c416cd933437b58401334b1c8537d13f57108f7ba8500352d7');

// 10. 同版官方公告與元旦活動，保留舊版完整紀錄。
const releaseNews = news.filter(n=>n.ver==='V'+source.version && n.date===source.date);
const eventNews = news.filter(n=>n.ver==='元旦加倍' && n.date===source.date);
assert.equal(releaseNews.length,1);
assert.equal(eventNews.length,1);
const officialNotes = [...releaseNews[0].highlights, '2027/1/1 '+eventNews[0].title, ...eventNews[0].highlights];
assert.equal(officialNotes.length,source.notes);
assert.equal(releaseNews[0].title,source.title);
assert.ok(releaseNews[0].highlights.some(n=>n.includes('戰士減傷 10%')&&n.includes('法師傷害 +8%')&&n.includes('弓手爆擊 +6%')&&n.includes('盜賊跑速 +10%')));
assert.ok(releaseNews[0].highlights.some(n=>n.includes('150,000')&&n.includes('24 小時 3,000')));
assert.ok(releaseNews[0].highlights.some(n=>n.includes('200 遠征勳章')));
const nextRelease={version:source.version,date:source.date,title:source.title,notes:officialNotes,pending:[],changes:[],families:[]};
function mergeNews(file){
  const doc=getJson(file);
  doc.releases=doc.releases.filter(r=>r.version!==source.version);
  assert.equal(doc.releases[0].version,source.previousVersion);
  assert.equal(doc.releases[0].notes.length,source.previousNotes);
  doc.checkedAt=source.date;
  doc.releases.unshift(nextRelease);
  return doc;
}
const balanceDoc=mergeNews('docs/HANS_BALANCE_RELEASES.json');
const balance=mergeNews('public/data/balance.json');
assert.deepEqual(balance.releases[0],balanceDoc.releases[0]);

// 11. 寫入 docs/HANS_SOURCE_AUDIT.json（保留 V0.39.0 為 previous，冪等）
const prevMechanics = audit.mechanicsLatest.version === source.version ? audit.mechanicsLatest.previous : audit.mechanicsLatest;
assert.equal(prevMechanics.version, '0.39.0', 'Expected previous mechanicsLatest to be 0.39.0');
audit.mechanicsLatest = {
  version: source.version,
  date: source.date,
  importedAt: source.date,
  scope: 'incremental-v0400',
  main: source.main,
  soul: source.soul,
  manifest: source.manifest,
  directory: source.directory,
  diffReport: source.diffReport,
  diffReportStatus: source.diffReportStatus,
  newsStatus: source.newsStatus,
  news: source.news,
  increments: {
    skills: {id: feintSkill.id, description: expectedFeintDesc, payload: '[jobs,skills]', before: oldSkillsSha, after: skillsPayloadSha},
    talents: {id: talent.id, note: expectedSecondDecoyAddon, payload: 'jobs', before: oldTalentsSha, after: talentsSha},
  },
  s18Params: f18,
  raidFlags: swObj,
  clientInput: {rc6b: {maxAccepted: 0.12, invalidFallback: 0}},
  weaponCostumeAddedIds: expectedCostumeIds,
  feintBombUpdated: true,
  card4690Rows: rows4690.length,
  previous: prevMechanics
};
const skillEntry = {
  ...source.soul,
  date: source.date,
  version: source.version,
  directory: source.directory,
  note: `V0.40.0 incremental update: feint_bomb description updated (description only); [jobs,skills] sha256 ${skillsPayloadSha}`
};
audit.skillsSoul = skillEntry;
assert.ok(audit.skillHistory.find(s => s.version === '0.28.31').note.includes(oldSkillsSha));
const histIdx = audit.skillHistory.findIndex((s) => s.version === source.version);
if (histIdx >= 0) audit.skillHistory[histIdx] = skillEntry;
else audit.skillHistory.push(skillEntry);
writeJson('public/data/catalog.json',catalog);
writeJson('src/data/hans-card-sets.json', cardSets);
writeJson('public/data/skills.json', skills);
writeJson('public/data/talents.json', talents);
writeJson('docs/HANS_SOURCE_AUDIT.json', audit);
writeJson('docs/HANS_BALANCE_RELEASES.json',balanceDoc);
writeJson('public/data/balance.json',balance);

console.log(JSON.stringify({
  ok: true,
  version: source.version,
  card4690Rows: rows4690.length,
  s18Red6b: f18.red6b,
  weaponCostumesFound: costumes.added.length,
  updatedTalent: talent.id
}, null, 2));
