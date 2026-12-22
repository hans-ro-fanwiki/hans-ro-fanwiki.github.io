import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {choose} from './select-menu-helper.mjs';
import {withPreview} from './preview-browser.mjs';

const readJson=rel=>JSON.parse(readFileSync(new URL('../'+rel,import.meta.url),'utf8'));
const bd1=readJson('src/data/hans-bd1.json');
const cardSets=readJson('src/data/hans-card-sets.json');
const catalog=readJson('public/data/catalog.json');
const fixedWeapon=bd1.eleForge.fixedWeapons[0];
const starterWeapon=catalog.items.find(item=>item.slot==='weapon'&&item.sources.some(source=>source.sourceType==='starter'));
const fixedIds=new Set(bd1.eleForge.fixedWeapons.map(weapon=>weapon.id));
const forgeableWeapon=catalog.items.find(item=>item.slot==='weapon'&&!fixedIds.has(item.id)&&
 item.sources.some(source=>source.sourceType==='monsterDrop'&&source.verificationState==='official'&&source.stageRefs.some(ref=>ref.verified&&bd1.stageIds.includes(ref.stageId))));
const boundlessCardSets=cardSets.sets.filter(set=>Number(set.id.slice(1))>=9);
assert.ok(starterWeapon&&forgeableWeapon,'missing starter or forgeable weapon fixture');

await withPreview({live:process.env.WIKI_SMOKE_URL},async (browser,base)=>{
 for(const width of [390,1280]){
  const mobile=width<500;
  const context=await browser.newContext({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,locale:'zh-TW'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(8500);
  page.on('pageerror',error=>errors.push(error.message));
  const go=path=>page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
  const press=locator=>mobile?locator.tap():locator.click();
  const fits=async label=>{
   const m=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
   assert.ok(m.scroll<=m.inner+1,label+' overflow at '+width+'px: '+m.scroll+'>'+m.inner);
  };
  try{
   // 1. Chapter chip switch and collapsed summary.
   await go('?page=stages');
   const chip=page.getByRole('group',{name:'選擇章節'}).getByRole('button',{name:/無際篇章/});
   await chip.waitFor();
   await press(chip);
   await page.waitForURL(/ch=60/);
   const region=page.getByRole('region',{name:'無際篇章關卡'});
   await region.waitFor();
   assert.equal(await region.locator('.stage-heading').count(),bd1.stageIds.length);
   const summary=page.locator('#boundless-summary');
   await summary.waitFor();
   assert.equal(await summary.getAttribute('open'),null,'summary must start collapsed');
   assert.equal(await summary.locator('.boundless-table').isVisible(),false);
   await press(summary.locator(':scope > summary'));
   await summary.locator('.boundless-table').waitFor({state:'visible'});
   const text=await summary.innerText();
   for(const r of bd1.regions)assert.ok(text.includes(r.name),'missing region '+r.name);
   assert.match(text,/8:00/);
   assert.match(text,/10%/);
   assert.match(text,/60 次/);
   assert.match(text,/屬性鍛造/);
   assert.match(text,/僅在無際篇章生效/);
   assert.ok(await page.locator('#element-forge').isVisible());
   await fits('stages');

   // 2. Deep link opens the summary at the forge anchor.
   await go('?page=stages&ch=60#element-forge');
   await page.locator('#element-forge').waitFor({state:'visible'});
   assert.notEqual(await page.locator('#boundless-summary').getAttribute('open'),null);

   // 3. Weapon details show forge status.
   const forgeNote=async(id,pattern)=>{
    await go('?page=items&detail=item:'+id);
    const note=page.locator('.weapon-forge-note');
    await note.waitFor();
    assert.match(await note.innerText(),pattern,'weapon '+id);
    return note;
   };
   const fixedNote=await forgeNote(fixedWeapon.id,new RegExp('固定屬性（'+fixedWeapon.elementName+'），不可鍛造'));
   assert.equal(await fixedNote.locator('details').getAttribute('open'),null,'stone list must start collapsed');
   await press(fixedNote.locator('details > summary'));
   assert.equal(await fixedNote.locator('details li').count(),bd1.eleForge.stones.length);
   assert.equal(await fixedNote.locator('details a[href="?page=stages&ch=60#boundless-summary"]').count(),bd1.eleForge.stones.length);
   await press(fixedNote.locator('details a[href="?page=stages&ch=60#boundless-summary"]').first());
   await page.waitForURL(/ch=60#boundless-summary/);
   await page.locator('#boundless-summary[open]').waitFor();
   await page.locator('#boundless-summary .boundless-table').waitFor({state:'visible'});
   await go('?page=items&detail=item:'+fixedWeapon.id);
   await page.locator('.weapon-forge-note').waitFor();
   await fits('fixed weapon');
   await forgeNote(starterWeapon.id,/初始武器，不可鍛造/);
   await forgeNote(forgeableWeapon.id,/可鍛造（僅無際有效）/);
   const version=page.getByRole('dialog').getByRole('combobox',{name:'裝備版本',exact:true});
   await choose(version,'bd1:10:6');
   assert.match(await page.getByRole('dialog').innerText(),/・T10・無際/);
   await fits('forgeable weapon');

   // 4. Non-weapon details do not show the forge line.
   const armor=catalog.items.find(item=>item.slot==='armor'&&item.sources.some(source=>source.stageRefs.some(ref=>bd1.stageIds.includes(ref.stageId))));
   assert.ok(armor,'missing BD1 armor fixture');
   await go('?page=items&detail=item:'+armor.id);
   await page.getByRole('dialog').waitFor();
   assert.equal(await page.locator('.weapon-forge-note').count(),0);

   // 5. Boundless card sets and gear sets.
   await go('?page=cards&mode=sets');
   for(const set of boundlessCardSets){
    const entry=page.locator('#card-set-'+set.id);
    await entry.waitFor();
    assert.match(await entry.innerText(),new RegExp(set.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   }
   await fits('card sets');
   await go('?page=sets');
   const southSea=page.locator('#gear-set-south_sea');
   await southSea.waitFor();
   assert.match(await southSea.locator('summary').innerText(),/限 T10・無際/);
   assert.match(await southSea.locator('summary').innerText(),/頭目 \+33%/);
   const phantom=page.locator('#gear-set-b1_phantom');
   await press(phantom.locator('summary'));
   const phantomText=await phantom.innerText();
   assert.match(phantomText,/3 件/);
   assert.match(phantomText,/技能冷卻 −5%/);
   assert.match(phantomText,/時間超越/);
   await fits('gear sets');

   // 6. World boss note.
   await go('?page=events#world-boss-lost-dragon');
   const dragon=page.locator('#world-boss-lost-dragon');
   await dragon.waitFor();
   assert.match(await dragon.innerText(),new RegExp(bd1.worldBossLostDragon.headgear.name));
   await fits('events');

   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: boundless chip, collapsed summary, forge status, card/gear sets, world boss');
  }finally{await context.close();}
 }
});
