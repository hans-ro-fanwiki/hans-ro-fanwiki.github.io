import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogCardVariants,rankCardsByGs} from '../src/card-ranking.ts';
import {defaultCardQuick,readCardQuick,writeCardQuick,matchesCardQuick,cardVersion,highestCardVersions,baseCardId,isHeroCard,cardRankOf} from '../src/card-quick-filters.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const rules=catalog.lapRules,cards=catalogCardVariants(catalog.cards,rules);
test('GS defaults hide high difficulty and Hero cards; list retains every version',()=>{
 const f=defaultCardQuick('gs');
 assert.deepEqual(f.cardVersions,['normal','raid']);
 assert.equal(cards.filter(c=>matchesCardQuick(c,f)).length,345-41);
 assert.equal(cards.filter(c=>matchesCardQuick(c,defaultCardQuick('list'))).length,cards.length);
 for(const c of cards)assert.equal(matchesCardQuick(c,f),cardVersion(c)!=='hard'&&!isHeroCard(c.id));
});
test('versions and rank intersect independently of exact high difficulty',()=>{
 for(const rank of ['normal','mini','mvp','all'])for(const rd of ['all','1','2','3','4','5']){
  const f={cardVersions:['normal','raid','hard'],cardRank:rank,cardUnique:false,raidDifficulty:rd};
  const actual=cards.filter(c=>matchesCardQuick(c,f));
  const expected=cards.filter(c=>(rank==='all'||cardRankOf(c)===rank)&&(!c.raidVariant||!c.raidDifficulty||rd==='all'||String(c.raidDifficulty)===rd));
  assert.deepEqual(actual,expected);
 }
 assert.equal(cards.filter(c=>matchesCardQuick(c,{...defaultCardQuick('gs'),cardVersions:[]})).length,0);
});
test('小怪／小王／MVP follow the client card-tier table (sealed = hidden king → MVP; raid boss/elite)',()=>{
 const rank=name=>[...new Set(cards.filter(c=>c.name===name).map(cardRankOf))];
 assert.deepEqual(rank('封印伊夫利特卡片'),['mvp']);
 assert.deepEqual(rank('死神 安庫卡片'),['mvp']);
 assert.deepEqual(rank('邪惡章魚卡片'),['mvp']);
 assert.deepEqual(rank('章魚腳卡片'),['mini']);
 assert.deepEqual(rank('狂暴蟻后卡片'),['mini']);
 assert.deepEqual(rank('波利卡片'),['normal']);
 const normals=cards.filter(c=>cardRankOf(c)==='normal');
 assert.ok(normals.every(c=>!/^封印/.test(c.name)&&!c.raidVariant),'no sealed or raid cards under 小怪');
});
test('deduplicate only after filters and sorting, using base IDs across versions and laps',()=>{
 for(const job of ['swordsman','archer','mage'])for(const lap of [1,6]){
  for(const f of [defaultCardQuick('gs'),defaultCardQuick('list'),{...defaultCardQuick('gs'),cardVersions:['hard'],raidDifficulty:'2'}]){
   const ranked=rankCardsByGs(cards.filter(c=>matchesCardQuick(c,f)),rules,lap,job);
   const unique=highestCardVersions(ranked,rules);
   assert.equal(unique.length,new Set(ranked.map(r=>baseCardId(r.card,rules))).size);
   for(const row of unique){
    const same=ranked.filter(r=>baseCardId(r.card,rules)===baseCardId(row.card,rules));
    assert.equal(row.score,Math.max(...same.map(r=>r.score)));
    assert.ok(matchesCardQuick(row.card,f));
   }
  }
 }
 const a=cards.find(c=>!c.raidVariant),b={...a,id:a.id+1};
 assert.equal(highestCardVersions([{card:a,score:4},{card:a,score:3},{card:b,score:2}],rules).length,2);
});
test('hiding Hero cards drops exactly the 41 of them and keeps links and saved settings working',()=>{
 for(const mode of ['gs','list']){
  const all=cards.filter(c=>matchesCardQuick(c,{...defaultCardQuick(mode),cardNoHero:false}));
  const kept=cards.filter(c=>matchesCardQuick(c,{...defaultCardQuick(mode),cardNoHero:true}));
  assert.equal(all.length-kept.length,41);
  assert.ok(kept.every(c=>!/^英雄(精英)?・/.test(c.name)));
  assert.ok(kept.some(c=>c.id===4143));
 }
 const saved={...defaultCardQuick('gs'),cardNoHero:true};
 assert.equal(readCardQuick(new URLSearchParams(),'gs',saved).cardNoHero,true);
 assert.equal(readCardQuick(new URLSearchParams('nh=0'),'gs',saved).cardNoHero,false);
 assert.equal(readCardQuick(new URLSearchParams('cv=all&cr=all&cu=0'),'gs').cardNoHero,true);
 assert.equal(defaultCardQuick('gs').cardNoHero,true,'GS ranking hides Hero cards by default, like nightmare+ raid cards');
 assert.equal(defaultCardQuick('list').cardNoHero,false);
});
test('legacy nh links keep their old meaning; hc is the new independent toggle',()=>{
 const count=s=>{const f=readCardQuick(new URLSearchParams(s),'gs');return cards.filter(c=>matchesCardQuick(c,f)).length};
 const raidOnly=cards.filter(c=>c.raidVariant).length;
 assert.equal(count('cv=raid,hard&cr=all&cu=0&nh=0'),raidOnly,'old 副本卡 link must not pull in Hero cards');
 assert.equal(readCardQuick(new URLSearchParams('cv=raid,hard&nh=0'),'gs').cardNoHero,true);
 assert.equal(readCardQuick(new URLSearchParams('cv=normal&nh=0'),'gs').cardNoHero,false);
 assert.equal(readCardQuick(new URLSearchParams('q=x&nh=0'),'gs').cardNoHero,false,'HeroModeGuide-style link without cv');
 assert.equal(readCardQuick(new URLSearchParams('cv=raid&hc=1'),'gs').cardNoHero,false);
 const q=new URLSearchParams();writeCardQuick(q,{...defaultCardQuick('gs'),cardNoHero:false});
 assert.equal(q.get('hc'),'1');assert.equal(q.has('nh'),false);
});
test('Hero cards follow their own toggle, independent of the 一般卡片 version',()=>{
 const heroes=cards.filter(c=>/^英雄(精英)?・/.test(c.name));
 assert.equal(heroes.length,41);
 const onlyHero={cardVersions:[],cardRank:'all',cardUnique:false,cardNoHero:false,raidDifficulty:'all'};
 assert.deepEqual(cards.filter(c=>matchesCardQuick(c,onlyHero)).map(c=>c.id).sort(),heroes.map(c=>c.id).sort());
 const normalNoHero={...onlyHero,cardVersions:['normal'],cardNoHero:true};
 assert.ok(cards.filter(c=>matchesCardQuick(c,normalNoHero)).every(c=>!/^英雄(精英)?・/.test(c.name)));
});
test('URL roundtrip and explicit settings override stored preference, including all/none and legacy rd',()=>{
 const saved={cardVersions:['hard'],cardRank:'mvp',cardUnique:true,cardNoHero:true,raidDifficulty:'5'};
 assert.deepEqual(readCardQuick(new URLSearchParams(),'gs',saved),saved);
 for(const versions of [[],['normal'],['normal','raid'],['normal','raid','hard']]){
  const filters={cardVersions:versions,cardRank:'mini',cardUnique:true,cardNoHero:false,raidDifficulty:'4'};
  const q=new URLSearchParams();writeCardQuick(q,filters);
  assert.deepEqual(readCardQuick(q,'gs',saved),filters);
 }
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=0'),'gs').cardVersions,['raid']);
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=5'),'gs').cardVersions,['hard']);
 assert.equal(readCardQuick(new URLSearchParams('rd=5'),'gs').raidDifficulty,'5');
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=5&sources=all'),'gs').cardVersions,['normal','hard']);
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=0&sources=monsterDrop,raid'),'gs').cardVersions,['normal','raid']);
});
