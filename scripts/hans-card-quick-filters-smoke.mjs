// Browser regression for quick filters, deduplication and deep links. Optional live URL.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const live=process.argv[2],server=live?null:await createServer({server:{host:'127.0.0.1',port:5192,strictPort:false}});
let browser;
try{
 await server?.listen();
 const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [360,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url=base+'?page=cards&mode=gs&q='+encodeURIComponent('獸人英雄');
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'卡片快速篩選'}),rows=page.locator('.card-results .card-result');
  // 常用快篩常駐在列表上方，不需要先打開「篩選」。
  const openFilters=async()=>{await panel.waitFor()};
  const hard=panel.getByRole('checkbox',{name:'惡夢以上'}),normal=panel.getByRole('checkbox',{name:'一般卡片'}),raid=panel.getByRole('checkbox',{name:'普通團本'});
  const hero=panel.getByRole('checkbox',{name:'英雄卡'}),unique=page.getByRole('checkbox',{name:'同卡片僅顯示最高 GS 版本'}),difficulty=panel.getByLabel('團本卡難度',{exact:true});
  await rows.first().waitFor();
  await openFilters();
  assert.equal(await normal.isChecked(),true);assert.equal(await raid.isChecked(),true);assert.equal(await hard.isChecked(),false);assert.equal(await hero.isChecked(),false,'GS hides Hero cards by default');
  assert.equal(await page.getByRole('button',{name:'篩選',exact:true}).getAttribute('aria-expanded'),'false');
  assert.equal(await difficulty.count(),0);assert.doesNotMatch(await rows.allTextContents().then(x=>x.join(' ')),/惡夢|地獄/);
  const before=await rows.count();
  await hard.check();await difficulty.waitFor();
  assert.ok(await rows.count()>before);
  assert.match(await rows.first().innerText(),/地獄Ⅳ/);
  await unique.check();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/地獄Ⅳ/);
  await difficulty.selectOption('2');assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/地獄/);assert.doesNotMatch(await rows.first().innerText(),/地獄Ⅱ|地獄Ⅲ|地獄Ⅳ/);
  await rows.first().click();
  const dialog=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
  const versions=dialog.getByRole('group',{name:'卡片版本',exact:true});
  await versions.waitFor();
  assert.ok(await versions.getByRole('button').count()>=6);
  const all=await versions.getByRole('button').allTextContents();assert.ok(all.some(s=>s.includes('地獄Ⅳ')));
  await versions.getByRole('button',{name:'地獄Ⅳ團本',exact:true}).click();assert.match(await dialog.innerText(),/地獄Ⅳ/);
  const other=versions.locator('button[aria-pressed="false"]').first();const otherName=(await other.textContent()).trim();
  await other.click();
  await versions.locator('button[aria-pressed="true"]',{hasText:otherName}).waitFor();
  const focused=await page.evaluate(()=>({text:document.activeElement?.textContent?.trim(),pressed:document.activeElement?.getAttribute('aria-pressed'),group:document.activeElement?.closest('[data-focus-group]')?.getAttribute('data-focus-group')}));
  assert.deepEqual(focused,{text:otherName,pressed:'true',group:'versions'},'Focus stays on the chosen version after switching');
  const close=dialog.getByRole('button',{name:'關閉',exact:true});
  await close.click();await close.waitFor({state:'hidden'});
  await openFilters();
  await hard.uncheck();assert.doesNotMatch(await rows.allTextContents().then(x=>x.join(' ')),/惡夢|地獄/);assert.equal(await rows.count(),1);
  await normal.uncheck();await raid.uncheck();assert.equal(await rows.count(),0);assert.match(await page.locator('.card-quick-status').innerText(),/0 筆結果/);
  await normal.check();await raid.check();await hard.check();assert.equal(await rows.count(),1);
  await panel.getByRole('button',{name:'小怪',exact:true}).click();assert.equal(await rows.count(),0);
  await panel.getByRole('button',{name:'MVP',exact:true}).click();assert.equal(await rows.count(),1);
  await page.reload({waitUntil:'domcontentloaded'});await openFilters();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.isChecked(),true);
  assert.equal(await panel.getByRole('button',{name:'MVP',exact:true}).getAttribute('aria-pressed'),'true');
  await page.goto(url,{waitUntil:'domcontentloaded'});await openFilters();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.isChecked(),true);
  await page.goto(url+'&cv=normal,raid&cr=all&cu=0',{waitUntil:'domcontentloaded'});await openFilters();
  assert.equal(await hard.isChecked(),false);assert.equal(await unique.isChecked(),false);
  await page.getByRole('button',{name:'查卡片',exact:true}).click();
  await openFilters();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.count(),0);
  await page.getByRole('button',{name:'GS 排行',exact:true}).click();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.isChecked(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: defaults, independent filters, difficulty, dedup, detail, URL, persistence, view switching');
  await context.close();
 }
}finally{await browser?.close();await server?.close();}
