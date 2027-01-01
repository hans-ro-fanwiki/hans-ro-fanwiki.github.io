import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import releases from '../public/data/balance.json' with {type:'json'};
import model from '../src/data/hans-card-model.json' with {type:'json'};
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import source from '../docs/HANS_V0380_SOURCE.json' with {type:'json'};
import {chapter4CardClass} from '../src/chapter4-live.ts';
import {cardMultiplier,cardScore,plusCardScore,gsRepresentativeJob} from '../src/laps.ts';
import {plusLimit,plusMultiplier} from '../src/card-gs-rules.ts';
import {levelMultiplier,fusionTier} from '../src/card-fusion.ts';
import {stackExtra,stack,stackCards,stackPartners} from '../src/card-stack.ts';

test('V0.38.0 來源、公告與 47 張卡片各週目、合成及三系 GS',()=>{
 let cur = audit.mechanicsLatest;
 while (cur && cur.version !== '0.38.0') cur = cur.previous;
 for(const key of ['version','main','soul','manifest'])assert.deepEqual(cur[key],source[key]);
 assert.equal(cur.previous.version,'0.37.0');
 const rel=releases.releases.find(r=>r.version===source.version);
 assert.equal(rel.version,source.version);
 assert.match(rel.notes.join(''),/戰力會疊加計算/);
 assert.equal(new Set(cur.cardIds).size,47);
 const festival={4376:'c5_mvp',4462:'c5_mvp',4463:'c5_mini',4996:'c5_hidden',4997:'c5_hidden',4998:'c5_mini'};
 const first={c4h_mini:4.8675,c4h_mvp:5.6062,c4h_elite:4.425,c5h_mini:5.5976,c5h_elite:5.0888,c5h_mvp:7.475};
 const rules=catalog.lapRules;
 for(const id of cur.cardIds){
  const card=catalog.cards.find(c=>c.id===id),group=chapter4CardClass(id);
  if(festival[id]){
   assert.equal(group,festival[id]);
   const [base,end]=({c5_mini:[3.3925,6.325],c5_mvp:[3.7375,7.245],c5_hidden:[2.7025,5.2325]})[group];
   assert.equal(cardMultiplier(card,rules,1),base);
   assert.equal(cardMultiplier(card,rules,6),end);
  }
  else{
   assert.equal(model.CHM[card.monsterId],Number(group[1]));
   assert.equal(cardMultiplier(card,rules,1),first[group]);
  }
  for(const scaling of ['melee','magic','ranged']){
   const job=gsRepresentativeJob(rules,scaling);
   let prev=0;
   for(let lap=1;lap<=6;lap++){
    const score=cardScore(card,rules,lap,job);
    assert.ok(Number.isFinite(score)&&score>=prev,id+' lap '+lap);
    prev=score;
   }
   for(let p=0;p<=plusLimit(id);p++){
    assert.equal(plusMultiplier(id,p),levelMultiplier(fusionTier(card),p,id));
    if(p){
     const score=plusCardScore(card,rules,p,job);
     assert.ok(Number.isFinite(score)&&score>=prev,id+' plus '+p);
     prev=score;
    }
   }
  }
 }
});
test('異●卡疊加獨立於單卡，鬼牌封頂、搭配卡和張數限制',()=>{
 for(const id of stack.six){
  assert.ok(stackCards[id]);
  assert.equal(stackExtra(id,1,100,true),0);
  assert.equal(stackExtra(id,99,100,true),stackExtra(id,stack.max[id],100,true));
 }
 for(const id of stack.core)assert.equal(stackPartners[id]+'卡片',catalog.cards.find(c=>c.id===id).name);
 assert.deepEqual([4694,4700,4705,4706,4708].map(id=>stackExtra(id,2,0,true)),[125,43,35,12,31]);
 assert.equal(stackExtra(4708,5,0),0);
 assert.deepEqual([0,30,80,90,100].map(rate=>stackExtra(4699,9,rate)),[0,0,244,405,1115]);
 assert.equal(stackExtra(4699,12,100),1088);
});
