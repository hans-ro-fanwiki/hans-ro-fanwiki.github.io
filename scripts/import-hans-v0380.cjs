// V0.38.0：比對主程式、卡片登錄與合成預覽，再更新指定欄位。
// 四檔驗證 SHA-256 完成後才以 TypeScript AST 靜態讀取，所有斷言通過才寫入；可重複執行且冪等。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('typescript');
const { inspect } = require('./hans-static.cjs');

const root = path.resolve(__dirname, '..');
const getJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const source = getJson('docs/HANS_V0380_SOURCE.json');
const directory = process.argv[2] || path.join(root, 'evidence', source.directory);

function readVerified(entry) {
  const buf = fs.readFileSync(path.join(directory, entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, 'SHA mismatch: ' + entry.file);
  return buf.toString('utf8');
}

const [mainText, soulText, , newsText] = [source.main, source.soul, source.manifest, source.news].map(readVerified);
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

const soul = inspect(soulText,source.soul.file);
const floor = (name,client=main) => {
 const matches=[];
 function visit(n){
  if(ts.isVariableDeclaration(n)&&n.name.getText(client.ast)===name)matches.push(client.literal(n.initializer));
  ts.forEachChild(n,visit);
 }
 visit(client===soul?soul.ast:main.declarations.get('RO_CARDFLOOR'));
 return only(matches,name);
};
const cls=floor('C4C'), mult=floor('C4K'), chapters=floor('CHM');
const preview=iife(main,'syClient',4);
const stack=iife(main,'ystkRuntime',0);
assert.equal(stack.V,2);
assert.equal(stack.step,1000000);
const catalog=getJson('public/data/catalog.json');
const live=getJson('src/data/hans-chapter4-live.json'), model=getJson('src/data/hans-card-model.json');
const ids=[], heroes=catalog.cards.filter(c=>/^c[45]h_/.test(cls[c.id]));
assert.equal(heroes.length,41);
for(const card of heroes){
 const chapter=Number(cls[card.id][1]);
 assert.equal(chapters[card.monsterId],chapter);
 model.CHM[card.monsterId]=chapter;
}
const sc=floor('C4C',soul), sk=floor('C4K',soul);
for(const id of [...heroes.map(c=>c.id),4376,4462,4463,4996,4997,4998]){
 const group=cls[id], row=mult[group];
 assert.equal(group,sc[id]);
 assert.equal(preview.c4.cls[id],group);
 assert.equal(row.length,45);
 assert.ok(row.every(v=>Number.isFinite(v)&&v>0));
 assert.deepEqual(sk[group],row);
 assert.deepEqual(preview.c4.k[group],row);
 live.cards.classes[id]=group;
 live.cards.multipliers[group]=row;
 ids.push(id);
}
const audit=getJson('docs/HANS_SOURCE_AUDIT.json');
const previous=audit.mechanicsLatest.version===source.version?audit.mechanicsLatest.previous:audit.mechanicsLatest;
assert.equal(previous.version,'0.37.0');
const {date,version,main:m,soul:s,manifest}=source;
audit.mechanicsLatest={date,version,directory:source.directory,scope:'英雄卡及第五章節慶卡倍率、英雄怪物章節、異●卡額外戰力、英雄裝備公告與特效設定。',cardIds:ids,itemIds:[],main:m,soul:s,manifest,previous};
function releases(file){
 const doc=getJson(file);
 doc.checkedAt=date;
 doc.releases=doc.releases.filter(r=>r.version!==version);
 assert.equal(doc.releases[0].version,previous.version);
 const notes=v=>only(news.filter(n=>n.ver==='V'+v),v);
 const lines=n=>n.highlights.map(t=>t.replace(/^### /,''));
 doc.releases[0].notes=lines(notes(previous.version));
 assert.equal(doc.releases[0].notes.length,source.previousNotes);
 assert.equal(lines(notes(version)).length,source.notes);
 const entry=notes(version);
 assert.ok(entry.highlights.some(t=>t.includes('戰力會疊加計算')));
 doc.releases.unshift({version,date,title:entry.title,notes:lines(entry),pending:[],changes:[],families:[]});
 return doc;
}
const outputs={
 'docs/HANS_SOURCE_AUDIT.json':audit,
 'src/data/hans-chapter4-live.json':live,
 'src/data/hans-card-model.json':model,
 'src/data/hans-v0380.json':{version,stack},
 'docs/HANS_BALANCE_RELEASES.json':releases('docs/HANS_BALANCE_RELEASES.json'),
 'public/data/balance.json':releases('public/data/balance.json')
};
for(const [file,data] of Object.entries(outputs))fs.writeFileSync(path.join(root,file),JSON.stringify(data,null,2)+'\n');
