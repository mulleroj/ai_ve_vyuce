'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {isoPeriod,selectIssues,renderWeeklyArchive,SERIES,CATEGORY}=require('./build-weekly-archive');
const root=path.resolve(__dirname,'..');
const base={series:SERIES,category:CATEGORY,contentType:'magazine',href:'gemini-notebook-immersive-audio.html',title:'UKÁZKA',summary:'Testovací text, nikoli zpráva.',image:'images/ai-tydenik-robot-podklad.webp'};
let passed=0;
const test=(name,fn)=>{fn();console.log('PASS',name);passed++};
test('ISO 2026-W53 přes kalendářní přelom',()=>assert.deepEqual(isoPeriod('2026-W53'),{year:2026,week:53,start:'28. 12. 2026',end:'3. 1. 2027',id:'2026-W53'}));
test('ISO 2027-W01',()=>assert.deepEqual(isoPeriod('2027-W01'),{year:2027,week:1,start:'4. 1. 2027',end:'10. 1. 2027',id:'2027-W01'}));
test('odmítnutí neexistujícího W53/2027',()=>assert.throws(()=>isoPeriod('2027-W53'),/Neplatný týden/));
test('odmítnutí špatného formátu a W00',()=>{for(const bad of ['2027-1','2027-W1','2027-W00','2027-W54'])assert.throws(()=>isoPeriod(bad))});
test('řazení podle ISO týdne nezávisle na datu publikace',()=>assert.deepEqual(selectIssues([{...base,weeklyIssue:'2026-W53',date:'2027-01-03'},{...base,weeklyIssue:'2027-W02',date:'2027-01-18'},{...base,weeklyIssue:'2027-W01',date:'2027-01-12'}],root).map(x=>x.period.id),['2027-W02','2027-W01','2026-W53']));
test('běžné novinky nemají místo v týdeníku',()=>assert.equal(selectIssues([{href:'a.html',category:'Novinka'}],root).length,0));
test('nesmí existovat dvě čísla stejného vydání',()=>assert.throws(()=>selectIssues([{...base,weeklyIssue:'2026-W53'},{...base,href:'ai-novinky.html',weeklyIssue:'2026-W53'}],root),/Duplicitní ISO/));
test('chybná rubrika nebo chybějící atributy odmítnuty',()=>assert.throws(()=>selectIssues([{...base,category:'Novinka',weeklyIssue:'2026-W53'}],root),/správnou series/));
test('chybějící titulní karta odmítnuta',()=>assert.throws(()=>selectIssues([{...base,weeklyIssue:'2026-W53',image:'images/neexistuje.png'}],root),/chybí titulní grafika/));
test('prázdný archiv je poctivý a neobsahuje makety vydání',()=>{let html=renderWeeklyArchive([],root);assert.ok(html.includes('První vydání zatím není zveřejněno'));assert.ok(!html.includes('data-weekly-card='))});
test('generované karty existují i bez JS, skupiny 2027 a 2026',()=>{let html=renderWeeklyArchive([{...base,weeklyIssue:'2026-W53'},{...base,weeklyIssue:'2027-W01'}],root);assert.ok(html.indexOf('data-weekly-year="2027"')<html.indexOf('data-weekly-year="2026"'));assert.equal((html.match(/data-weekly-card=/g)||[]).length,2);assert.ok(html.includes('TÝDEN 53 / 2026'));assert.ok(html.includes('28. 12. 2026 – 3. 1. 2027'))});
test('HTML escaping textu vydání',()=>{let html=renderWeeklyArchive([{...base,weeklyIssue:'2027-W01',title:'A < B & C'}],root);assert.ok(html.includes('A &lt; B &amp; C'))});
test('neplatný týdeník zastaví společný generátor před zápisem',()=>{
 const fs=require('node:fs'),os=require('node:os'),vm=require('node:vm'),cp=require('node:child_process');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'weekly-negative-'));try{
  const c={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'js/site-articles.js'),'utf8'),c);
  const articles=c.window.siteArticles;Object.assign(articles[0],{series:SERIES,category:CATEGORY,contentType:'magazine',weeklyIssue:'2027-W53',image:'images/ai-tydenik-robot-podklad.webp'});
  const src=path.join(tmp,'catalog.js'),out=path.join(tmp,'out');fs.writeFileSync(src,'window.siteArticles = '+JSON.stringify(articles)+';');
  const run=cp.spawnSync(process.execPath,[path.join(root,'scripts/build-catalog-pages.js'),'--catalog-file',src,'--output-dir',out],{cwd:root,encoding:'utf8'});
  assert.notEqual(run.status,0);assert.ok(run.stderr.includes('Neplatný týden ISO'));assert.ok(!fs.existsSync(out));
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
console.log(passed+' / '+passed+' kontrol PASS');
