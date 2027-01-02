'use strict';
const fs=require('node:fs');
const path=require('node:path');
const SERIES='Co týden v AI dal… a vzal';
const CATEGORY='AI týdeník';
const PAGE='co-tyden-v-ai-dal-a-vzal.html';
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const monday=year=>{
  const date=new Date(Date.UTC(year,0,4));date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);return date;
};
function isoPeriod(id){
  const match=String(id).match(/^(\d{4})-W(\d{2})$/);
  if(!match)throw new Error('Neplatné vydání ISO: '+id);
  const year=Number(match[1]),week=Number(match[2]);
  if(year<1900||year>2199)throw new Error('Neplatný rok ISO: '+id);
  const first=monday(year),next=monday(year+1);
  const max=Math.round((next-first)/604800000);
  if(week<1||week>max)throw new Error('Neplatný týden ISO: '+id);
  const start=new Date(first.getTime()+(week-1)*604800000),end=new Date(start.getTime()+518400000);
  const fmt=d=>d.getUTCDate()+'. '+(d.getUTCMonth()+1)+'. '+d.getUTCFullYear();
  return {year,week,start:fmt(start),end:fmt(end),id};
}
function selectIssues(articles,root){
  const seen=new Set(),issues=[];
  for(const a of articles){
    const marked=a.series===SERIES||a.category===CATEGORY||a.weeklyIssue!==undefined;
    if(!marked)continue;
    if(a.series!==SERIES||a.category!==CATEGORY||a.contentType!=='magazine')throw Error(a.href+': týdeník vyžaduje správnou series, category a contentType');
    const period=isoPeriod(a.weeklyIssue);
    if(seen.has(period.id))throw Error('Duplicitní ISO vydání: '+period.id);
    seen.add(period.id);
    if(!a.image||!/^images\/[^?#]+$/i.test(a.image)||a.image.includes('..')||(root&&!fs.existsSync(path.join(root,a.image))))throw Error(a.href+': chybí titulní grafika vydání');
    issues.push({...a,period});
  }
  return issues.sort((a,b)=>b.period.id.localeCompare(a.period.id));
}
function weeklyArt(){
  return '<div class="weekly-banner-art" aria-hidden="true"><svg viewBox="0 18 490 440" preserveAspectRatio="xMidYMid meet" focusable="false"><defs><filter id="weekly-archive-hero-contour-feather" x="-15%" y="-15%" width="130%" height="130%"><feGaussianBlur stdDeviation="6"/></filter><mask id="weekly-archive-hero-robot-cutout" maskUnits="userSpaceOnUse" x="0" y="18" width="490" height="440"><path fill="white" filter="url(#weekly-archive-hero-contour-feather)" d="M -12 183 C 18 107 88 47 172 39 C 240 30 302 57 339 105 C 357 126 367 153 365 180 C 366 190 376 190 377 205 C 379 219 372 228 370 234 C 374 249 382 267 385 285 C 390 303 392 323 389 337 C 407 331 427 338 440 351 C 452 355 463 365 469 381 C 487 393 489 425 479 448 L 468 472 L 62 472 C 72 444 81 410 77 383 C 29 371 5 342 -12 312 Z"/></mask><linearGradient id="weekly-archive-hero-body-fade" x1="0%" x2="0%" y1="0%" y2="100%"><stop offset="0" stop-color="white"/><stop offset="75%" stop-color="white"/><stop offset="100%" stop-color="black"/></linearGradient><mask id="weekly-archive-hero-body-mask" maskUnits="userSpaceOnUse" x="0" y="18" width="490" height="440"><rect x="0" y="18" width="490" height="440" fill="url(#weekly-archive-hero-body-fade)"/></mask></defs><g mask="url(#weekly-archive-hero-body-mask)"><image href="images/ai-tydenik-robot-podklad.webp" width="1672" height="941" x="0" y="0" mask="url(#weekly-archive-hero-robot-cutout)"/></g></svg></div>';
}
function issueCard(a){
  const p=a.period;
  return '<li class="weekly-card" data-weekly-card="'+escapeHtml(p.id)+'"><a class="weekly-card-link" href="'+escapeHtml(a.href)+'"><img class="weekly-card-media" src="'+escapeHtml(a.image)+'" alt="" width="1672" height="941" loading="lazy" decoding="async"><div class="weekly-card-copy"><div class="weekly-card-meta"><span class="weekly-badge">TÝDEN '+String(p.week).padStart(2,'0')+' / '+p.year+'</span><span>'+escapeHtml(p.start+' – '+p.end)+'</span></div><h4>'+escapeHtml(a.title)+'</h4><p>'+escapeHtml(a.summary)+'</p><span class="weekly-cta">Číst vydání <span aria-hidden="true">→</span></span></div></a></li>';
}
function renderWeeklyArchive(articles,root){
  const issues=selectIssues(articles,root);
  const byYear=new Map();
  for(const a of issues){if(!byYear.has(a.period.year))byYear.set(a.period.year,[]);byYear.get(a.period.year).push(a)}
  const years=[...byYear.keys()];
  const content=issues.length?
    '<section class="weekly-controls" data-weekly-controls hidden aria-label="Filtrování vydání"><div class="weekly-filter-row"><div><label for="weekly-year">ISO rok</label><select id="weekly-year"><option value="all">Všechny roky</option>'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join('')+'</select></div><div><label for="weekly-query">Najít týden nebo téma</label><input id="weekly-query" type="search" placeholder="Např. 53, Gemini nebo bezpečnost"></div><button class="button button-outline" data-weekly-reset type="button">Vymazat filtry</button></div><p class="weekly-result" data-weekly-result role="status" aria-live="polite"></p></section>'+
    '<div class="weekly-years">'+years.map(y=>'<section class="weekly-year" data-weekly-year="'+y+'" aria-labelledby="year-'+y+'"><div class="weekly-year-heading"><h3 id="year-'+y+'">'+y+'</h3><small>'+byYear.get(y).length+' vydání</small></div><ul class="weekly-card-grid'+(byYear.get(y).length===1?' weekly-card-grid--single':byYear.get(y).length===2?' weekly-card-grid--pair':'')+'">'+byYear.get(y).map(issueCard).join('\n')+'</ul></section>').join('\n')+'</div><div class="weekly-empty" data-weekly-no-match hidden><strong>Žádné vydání neodpovídá filtrům.</strong><p>Zkuste jiný týden, rok nebo hledaný výraz.</p></div>':
    '<div class="weekly-empty"><strong>První vydání zatím není zveřejněno.</strong><p>Po zveřejnění tu najdete všechna čísla týdeníku od nejnovějšího. Každé bude označeno rokem, číslem ISO týdne a přesným obdobím.</p><a class="button button-outline" href="ai-novinky.html">Mezitím prozkoumat novinky <span aria-hidden="true">→</span></a></div>';
  const template=fs.readFileSync(path.join(root,'content/catalog/weekly-archive.html'),'utf8');
  return template.replace('<!-- WEEKLY_ART -->',weeklyArt()).replace('<!-- WEEKLY_ISSUES -->',content);
}
module.exports={renderWeeklyArchive,selectIssues,isoPeriod,weeklyArt,SERIES,CATEGORY,PAGE};
