import verifySnapshots from './verify-hans-snapshots.cjs';
// Enforce strict HANS-only, no-art public release on every Linux CI build.
import {createHash} from 'node:crypto';
import {existsSync,readdirSync,readFileSync,realpathSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root=path.resolve(process.argv[2]||'dist');
assert.ok(existsSync(path.join(root,'index.html')),'Public build missing index.html');
for(const old of ['game-assets','fan-thumbs','approved-thumbs','evidence','private-art'])
 assert.ok(!existsSync(path.join(root,old)),'Obsolete or private asset directory shipped: '+old);

const deployed=JSON.parse(readFileSync(path.join(root,'data/catalog.json'),'utf8'));
const latest=JSON.parse(readFileSync('docs/HANS_CHAPTER3_SOURCE.json','utf8'));
const audited=JSON.parse(readFileSync('docs/HANS_SOURCE_AUDIT.json','utf8'));
const chapter4=JSON.parse(readFileSync('docs/HANS_CHAPTER4_SOURCE.json','utf8'));
const chapter5=JSON.parse(readFileSync('docs/HANS_CHAPTER5_SOURCE.json','utf8'));
const v0260=JSON.parse(readFileSync('docs/HANS_V0260_SOURCE.json','utf8'));
const v0280=JSON.parse(readFileSync('docs/HANS_V0280_SOURCE.json','utf8'));
const bd1=JSON.parse(readFileSync('docs/HANS_BD1_SOURCE.json','utf8'));
assert.equal(deployed.server,'hans','Refuse publishing any non-HANS catalog');
assert.equal(deployed.official.baseUrl,audited.hans.baseUrl);
for(const source of ['main','soul','manifest'])
 assert.equal(deployed.official[source].sha256,latest[source].sha256,'HANS source hash drift: '+source);
assert.ok(deployed.items.length===878,'Unexpectedly incomplete HANS equipment');
assert.ok(deployed.cards.length===492,'Unexpectedly incomplete HANS cards');
assert.ok(deployed.stages.length===46,'Unexpectedly incomplete HANS stage list');
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.chapter4[source].sha256,chapter4[source].sha256,'Chapter 4 source hash drift');
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.chapter5[source].sha256,chapter5[source].sha256,'Chapter 5 source hash drift');
const live=JSON.parse(readFileSync('docs/HANS_V0210_SOURCE.json','utf8'));
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.chapter4Live[source].sha256,live[source].sha256,'Chapter 4 live source hash drift');
assert.ok(deployed.stages.filter(s=>s.chapter===4).every(s=>s.open&&!s.planned&&s.lapTiers.join(',')==='9,9,9,10,10,10'));
assert.ok(deployed.stages.filter(s=>s.chapter===5).length===6&&deployed.stages.filter(s=>s.chapter===5).every(s=>s.open&&!s.planned&&s.lapTiers.join(',')==='10,10,10,10,10,10'));
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.bd1[source].sha256,bd1[source].sha256,'Boundless Chapter I source hash drift');
assert.ok(deployed.stages.filter(s=>s.chapter===60).length===13&&deployed.stages.filter(s=>s.chapter===60).every(s=>s.open&&!s.planned&&s.lapTiers.join(',')==='10,10,10,10,10,10'));
const v0220=JSON.parse(readFileSync('docs/HANS_V0220_SOURCE.json','utf8'));
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.v0220[source].sha256,v0220[source].sha256,'V0.22.0 source hash drift');
const v20261210=JSON.parse(readFileSync('docs/HANS_V20261210_SOURCE.json','utf8'));
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.v20261210[source].sha256,v20261210[source].sha256,'2026-12-10 source hash drift');
const v20261210c4f=JSON.parse(readFileSync('docs/HANS_V20261210_C4F_SOURCE.json','utf8'));
for(const source of ['main','soul','manifest'])assert.equal(deployed.official.v20261210c4f[source].sha256,v20261210c4f[source].sha256,'2026-12-10 c4f source hash drift');
assert.ok(deployed.cards.find(c=>c.id===4001)?.tags?.includes('openingSkill'),'Missing Poring card 4001 openingSkill tag');
assert.equal(deployed.schemaVersion,2,'HANS lap-aware catalog missing');
assert.equal(deployed.lapRules.max,6);
assert.equal(deployed.lapRules.jobs.length,40);
assert.ok(deployed.cards.every(c=>c.effects?.length===c.bonuses.length),'Card scoring modifiers missing');
assert.ok(deployed.stages.every(s=>s.lapTiers?.length===6&&s.lapGS?.length===6),'Stage lap mapping incomplete');
const skills=JSON.parse(readFileSync(path.join(root,'data/skills.json'),'utf8'));
assert.equal(skills.server,'hans','Refuse publishing non-HANS job skill sources');
assert.equal(skills.schemaVersion,1,'HANS job skill schema mismatch');
assert.equal(skills.source.sha256,audited.skillsSoul.sha256,'HANS skill SHA mismatch');
assert.equal(skills.jobs.length,40,'Incomplete HANS first-to-third job catalog');
assert.equal(skills.skills.length,246,'Incomplete HANS skill registry');
assert.equal(skills.jobs.reduce((n,j)=>n+j.skills.length,0),246);
const balance=JSON.parse(readFileSync(path.join(root,'data/balance.json'),'utf8'));
const skillSnap=verifySnapshots(audited,skills,balance);
const latestBalance=balance.releases.find(r=>r.families.some(f=>f.jobs.some(j=>j.boost)));
const v0350=JSON.parse(readFileSync('docs/HANS_V0350_SOURCE.json','utf8'));
const v0360=JSON.parse(readFileSync('docs/HANS_V0360_SOURCE.json','utf8'));
const v0370=JSON.parse(readFileSync('docs/HANS_V0370_SOURCE.json','utf8'));
const v0380=JSON.parse(readFileSync('docs/HANS_V0380_SOURCE.json','utf8'));
const v0390=JSON.parse(readFileSync('docs/HANS_V0390_SOURCE.json','utf8'));
let prior=audited.mechanicsLatest.previous;
for(const [index,entry] of [v0390,v0380,v0370,v0360,v0350].entries()){
 assert.equal(prior.version,entry.version);
 assert.equal(prior.date,entry.date);
 assert.equal(balance.releases[index+1].version,entry.version);
 for(const key of ['main','soul','manifest'])assert.deepEqual(prior[key],entry[key],entry.version+' source hash drift');
 prior=prior.previous;
}
assert.equal(v0390.version,'0.39.0');
assert.ok(balance.releases[1].notes.length>=v0390.notes);
assert.equal(balance.releases[2].notes.length,v0390.previousNotes);
assert.equal(balance.releases[3].notes.length,v0380.previousNotes); // 12/27 公告補充四項
assert.equal(balance.releases[4].notes.length,v0360.notes);
const v0340=JSON.parse(readFileSync('docs/HANS_V0340_SOURCE.json','utf8'));
assert.equal(prior.version,'0.34.0');
for(const source of ['main','soul'])assert.deepEqual(prior[source],v0340[source],'V0.34.0 source hash drift');
assert.deepEqual(prior.manifest,{file:v0340.manifest.file,sha256:v0340.manifestFollowUp.sha256},'V0.34.0 manifest hash drift');
assert.equal(latestBalance.version,v0340.version);
assert.equal(latestBalance.families.flatMap(f=>f.jobs).filter(j=>j.boost).length,v0340.jobCount);
const expansion=prior.previous;
assert.equal(expansion.version,'0.33.2');
assert.equal(expansion.main.sha256,bd1.main.sha256);
assert.equal(expansion.soul.sha256,bd1.soul.sha256);
assert.equal(expansion.manifest.sha256,bd1.manifest.sha256);
assert.equal(expansion.previous.version,'0.28.42');
assert.equal(expansion.previous.main.sha256,'16c40d6b47d43095eb09433636e375302258514043bf571859372ace9d88ea25');
assert.equal(expansion.previous.soul.sha256,'6662f3c2a23a646d54a97f271de166ba6d030d2c473a7543c294a0cc548df0a2');
const v0332=JSON.parse(readFileSync('docs/HANS_V0332_SOURCE.json','utf8'));
for(const source of ['main','soul','manifest'])assert.deepEqual(v0332[source],bd1[source],'V0.33.2 source hash drift');
assert.deepEqual(balance.releases.slice(0,8),JSON.parse(readFileSync('docs/HANS_BALANCE_RELEASES.json','utf8')).releases.slice(0,8));
assert.equal(skillSnap.version,"0.28.31");
const v02831At=balance.releases.findIndex(r=>r.version==='0.28.31');
assert.deepEqual(balance.releases.slice(v02831At,v02831At+4).map(r=>[r.version,r.notes.length]),[['0.28.31',2],['0.28.30',19],['0.28.29',23],['0.28.28',14]]);
assert.equal(deployed.monsters.length,487);
assert.equal(balance.releases.find(r=>r.version==='0.22.1').families.flatMap(family=>family.jobs).filter(job=>job.expeditionBalance).length,25);
assert.ok(skills.skills.every(s=>s.description),'Missing HANS Chinese skill descriptions');
const skillById=new Map(skills.skills.map(s=>[s.id,s]));
const thirdSkillIds=new Set(skills.jobs.filter(j=>j.rank===3).flatMap(j=>j.skills));
assert.equal(thirdSkillIds.size,96,'Incomplete HANS third-job skill list');
assert.ok([...thirdSkillIds].every(id=>/[\u3400-\u9fff]/.test(skillById.get(id)?.name||'')),
 'Third-job skill titles must use HANS native Chinese translation table');
assert.ok(skills.skills.every(s=>/^[a-z0-9_-]+$/i.test(s.icon)&&!s.image&&!s.url));
for(const key of ['main','soul','manifest'])assert.deepEqual(deployed.official.v02831[key],skillSnap[key]);
for(const [field,ids,count] of [['cards',skillSnap.cardIds,48],['items',skillSnap.itemIds,42]]){
 const entries=deployed[field].filter(e=>ids.includes(e.id));
 assert.equal(entries.length,count);
 assert.ok(entries.every(e=>e.sources.length&&e.sources.some(s=>s.evidence.hash===skillSnap.soul.sha256)&&e.sources.every(s=>(s.evidence.hash===skillSnap.soul.sha256||(s.evidence.hash===bd1.soul.sha256&&s.stageRefs.every(r=>r.stageId.startsWith('bd1_'))))&&s.stageRefs.length)));
}
const groups=JSON.parse(readFileSync('src/data/hans-card-sets.json','utf8')).sets;
assert.deepEqual(groups.map(g=>g.id),['S1','S2','S3','S4','S5','S6','S7','S8','S9','S10','S11','S12','S13','S14','S15','S16','S17','S18','S19']);
for(const group of groups)assert.ok(group.members.every(id=>deployed.cards.some(c=>c.id===id))&&(group.id==='S18'||group.id==='S19'?group.text.includes('遠征副本'):group.text.includes('主戰場、世界王、PVP')));
const stages=new Map(deployed.stages.map(stage=>[stage.id,stage]));
for(const entry of [...deployed.items,...deployed.cards]){
 assert.ok(entry.name&&entry.originalName,'HANS source names missing');
 for(const key of ['image','icon'])if(entry[key]) {
  assert.equal(entry[key].rights,'not-cleared','Image silently approved');
  assert.equal(entry[key].renderAllowed,false,'Unreviewed HANS art marked public');
 }
 for(const source of entry.sources||[]){
  // The 2026-12-03 drop correction may cite its own snapshot, for those items only.
  const fixed=deployed.items.includes(entry)&&audited.dropFix.itemIds.includes(entry.id)&&source.sourceType==='monsterDrop'?[audited.dropFix.soul]:[];
  const c4=source.stageRefs?.some(ref=>ref.stageId.startsWith('c4_'))?[chapter4.soul]:[];
  // 2026-12-10: item 1187 and Chapter 4 festival stage item drops cite v20261210; cards 4992-4995 cite v20261210c4f; Chapter 5 drops/cards cite chapter5.
  const c4f=deployed.cards.includes(entry)&&v20261210c4f.cardIds.includes(entry.id)?[v20261210c4f.soul]:(source.stageRefs?.some(ref=>ref.stageId.startsWith('c4f_'))||(deployed.items.includes(entry)&&entry.id===1187)?[v20261210.soul]:[]);
  const c5=(deployed.cards.includes(entry)&&chapter5.cardIds.includes(entry.id))||source.stageRefs?.some(ref=>ref.stageId.startsWith('c5_'))||(deployed.items.includes(entry)&&chapter5.itemIds.includes(entry.id))?[chapter5.soul]:[];
   // 2026-12-07: card 4988 is registered only in the later snapshot; it may cite that one, for that card only.
   const cardFix=deployed.cards.includes(entry)&&audited.cardFix.cardIds.includes(entry.id)?[audited.cardFix.soul]:[];
  // 2026-12-12: Chapter 5 festival drops, festival cards and Hero cards cite the v0260 snapshot.
  const newFest=(deployed.cards.includes(entry)&&[...v0260.cardIds,...v0260.heroCardIds].includes(entry.id))||source.stageRefs?.some(ref=>ref.stageId.startsWith('c5f_'))||(deployed.items.includes(entry)&&v0260.itemIds.includes(entry.id))?[v0260.soul]:[];
  // 2026-12-12 V0.28.0: Chapter 4/5 UA drops of the re-imported monsters cite the v0280 snapshot.
  const v0280Drop=deployed.items.includes(entry)&&source.sourceType==='monsterDrop'&&v0280.dropMonsters.includes(source.monsterId)?[v0280.soul]:[];
  // 2026-12-22: Boundless Chapter I (bd1) — RO_GSET:* entries must cite bd1.main; UA:/Me:/kW:/other entries must cite bd1.soul.
  const isBd1Entry=(deployed.cards.includes(entry)&&bd1.cardIds.includes(entry.id))||source.stageRefs?.some(ref=>ref.stageId.startsWith('bd1_'))||(deployed.items.includes(entry)&&bd1.itemIds.includes(entry.id));
  const bd1Src=isBd1Entry?[source.evidence?.key?.startsWith('RO_GSET:')?bd1.main:bd1.soul]:[];
  const added=(deployed.cards.includes(entry)?skillSnap.cardIds:skillSnap.itemIds).includes(entry.id)?[skillSnap.soul]:[];
  // 2026-12-24 V0.34.0：地獄套裝部件引用該版 main。
  const hellSet=deployed.items.includes(entry)&&v0340.itemIds.includes(entry.id)&&source.hell5?[v0340.main]:[];
  // 2026-12-24 V0.35.0：異●卡片引用該版 soul。
  const aberrant=deployed.cards.includes(entry)&&v0350.aberrantCards[entry.id]?[v0350.soul]:[];
  // 2026-12-30 V0.39.0：新副本卡引用該版 main，王域新卡引用該版 soul。
  const v0390Card=deployed.cards.includes(entry)?(v0390.raidCardIds.includes(entry.id)?[v0390.main]:v0390.bossDomainCardIds.includes(entry.id)?[v0390.soul]:[]):[];
  const registered=[...v0390Card,...aberrant,...hellSet,...bd1Src,...added,...v0280Drop,...newFest,latest.main,latest.soul,audited.hans.main,audited.hans.soul,...fixed,...c4,...c4f,...c5,...cardFix].find(file=>file.file===source.evidence?.file);
  assert.ok(registered&&registered.sha256===source.evidence?.hash,'Unreviewed source evidence present');
  if(source.announcementEvidence){
   assert.ok([4604,4605].includes(entry.id)&&source.sourceType==='raid'&&source.verificationState==='official');
   assert.deepEqual(source.announcementEvidence,{file:audited.mechanicsLatest.news.file,hash:audited.mechanicsLatest.news.sha256,kind:'hans-official-news',key:'V0.40.0:raid-drop:'+entry.id});
  }
  for(const ref of source.stageRefs||[])assert.ok(stages.has(ref.stageId),'Non-HANS stage referenced: '+ref.stageId);
 }
}
const files=(folder)=>readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
 const full=path.join(folder,entry.name);
 return entry.isDirectory()?files(full):[full];
});
const shipped=files(root).map(f=>path.relative(root,f).replaceAll('\\','/'));
const ALLOWED_PWA_ICON_HASHES={
 'icons/apple-touch-icon.png':'9b23f69665f0828bbbdc8e2c69ba2a66550a4d852564efaca28f99d06fc9493d',
 'icons/icon-192.png':'35a083c5736b34f792f8570e7f415adb5a7f85ecbef34227360e3670c8d57714',
 'icons/icon-512.png':'c5f42f1092e5dcff2483238a991eee338ae17d89be2edcaf756e240435e7bf27',
};
const images=shipped.filter(f=>/\.(?:png|webp|jpe?g|gif|svg|avif)$/i.test(f)).sort();
assert.deepEqual(images,Object.keys(ALLOWED_PWA_ICON_HASHES).sort(),'Only designated PWA icons may ship');
const realRoot=realpathSync(root);
for (const [iconRel,expectedHash] of Object.entries(ALLOWED_PWA_ICON_HASHES)) {
 const iconFull=realpathSync(path.join(root,iconRel));
 assert.ok(iconFull.startsWith(realRoot+path.sep),'PWA icon resolves outside dist root: '+iconRel);
 const actualHash=createHash('sha256').update(readFileSync(iconFull)).digest('hex');
 assert.equal(actualHash,expectedHash,'PWA icon hash mismatch: '+iconRel);
}
const manifestPath=path.join(root,'manifest.webmanifest');
assert.ok(existsSync(manifestPath),'Public build missing manifest.webmanifest');
const bundles=shipped.filter(file=>file.endsWith('.js')).map(file=>readFileSync(path.join(root,file),'utf8')).join('\n');
for(const group of groups)assert.ok(bundles.includes(group.name),'Missing card set: '+group.id);
const webManifest=JSON.parse(readFileSync(manifestPath,'utf8'));
assert.equal(webManifest.id,'./','Web manifest id mismatch');
assert.equal(webManifest.start_url,'./','Web manifest start_url mismatch');
assert.equal(webManifest.scope,'./','Web manifest scope mismatch');
assert.equal(webManifest.display,'standalone','Web manifest must use standalone display');
assert.equal(webManifest.background_color,'#121b1e','Web manifest background_color mismatch');
assert.equal(webManifest.theme_color,'#151d21','Web manifest theme_color mismatch');
assert.ok(webManifest.name&&webManifest.short_name,'Web manifest missing name or short_name');
const expectedManifestIcons=[
 {src:'./icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
 {src:'./icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'maskable'},
 {src:'./icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
 {src:'./icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'},
];
assert.deepEqual(webManifest.icons,expectedManifestIcons,'Web manifest icons mismatch');
for (const icon of webManifest.icons) {
 const iconFile=realpathSync(path.resolve(root,icon.src));
 assert.ok(iconFile.startsWith(realRoot+path.sep),'Web manifest icon resolves outside dist root: '+icon.src);
}
const html=readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(!existsSync(path.join(root,'520520520')),'Private ranking must not ship with public wiki');
for (const page of [html]) {
 const policy=page.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
 assert.ok(policy&&policy.index<page.indexOf('<script'),'CSP must precede scripts');
 for (const directive of ["default-src 'none'","script-src 'self'","style-src 'self'","img-src 'self' data: https://ro.hans-webgametw.com","manifest-src 'self'","base-uri 'none'","form-action 'none'"])
  assert.ok(policy[1].split('; ').includes(directive),'Missing CSP directive: '+directive);
 // connect-src may add exactly one reviewed origin: the anonymous usage counter.
 const connect=policy[1].split('; ').find(d=>d.startsWith('connect-src '));
 assert.ok(connect==="connect-src 'self'"||connect==="connect-src 'self' https://hans-wiki-usage.bn26910586.workers.dev",'Unexpected connect-src: '+connect);
 assert.match(page,/<meta name="referrer" content="no-referrer">/);
 assert.match(page,/<link rel="manifest" href="\.\/manifest\.webmanifest"\s*\/?>/);
 assert.match(page,/<link rel="apple-touch-icon" sizes="180x180" href="\.\/icons\/apple-touch-icon\.png"\s*\/?>/);
 assert.match(page,/<meta name="theme-color" content="#151d21"\s*\/?>/);
}
const publicEntry=html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
assert.ok(publicEntry,'Public wiki entry script missing');
assert.doesNotMatch(html+readFileSync(path.join(root,publicEntry),'utf8'),/520520520/,'Ranking must stay outside the public wiki entry');
for (const sitemap of shipped.filter(file=>/^sitemap.*\.xml$/i.test(file)))
 assert.doesNotMatch(readFileSync(path.join(root,sitemap),'utf8'),/520520520/,'Ranking must stay outside sitemap');
assert.ok(shipped.every(file=>!/(?:^|\/)(?:snapshot\.json|rank-preview[^/]*)$/.test(file)),'Private rank snapshot or UI shipped');
assert.match(html,/HANS 漢斯服/);
assert.doesNotMatch(html,/ro-survivors\.com|fan-thumbs|approved-thumbs/);
console.log(JSON.stringify({status:'PASS',server:'hans',equipment:deployed.items.length,
 cards:deployed.cards.length,stages:deployed.stages.length,monsters:deployed.monsters.length,
 shippedImages:images.length,rawGameCodeShipped:false},null,2));
