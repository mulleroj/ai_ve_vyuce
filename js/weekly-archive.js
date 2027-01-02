(function(){
  'use strict';
  function initArchive(){
    const area=document.querySelector('[data-weekly-archive]');
    if(!area)return;
    const groups=[...area.querySelectorAll('[data-weekly-year]')];
    const cards=[...area.querySelectorAll('[data-weekly-card]')];
    const controls=area.querySelector('[data-weekly-controls]');
    if(!controls||!cards.length)return;
    const year=controls.querySelector('#weekly-year');
    const query=controls.querySelector('#weekly-query');
    const reset=controls.querySelector('[data-weekly-reset]');
    const status=controls.querySelector('[data-weekly-result]');
    const empty=area.querySelector('[data-weekly-no-match]');
    const normalized=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    function apply(){
      const words=normalized(query.value).split(/\s+/).filter(Boolean);
      let count=0;
      for(const card of cards){
        const haystack=normalized(card.textContent+' '+card.getAttribute('data-weekly-card'));
        const visible=(year.value==='all'||card.dataset.weeklyCard.startsWith(year.value+'-'))&&words.every(word=>haystack.includes(word));
        card.hidden=!visible;
        if(visible)count++;
      }
      for(const group of groups)group.hidden=![...group.querySelectorAll('[data-weekly-card]')].some(card=>!card.hidden);
      status.textContent='Zobrazeno '+count+' z '+cards.length+' vydání.';
      if(empty)empty.hidden=count!==0;
      reset.disabled=year.value==='all'&&!query.value;
    }
    controls.hidden=false;
    year.addEventListener('change',apply);
    query.addEventListener('input',apply);
    reset.addEventListener('click',()=>{year.value='all';query.value='';apply();query.focus()});
    apply();
  }
  // Volitelná navigace u budoucích detailů vydání. Vždy vede i bez JS zpět do archivu.
  function initIssueNavigation(){
    const nav=document.querySelector('[data-weekly-navigation]');
    if(!nav||!Array.isArray(window.siteArticles))return;
    const series='Co týden v AI dal… a vzal';
    const items=window.siteArticles.filter(a=>a.series===series&&/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(a.weeklyIssue||''))
      .sort((a,b)=>a.weeklyIssue.localeCompare(b.weeklyIssue));
    const leaf=location.pathname.split('/').filter(Boolean).pop()||'';
    const current=items.findIndex(a=>a.href===leaf||a.href===leaf+'.html');
    if(current<0)return;
    const links=nav.querySelector('.weekly-nav-links');
    if(!links)return;
    for(const [item,label,rel] of [[items[current-1],'← Starší vydání: ','prev'],[items[current+1],'Novější vydání: ','next']]){
      if(!item)continue;
      const link=document.createElement('a');
      link.href=item.href;
      link.rel=rel;
      link.textContent=label+item.weeklyIssue.replace('-W',' / týden ');
      links.append(link);
    }
  }
  function init(){initArchive();initIssueNavigation()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
