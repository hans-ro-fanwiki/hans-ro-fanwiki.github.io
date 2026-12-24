import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {countKinds,groupNotes,matchesRelease,parseNote} from '../src/release-notes.ts';

const {releases}=JSON.parse(readFileSync(new URL('../public/data/balance.json',import.meta.url),'utf8'));

test('公告小標與分類只取自原文標記',()=>{
 assert.deepEqual(parseNote('[新增] 聖誕主城：換上聖誕樹'),{kind:'新增',title:'聖誕主城',text:'換上聖誕樹'});
 assert.deepEqual(parseNote('[改善] 連線安全加強。'),{kind:'改善',text:'連線安全加強。'});
 assert.deepEqual(parseNote('公告：吉他改為雙手武器'),{kind:undefined,text:'公告：吉他改為雙手武器'});
 assert.deepEqual(parseNote('智能傭兵'),{text:'智能傭兵',heading:true});
 // 句子中間的冒號與表情符號不是小標
 assert.equal(parseNote('無際篇章有屬性相剋，體驗時間正式結束：）現在執行').title,undefined);
});

test('每則公告整理後不漏、不改原文',()=>{
 for(const release of releases){
  const shown=groupNotes(release.notes).flatMap(group=>group.notes).map(note=>(note.kind?'['+note.kind+'] ':'')+(note.title?note.title+'：':'')+note.text);
  assert.deepEqual([...shown].sort(),[...release.notes].sort(),release.version);
 }
});

test('夾有段落標題的公告維持原順序',()=>{
 const release=releases.find(item=>item.version==='0.28.38');
 const groups=groupNotes(release.notes);
 assert.equal(groups.length,1);
 assert.deepEqual(groups[0].notes.filter(note=>note.heading).map(note=>note.text),['智能傭兵','傭兵髮型','積分賽雕像']);
});

test('分類數量與搜尋',()=>{
 const latest=releases.find(item=>item.version==='0.34.0');
 assert.deepEqual(countKinds(latest.notes).map(([,count])=>count).reduce((a,b)=>a+b),18);
 assert.ok(matchesRelease(latest,'修煉場'));
 assert.ok(matchesRelease(latest,'v0.34 聖誕'));
 assert.ok(matchesRelease(latest,'12/24'));
 assert.ok(!matchesRelease(latest,'修煉場 不存在的詞'));
});
