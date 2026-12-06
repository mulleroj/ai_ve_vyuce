#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { render: renderHeader } = require('./build-site-header');
const { renderSiteLayout } = require('./render-site-layout');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');
const option = name => { const index=process.argv.indexOf(name); return index<0?null:process.argv[index+1]||null; };
const outputRoot = path.resolve(option('--output-dir') || root);
const normalizeLineEndings = value => value.replace(/\r\n?/g, '\n');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const catalogSummaries = JSON.parse(read('content/catalog/card-summaries.json'));
function normalizeCatalogHtml(html) {
  return normalizeLineEndings(html)
    .replace(/[\t ]*(<link\b[^>]*href="css\/site-(?:navigation|footer)\.css[^"]*"[^>]*>)/g, '$1')
    .replace(/(<\/header>)\s*(<(?:main id="obsah">|section class="catalog-hero\b))/g, '$1$2')
    .trimEnd();
}
const write = (p, source) => {
  const value = p.endsWith('.html') ? renderSiteLayout(p, source) : source;
  const target = path.join(outputRoot, p);
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
  const normalize = p.endsWith('.html') ? normalizeCatalogHtml : normalizeLineEndings;
  if (current !== null && normalize(current) === normalize(value)) {
    if (check) console.log(`OK ${p}`);
    return;
  }
  if (check) {
    throw new Error(`${p} is stale; run node scripts/build-catalog-pages.js`);
  } else { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, value); }
};
const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const context = { window: {} };
vm.runInNewContext(option('--catalog-file') ? fs.readFileSync(path.resolve(option('--catalog-file')),'utf8') : read('js/site-articles.js'), context);
const articles = context.window.siteArticles;
if (!Array.isArray(articles)) throw new Error('Catalog must be an array of articles');
const hrefs = new Set();
const directoryOrders = new Map();
for (const a of articles) {
  for (const field of ['href','title','summary','category','date','dateLabel','icon','badgeClass']) {
    if (typeof a[field] !== 'string' || !a[field].trim()) throw new Error(`${a.href || '(no href)'} missing or invalid ${field}`);
  }
  if (!Array.isArray(a.tags) || !a.tags.length || a.tags.some(tag => typeof tag !== 'string' || !tag.trim())) throw new Error(`${a.href}: tags must be a non-empty array of strings`);
  const parsedDate = new Date(`${a.date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== a.date) throw new Error(`${a.href}: invalid ISO date ${a.date}`);
  if (!/^\S+\.html(?:[?#].*)?$/.test(a.href) || /^(?:[a-z]+:|\/|\\)/i.test(a.href)) throw new Error(`${a.href}: href must be a relative HTML page URL`);
  if (hrefs.has(a.href)) throw new Error(`Duplicate catalog href ${a.href}`);
  hrefs.add(a.href);
  if (a.topics !== undefined && (!Array.isArray(a.topics) || a.topics.some(topic=>typeof topic!=='string'||!topic.trim()) || new Set(a.topics).size!==a.topics.length)) throw new Error(`${a.href}: topics must be unique non-empty strings`);
  if (a.directoryOrder !== undefined) {
    if (!Number.isInteger(a.directoryOrder) || a.directoryOrder < 1) throw new Error(`${a.href}: directoryOrder must be a positive integer`);
    for (const topic of a.topics || []) {
      const key=`${topic}:${a.directoryOrder}`;
      if(directoryOrders.has(key)) throw new Error(`Duplicate directoryOrder ${a.directoryOrder} in ${topic}: ${directoryOrders.get(key)} and ${a.href}`);
      directoryOrders.set(key,a.href);
    }
  }
  for (const field of ['directoryTitle','directorySummary','directoryGroup']) if(a[field]!==undefined&&typeof a[field]!=='string'||a[field]!==undefined&&!a[field].trim()) throw new Error(`${a.href}: ${field} must be a non-empty string`);
  if (a.topics?.includes('ai-agents') && !['Základy','Architektura','Praxe','Bezpečnost'].includes(a.directoryGroup)) throw new Error(`${a.href}: invalid or missing directoryGroup for AI agent directory`);
  const target = path.resolve(root, a.href.split(/[?#]/, 1)[0]);
  if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) throw new Error(`Missing or invalid article target ${a.href}`);
}
const mainGroups = [
  {id:'novinky', title:'AI ve vzdělávání', lead:'Změny, novinky a myšlenky, které ovlivňují školu a každodenní práci učitele.', match:a=>a.contentType==='magazine'||a.category==='AI ve vzdělávání'||a.category==='Novinka'||a.category==='Filozofování s AI'},
  {id:'navody', title:'Praktické návody', lead:'Konkrétní nástroje a postupy, které můžete vyzkoušet při přípravě i ve výuce.', match:a=>a.contentType==='guide'||a.contentType==='tool-guide'||a.category==='Návod'||a.category==='Nástroj krok za krokem'||a.category==='Nástroj'},
  {id:'workflow', title:'Workflow pro učitele', lead:'Ověřené pracovní postupy, které propojují nástroje a jednotlivé kroky.', match:a=>a.contentType==='workflow'||a.category==='Workflow'||a.category==='AI V PRAXI'},
  {id:'temata', title:'AI agenti, nástroje a další témata', lead:'Další články o AI asistentech, vibe codingu, přípravě výuky a souvisejících tématech.', match:a=>!mainGroups.slice(0,3).some(g=>g.match(a))}
];
const guides = articles.filter(a => ['guide','tool-guide','workflow'].includes(a.contentType) || ['Návod','Nástroj krok za krokem','Workflow'].includes(a.category));
const guideHrefSet = new Set(guides.map(a=>a.href));
const preservedGuideLinks=['ai-novinka-ai-duvod-premyslet.html','ai-navod-gemini-notebook-priprava.html','ai-navod-gemini-notebook-vyuka.html','ai-navod-commands-chatgpt.html','ai-navod-gemini-notebook-infografiky.html','ai-navod-prep-prompty.html','ai-navod-edit-kontrola.html','ai-navod-chatgpt-vizualni-materialy.html','ai-navod-7-univerzalnich-promptu.html'];
for (const href of preservedGuideLinks) if(!hrefs.has(href)) throw new Error(`Old guide target missing from central catalog: ${href}`);
const siteHeader = (page, activeArea) =>
  '<a class="skip-link" href="#obsah">Přejít na obsah</a>' + renderHeader(page, activeArea);
const header = (title, desc, isGuide=false) => {
 const metadata = isGuide ? {
   title:'Praktické návody pro AI ve výuce | AI ve Výuce',
   description:'Praktické návody pro učitele: jak začít s AI, psát dobrá zadání a kontrolovat výstupy.',
   ogTitle:'Praktick&#233; n&#225;vody pro AI ve v&#253;uce | AI ve V&#253;uce',
   ogDescription:'Praktick&#233; n&#225;vody pro učitele: jak za&#269;&#237;t s AI, ps&#225;t dobr&#225; zad&#225;n&#237; a kontrolovat v&#253;stupy.'
 } : {
   title:'AI pro vzdělávání – AI ve vzdělávání: co opravdu stojí za pozornost | AI ve Výuce',
   description:'AI ve vzdělávání: co opravdu stojí za pozornost, praktické návody a workflow pro učitele. Objevujte možnosti umělé inteligence ve výuce krok za krokem.',
   ogTitle:'AI pro vzděl&#225;v&#225;n&#237; – AI ve vzděl&#225;v&#225;n&#237;: co opravdu stoj&#237; za pozornost | AI ve V&#253;uce',
   ogDescription:'AI ve vzděl&#225;v&#225;n&#237;: co opravdu stoj&#237; za pozornost, praktick&#233; n&#225;vody a workflow pro učitele. Objevujte možnosti uměl&#233; inteligence ve v&#253;uce krok za krokem.'
 };
 const page=isGuide?'ai-navody.html':'ai.html', activeArea=isGuide?'prepare':'discover';
 const canonical = 'https://ai-ve-vyuce.netlify.app/'+(isGuide?'ai-navody':'ai');
 const icons = [[16,'favicon-16x16.png'],[32,'favicon-32x32.png'],[48,'favicon-48x48.png'],[64,'favicon-64x64.png'],[192,'icon-192.png'],[512,'favicon-512.png']].map(([size,src]) => '<link rel="icon" type="image/png" sizes="'+size+'px" href="/'+src+'?v=robot-20261103">').join('\n  ');
 return ['<!DOCTYPE html>','<html lang="cs"><head>','<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">','<title>'+escape(metadata.title)+'</title><meta name="description" content="'+escape(metadata.description)+'">','<link rel="canonical" href="'+canonical+'"><meta property="og:title" content="'+metadata.ogTitle+'"><meta property="og:description" content="'+metadata.ogDescription+'"><meta property="og:url" content="'+canonical+'">',icons,'<link rel="shortcut icon" href="/favicon.ico?v=robot-20261103">','<link rel="stylesheet" href="css/catalog-directory.css?v='+(isGuide?'20261206-guide-hero':'20261103-catalog')+'"><link rel="stylesheet" href="css/site-navigation.css?v=20261115-catalog-wave19">','</head><body class="site-navigation-enabled" data-site-navigation-area="'+activeArea+'">',siteHeader(page,activeArea),'<main id="obsah">'].join('\n');
};
const robot = `<div class="catalog-hero-art" aria-hidden="true"><img src="images/ai-ve-vyuce-robot-navody-transparentni.webp" alt="" width="1754" height="897" fetchpriority="high"></div>`;
const hero = (title, lead, isGuide=false) => `<section class="catalog-hero${isGuide?' catalog-hero-guides':''}"><div class="catalog-hero-copy"><p class="eyebrow">AI ve výuce${isGuide?'':' 2.0'} · ${isGuide?'Prakticky a krok za krokem':'Rozcestník obsahu'}</p><h1>${title}</h1><p class="hero-lead">${lead}</p><div class="hero-links"><a href="#${isGuide?'katalog-navodu':'novinky'}">Prohlédnout obsah <span aria-hidden="true">↓</span></a>${isGuide?'<a class="subtle-link" href="ai.html">Všechny články AI</a>':''}</div></div>${robot}</section>`;
const articleImage = article => {
 if(article.image&&fs.existsSync(path.join(root,article.image))) return {src:article.image,alt:article.imageAlt||article.directoryTitle||article.title};
 const html=read(article.href);
 for(const match of html.matchAll(/<img\b[^>]*>/gi)){
  const tag=match[0]; const src=tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
  if(!src||/^(?:https?:)?\/\//i.test(src)||/(?:logo|favicon|icon|robot-navody|ai-ve-vyuce-robot)/i.test(src)) continue;
  const local=src.replace(/^\//,''); if(!fs.existsSync(path.join(root,local))) continue;
  const alt=tag.match(/\balt=["']([^"']*)["']/i)?.[1];
  return {src:local,alt:alt&&alt.trim()?alt:article.directoryTitle||article.title};
 }
 return null;
};
const card = (a,directoryCopyFlag=false,coverPath=null) => {
 a = { ...a, summary: catalogSummaries[a.href] ?? a.summary };
 const useDirectoryCopy = directoryCopyFlag === true;
 const title = useDirectoryCopy ? (a.directoryTitle || a.title) : a.title;
 const summary = useDirectoryCopy ? (a.directorySummary || a.summary) : a.summary;
 const searchable = [title,summary,...(title===a.title?[]:[a.title]),...(summary===a.summary?[]:[a.summary]),a.category,a.tags.join(' '),a.href];
 const tags = (a.tags || []).slice(0,3).map(tag => `<span class="tag-chip">${escape(tag)}</span>`).join('');
 const resolvedImage = typeof coverPath === "string" ? (fs.existsSync(path.join(root,coverPath)) ? {src:coverPath,alt:"",decorative:true} : null) : useDirectoryCopy ? articleImage({...a,directoryTitle:title}) : a.image&&fs.existsSync(path.join(root,a.image)) ? {src:a.image,alt:a.imageAlt||title} : null;
 const image = resolvedImage ? `<div class="card-media"><img src="${escape(resolvedImage.src)}" alt="${escape(resolvedImage.decorative?"":resolvedImage.alt||title)}"${resolvedImage.decorative?' width="640" height="360"':''} loading="lazy"></div>` : `<div class="card-media card-fallback" aria-hidden="true"><span>${escape(a.icon)}</span></div>`;
 return `<article class="article-card" data-card data-href="${escape(a.href)}" data-category="${escape(a.category)}" data-content-type="${escape(a.contentType||'')}"${a.directoryGroup?` data-directory-group="${escape(a.directoryGroup)}"`:''} data-search="${escape(searchable.join(' '))}"><a class="card-link" href="${escape(a.href)}">${image}<div class="card-copy"><div class="card-meta"><span class="category-pill">${escape(a.category)}</span>${a.date&&a.dateLabel?`<time datetime="${escape(a.date)}">${escape(a.dateLabel)}</time>`:''}</div><div class="card-tags" aria-label="Štítky">${tags}</div><h3>${escape(title)}</h3><p>${escape(summary)}</p><span class="card-cta">${a.contentType==='workflow'||a.category==='Workflow'?'Otevřít workflow':'Číst článek'} <span aria-hidden="true">→</span></span></div></a></article>`;
};
const inferredContentType = article => article.contentType || (
 ['Novinka','AI ve vzdělávání','Filozofování s AI'].includes(article.category) ? 'magazine' :
 ['Návod'].includes(article.category) ? 'guide' :
 article.category === 'Nástroj krok za krokem' ? 'tool-guide' :
 ['Workflow','AI V PRAXI'].includes(article.category) ? 'workflow' : ''
);
const end = `</main><footer class="site-footer"><div class="footer-inner"><a class="brand" href="index.html"><img class="brand-logo" src="images/ai-assistant-book-logo.png" width="44" height="42" alt=""><span>AI ve Výuce</span></a><p>Praktické a srozumitelné využití AI ve vzdělávání.</p><a href="#obsah">Zpět nahoru ↑</a></div></footer><script src="js/catalog-directory.js?v=20261103-catalog" defer></script><script src="js/site-footer.js?v=20260927-human-loop" defer></script><script src="js/site-navigation-data.js" defer></script><script src="js/site-navigation.js" defer></script></body></html>\n`;
function filters() { return `<section class="catalog-controls" data-js-enhancement hidden aria-label="Vyhledávání a filtrování"><div class="controls-inner"><label class="search-label" for="catalog-search">Hledat články, návody a workflow</label><div class="search-row"><input id="catalog-search" type="search" data-query placeholder="Např. Gemini Notebook nebo bezpečnost" autocomplete="off"><button type="button" class="clear-button" data-clear hidden>Vymazat</button></div><div class="filter-block"><span class="filter-label" id="filter-label">Témata</span><div class="filter-list" role="group" aria-labelledby="filter-label"><button type="button" data-filter="all" aria-pressed="true">Vše</button><button type="button" data-filter="chatgpt" aria-pressed="false">ChatGPT</button><button type="button" data-filter="gemini" aria-pressed="false">Gemini</button><button type="button" data-filter="microsoft" aria-pressed="false">Microsoft</button><button type="button" data-filter="vibe-coding" aria-pressed="false">Vibe Coding</button><button type="button" data-filter="philosophy" aria-pressed="false">Filozofování s AI</button></div></div><p class="result-status" data-status role="status" aria-live="polite"></p><p class="empty-state" data-empty hidden>Nenašli jsme žádné články. Zkuste upravit hledaný výraz nebo filtr.</p></div></section>`; }
const directoryControls = ({label,placeholder,filterLabel,filters}) => `<section class="catalog-controls" data-js-enhancement hidden aria-label="Vyhledávání a filtrování"><div class="controls-inner"><label class="search-label" for="catalog-search">${escape(label)}</label><div class="search-row"><input id="catalog-search" type="search" data-query placeholder="${escape(placeholder)}" autocomplete="off"><button type="button" class="clear-button" data-clear hidden>Vymazat</button></div><div class="filter-block"><span class="filter-label" id="filter-label">${escape(filterLabel)}</span><div class="filter-list" role="group" aria-labelledby="filter-label">${filters.map((filter,index)=>`<button type="button" data-filter="${escape(filter.value)}"${filter.group?` data-filter-directory-group="${escape(filter.group)}"`:''}${filter.contentType?` data-filter-content-type="${escape(filter.contentType)}"`:''} aria-pressed="${index===0?'true':'false'}">${escape(filter.label)}</button>`).join('')}</div></div><p class="result-status" data-status role="status" aria-live="polite"></p><p class="empty-state" data-empty hidden>Nenašli jsme žádné články. Zkuste upravit hledaný výraz nebo filtr.</p></div></section>`;
const mainHtml = () => {
 const groups = mainGroups.map(g=>{const items=articles.filter(g.match); return `<section id="${g.id}" class="catalog-section" data-section><div class="section-heading"><div><p class="eyebrow">${g.id==='novinky'?'Co stojí za pozornost':g.id==='navody'?'Použitelné hned':'Osvědčené postupy'}</p><h2>${g.title}</h2><p>${g.lead}</p></div><span class="section-count">${items.length} položek</span></div><div class="card-grid">${items.map(card).join('')}</div></section>`;}).join('');
 return header('AI pro vzdělávání – rozcestník článků | AI ve Výuce','Přehled článků, praktických návodů a workflow o využití AI ve vzdělávání.')+hero('AI ve vzdělávání: co opravdu stojí za pozornost','Objevujte novinky, praktické návody a ověřené pracovní postupy pro smysluplné využití AI ve škole.')+`<nav class="catalog-jump" aria-label="Tematické sekce">${mainGroups.map(g=>`<a href="#${g.id}">${g.title}</a>`).join('')}</nav>`+filters()+`<div class="catalog-content">${groups}<noscript><p class="noscript-note">Všechny články jsou zobrazené. Vyhledávání a filtrování vyžaduje JavaScript.</p></noscript></div>`+end;
};
const guideHtml = () => {
 const relevant=articles.filter(a=>guideHrefSet.has(a.href)||a.href==='ai-novinka-ai-duvod-premyslet.html');
 return header('Praktické návody a workflow pro učitele | AI ve Výuce','Krokové návody a pracovní postupy pro bezpečné a smysluplné využití AI ve výuce.',true)+hero('Praktické návody pro učitele','Od prvního bezpečného kroku až po hotový výukový workflow. Vyberte si postup podle nástroje nebo cíle.',true)+`<section id="katalog-navodu" class="catalog-content guide-content"><div class="section-heading"><div><p class="eyebrow">Vyberte si postup</p><h2>Návody a workflow</h2><p>Konkrétní postupy, které můžete upravit podle své třídy a předmětu.</p></div><span class="section-count">${relevant.length} položek</span></div>${filters()}<div class="card-grid">${relevant.map(article=>{const cover='images/ai-navody-karty-foto/'+article.href.replace(/\.html$/,'')+'.webp';return card(article,false,fs.existsSync(path.join(root,cover))?cover:null);}).join('')}</div><noscript><p class="noscript-note">Všechny návody jsou zobrazené. Vyhledávání a filtrování vyžaduje JavaScript.</p></noscript><aside class="starter-notes"><h2>Začněte jednoduše</h2><div class="starter-grid"><article id="zacatek-s-ai"><h3>Jak začít s AI ve výuce</h3><p>Začněte malým, konkrétním úkolem: například návrhem pěti otázek k textu nebo dvěma variantami procvičení. Popište předmět, věk žáků, čas a cíl hodiny.</p><p>První výstup berte jako návrh. Projděte ho, opravte a vyzkoušejte v malém. Tím si vytvoříte vlastní ověřený postup, který můžete později opakovat.</p></article><article id="zadani"><h3>Jak psát zadání, která fungují</h3><p>Dobré zadání obsahuje roli, cíl, kontext, omezení a požadovaný formát výstupu. Místo „vytvoř pracovní list“ napište, pro koho je určený, co má procvičit, jak dlouho má trvat a jak má vypadat.</p><p>Pokud výsledek není vhodný, zadání zpřesněte v dalším kroku. Požádejte o jinou obtížnost, kratší text, více příkladů nebo tabulku s řešením.</p></article><article id="kontrola-vystupu"><h3>Jak kontrolovat výstupy AI</h3><p>Nejprve ověřte fakta a výpočty. Potom zkontrolujte, zda odpověď odpovídá věku žáků, používá srozumitelný jazyk a neobsahuje skryté předpoklady nebo nevhodné příklady.</p><p>Nakonec ověřte zdroje a citlivá data. Do finálního materiálu patří jen to, co jste sami zkontrolovali a co odpovídá cíli vaší hodiny.</p></article></div></aside></section>`+end;
};
const thematicHeader = ({title,description,canonical,ogTitle,ogDescription,current,activeArea}) => {
 const page=new URL(canonical).pathname.split('/').filter(Boolean).pop()+'.html';
 const area=activeArea || (current==='news'?'discover':current==='agents'?'create':current==='tools'?'tools':'discover');
 const icons=[[16,'favicon-16x16.png'],[32,'favicon-32x32.png'],[48,'favicon-48x48.png'],[64,'favicon-64x64.png'],[192,'icon-192.png'],[512,'favicon-512.png']].map(([size,src])=>'<link rel="icon" type="image/png" sizes="'+size+'px" href="/'+src+'?v=robot-20261103">').join('\n');
 return '<!DOCTYPE html>\n<html lang="cs"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(description)+'"><link rel="canonical" href="'+canonical+'"><meta property="og:title" content="'+ogTitle+'"><meta property="og:description" content="'+ogDescription+'"><meta property="og:url" content="'+canonical+'">\n'+icons+'\n<link rel="shortcut icon" href="/favicon.ico?v=robot-20261103"><link rel="stylesheet" href="css/catalog-directory.css?v=20261103-catalog"><link rel="stylesheet" href="css/site-navigation.css?v=20261115-catalog-wave19"></head><body class="site-navigation-enabled" data-site-navigation-area="'+area+'">'+siteHeader(page,area)+'<main id="obsah">';
};
const newsImage = article => {
 if (article.image && fs.existsSync(path.join(root,article.image))) return article.image;
 const html=read(article.href);
 const og=html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)?.[1];
 const candidate=og ? og.replace(/^https?:\/\/[^/]+\//,'') : [...html.matchAll(/<img[^>]+src=["']([^"']+)/gi)].map(match=>match[1]).find(src=>!/(logo|favicon|icon)/i.test(src));
 return candidate && fs.existsSync(path.join(root,candidate)) ? candidate : '';
};
const newsCard = a => card({...a,image:newsImage(a)}).replace('<article class="article-card" data-card',`<article class="article-card" data-filter-category="${escape(a.category)}" data-card`);
const newsHtml = () => {
 const news=articles.filter(a=>a.contentType==='magazine'||['AI ve vzdělávání','Novinka','Filozofování s AI'].includes(a.category)).sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'cs'));
 const metadata={title:'AI ve vzdělávání: co opravdu stojí za pozornost | AI ve Výuce',activeArea:'discover',description:'Články o AI ve vzdělávání, které stojí za pozornost učitelů a školní praxi.',ogTitle:'AI ve vzděl&#225;v&#225;n&#237;: co opravdu stoj&#237; za pozornost | AI ve V&#253;uce',ogDescription:'Čl&#225;nky o AI ve vzděl&#225;v&#225;n&#237;, kter&#233; stoj&#237; za pozornost učitelů a školn&#237; praxe.',canonical:'https://ai-ve-vyuce.netlify.app/ai-novinky'};
 const filtersHtml=`<section class="catalog-controls" data-js-enhancement hidden aria-label="Vyhledávání a filtrování"><div class="controls-inner"><label class="search-label" for="catalog-search">Hledat novinky a články</label><div class="search-row"><input id="catalog-search" type="search" data-query placeholder="Např. ChatGPT, Gemini nebo bezpečnost" autocomplete="off"><button type="button" class="clear-button" data-clear hidden>Vymazat</button></div><div class="filter-block"><span class="filter-label" id="filter-label">Rubrika</span><div class="filter-list" role="group" aria-labelledby="filter-label"><button type="button" data-filter="all" aria-pressed="true">Všechny rubriky</button><button type="button" data-filter="AI ve vzdělávání" data-filter-category="AI ve vzdělávání" aria-pressed="false">AI ve vzdělávání</button><button type="button" data-filter="Novinka" data-filter-category="Novinka" aria-pressed="false">Novinky</button><button type="button" data-filter="Filozofování s AI" data-filter-category="Filozofování s AI" aria-pressed="false">Filozofování s AI</button></div></div><p class="result-status" data-status role="status" aria-live="polite"></p><p class="empty-state" data-empty hidden>Nenašli jsme žádné články. Zkuste upravit hledaný výraz nebo filtr.</p></div></section>`;
 const preserved=`<section class="catalog-content news-context"><h2>Další témata, která stojí za pozornost</h2><div class="starter-grid"><article id="nove-funkce"><h3>🚀 Nové funkce AI nástrojů</h3><p>Nové funkce má smysl posuzovat podle konkrétního přínosu pro výuku, ne podle samotného názvu nebo marketingu. Učitele obvykle zajímá, zda nástroj lépe pracuje s dokumenty, obrázky, hlasem, tabulkami nebo dlouhodobým kontextem.</p><p>Při každé aktualizaci si proto položte tři otázky: Jaký problém ve výuce řeší? Jaké podklady do nástroje vkládám? Jak ověřím výsledek před použitím se žáky?</p></article><article id="funkce-pro-skolu"><h3>🎓 AI funkce užitečné ve škole</h3><p>Největší přínos AI ve škole často není v jedné „zázračné“ funkci, ale v rychlejší přípravě variant. Z jedné osnovy lze připravit jednodušší i náročnější zadání, otázky pro diskusi nebo podklady pro procvičení.</p><p>Výsledek vždy upravte podle věku žáků, cíle hodiny a reálného času. AI navrhuje možnosti; učitel rozhoduje, co patří do konkrétní třídy.</p></article><article id="bezpecnost-ai"><h3>🛡️ Bezpečnost a odpovědné AI</h3><p>Do veřejných AI nástrojů nevkládejte osobní údaje žáků, citlivé školní dokumenty ani informace, podle kterých lze konkrétní dítě snadno identifikovat. Pokud je práce s daty nutná, řiďte se pravidly školy a používané služby.</p><p>Výstup AI není automaticky pravdivý ani pedagogicky vhodný. Ověřte fakta, jazyk, věkovou přiměřenost, možné zkreslení a způsob, jakým bude materiál použit ve třídě.</p></article></div></section>`;
 return thematicHeader({...metadata,current:'news'})+`<section class="catalog-hero catalog-hero-compact"><div class="catalog-hero-copy"><p class="eyebrow">AI ve výuce 2.0 · Magazín</p><h1>AI ve vzdělávání: co opravdu stojí za pozornost</h1><p class="hero-lead">Témata, která pomáhají učitelům rozumět tomu, co se v AI mění a co z toho může být užitečné ve škole.</p></div></section>`+filtersHtml+`<section class="catalog-content news-catalog" aria-labelledby="news-heading"><div class="section-heading"><div><p class="eyebrow">Magazínové články</p><h2 id="news-heading">Aktuálně ve vzdělávání</h2><p>Novinky a autorské texty o AI ve vzdělávání, novinkách a filozofování s AI.</p></div><span class="section-count">${news.length} článků</span></div><div class="card-grid">${news.map(newsCard).join('')}</div><noscript><p class="noscript-note">Všechny články jsou zobrazené. Vyhledávání a filtrování vyžaduje JavaScript.</p></noscript></section>${preserved}</main><footer class="site-footer"><div class="footer-inner"><a class="brand" href="index.html"><img class="brand-logo" src="images/ai-assistant-book-logo.png" width="44" height="42" alt=""><span>AI ve Výuce</span></a><p>Praktické a srozumitelné využití AI ve vzdělávání.</p><a href="#obsah">Zpět nahoru ↑</a></div></footer><script src="js/catalog-directory.js?v=20261103-catalog" defer></script><script src="js/site-footer.js?v=20260927-human-loop" defer></script><script src="js/site-navigation-data.js" defer></script><script src="js/site-navigation.js" defer></script></body></html>\n`;
};
const chatgptHtml = () => {
 const start='<!-- CHATGPT-CARDS:START -->';
 const finish='<!-- CHATGPT-CARDS:END -->';
 const template=read('templates/catalog/chatgpt-pro-ucitele.tpl');
 if(template.split(start).length!==2||template.split(finish).length!==2) throw new Error('ChatGPT card markers must each appear exactly once');
 for (const required of ['<header','<main','class="catalog-hero','data-query','data-filter','data-status','<footer']) if(!template.includes(required)) throw new Error('ChatGPT template is missing required content: '+required);
 for (const required of ['<header','<main','class="catalog-hero','data-query','data-filter','data-status','<footer']) if(!template.includes(required)) throw new Error('ChatGPT template is missing required content: '+required);
 const selected=articles.map((article,index)=>({article,index})).filter(item=>item.article.platforms?.includes('chatgpt')).sort((left,right)=>Number(Boolean(right.article.featured))-Number(Boolean(left.article.featured))||(right.article.date||'').localeCompare(left.article.date||'')||left.index-right.index).map(item=>({...item.article,contentType:inferredContentType(item.article)}));
 const generated=selected.map(article=>card(article).replace('<article class="article-card"',`<article class="article-card${article.featured?' is-featured':''}"`)).join('\n');
 let output=template.replace(new RegExp(`${start}[\\s\\S]*?${finish}`),`${start}\n${generated}\n${finish}`);
 output=output.replace(/<body[^>]*>[\s\S]*?<header\b[\s\S]*?<\/header>/, '<body class="workflow-page catalog-product-page site-navigation-enabled" data-site-navigation-area="tools">'+siteHeader('chatgpt-pro-ucitele.html','tools'));
 write('chatgpt-pro-ucitele.html',output);
};
const orderedTopicArticles = topic => articles
 .map((article,index)=>({article,index}))
 .filter(item=>item.article.topics?.includes(topic)&&item.article.href!==`${topic==='ai-agents'?'ai-agenti':'gemini-notebook'}.html`)
 .sort((left,right)=>(left.article.directoryOrder??Number.MAX_SAFE_INTEGER)-(right.article.directoryOrder??Number.MAX_SAFE_INTEGER)||(right.article.date||'').localeCompare(left.article.date||'')||left.index-right.index)
 .map(item=>({...item.article,contentType:inferredContentType(item.article)}));
const aiAgentsHtml = () => {
 const selected=orderedTopicArticles('ai-agents');
 const metadata={title:'AI agenti: studijní průvodce | AI ve Výuce',description:'Tematický průvodce AI agenty: od základů a agentní architektury po využití, návrh a bezpečnost ve škole.',ogTitle:'AI agenti: studijní průvodce | AI ve Výuce',ogDescription:'Články o AI agentech ve výuce, jejich architektuře, možnostech a bezpečném použití.',canonical:'https://ai-ve-vyuce.netlify.app/ai-agenti',activeArea:'create'};
 const groups=['Základy','Architektura','Praxe','Bezpečnost'];
 const controls=directoryControls({label:'Hledat články o AI agentech',placeholder:'Např. paměť, nástroje nebo bezpečnost',filterLabel:'Tematická část',filters:[{value:'all',label:'Všechna témata'},...groups.map(group=>({value:group.toLocaleLowerCase('cs'),label:group,group}))]});
 return thematicHeader(metadata).replace('catalog-directory.css?v=20261103-catalog','catalog-directory.css?v=20261206-ai-agents-hero-plus')+`<section class="catalog-hero catalog-hero-compact ai-agents-hero"><div class="catalog-hero-copy"><p class="eyebrow">AI ve výuce · Studijní průvodce</p><h1>AI agenti</h1><p class="hero-lead">Rozcestník článků o AI agentech: jak fungují, kde mohou pomoci při tvorbě a jak s nimi pracovat bezpečně ve škole.</p><div class="hero-links"><a href="#ai-agenti-katalog">Prohlédnout průvodce <span aria-hidden="true">↓</span></a><a class="subtle-link" href="vibe-coding.html">Související téma: vibe coding</a></div></div><div class="ai-agents-hero-art" aria-hidden="true"><img src="images/ai-ve-vyuce-robot-agenti-transparentni.webp" alt="" width="2172" height="724" fetchpriority="high"></div></section><section id="ai-agenti-katalog" class="catalog-content guide-content"><div class="section-heading"><div><p class="eyebrow">AI agenti podle tématu</p><h2>Vyberte si, kde začít</h2><p>Články postupně doplní základní orientaci, agentní smyčku, práci s nástroji, paměť, RAG, MCP, multi-agentní systémy, coding agenty, školní praxi, návrh prvního agenta, praktické úkoly pro učitele, skills, celkovou agentní architekturu a bezpečné použití.</p></div><span class="section-count">${selected.length} článků</span></div>${controls}<div class="card-grid">${selected.map(article=>card(article,true,'images/ai-agenti-karty-foto/'+article.href.replace(/^ai-agenti-|\.html$/g,'')+'.webp')).join('')}</div><noscript><p class="noscript-note">Všechny články jsou dostupné níže. Vyhledávání a filtrování vyžaduje JavaScript.</p></noscript><aside class="starter-notes"><h2>Jak se v tématu orientovat?</h2><p>Začněte úvodním článkem o základních pojmech. Potom pokračujte přes agentní smyčku, nástroje, paměť, RAG, MCP, multi-agentní systémy, coding agenty, školní praxi, návrh prvního agenta, praktické úkoly pro učitele, skills, celkovou agentní architekturu a bezpečné použití. Rozcestník budeme doplňovat o další praktické příklady.</p><div class="hero-links"><a href="vibe-coding.html">← Zpět na Vibe Coding</a><a class="subtle-link" href="vibe-coding-clanky.html">Články o Vibe Codingu</a></div></aside></section>${end}`;
};
const geminiNotebookHtml = () => {
 const start='<!-- GEMINI-NOTEBOOK-CARDS:START -->';
 const finish='<!-- GEMINI-NOTEBOOK-CARDS:END -->';
 let template=read('templates/catalog/gemini-notebook.tpl');
 if(template.split(start).length!==2||template.split(finish).length!==2) throw new Error('Gemini Notebook card markers must each appear exactly once');
 for (const required of ['<header class="workflow-shell">','<main class="workflow-main">','<article class="workflow-article">','<h1>']) if(!template.includes(required)) throw new Error('Gemini Notebook template is missing required content: '+required);
 const selected=orderedTopicArticles('gemini-notebook');
 selected.unshift({href:'gemini-notebook-vyukove-karticky.html',title:'Výukové kartičky z vlastních podkladů',summary:'Jeden postup a čtyři příklady: angličtina, občanská nauka, elektrotechnika a matematika. Vyzkoušejte kartičku a stáhněte si vzorový podklad nebo prompt.',category:'Praktický návod',contentType:'guide',tags:['Gemini Notebook','Kartičky','Procvičování'],icon:'▤'});
 const geminiCard = article => {
  const cover='images/gemini-notebook-karty-foto/'+article.href.replace(/\.html$/,'')+'.webp';
  return card(article,true,fs.existsSync(path.join(root,cover))?cover:null);
 };
 if(selected.some(article=>article.href==='gemini-notebook.html')) throw new Error('Gemini Notebook directory cannot include itself');
 const controls=directoryControls({label:'Hledat články o Gemini Notebooku',placeholder:'Např. vlastní zdroje, prompty nebo příprava výuky',filterLabel:'Typ obsahu',filters:[{value:'all',label:'Všechny články'},{value:'guides',label:'Návody',contentType:'guide,tool-guide'},{value:'workflow',label:'Workflow',contentType:'workflow'},{value:'news',label:'Novinky',contentType:'magazine'}]});
 const cards=`${controls}<div class="card-grid gemini-articles-grid">${selected.map(geminiCard).join('\n')}</div><noscript><p class="noscript-note">Všech ${selected.length} článků je dostupných níže. Vyhledávání a filtrování vyžaduje JavaScript.</p></noscript>`;
 const chrome=thematicHeader({title:'Gemini Notebook pro učitele – články, návody a workflow | AI ve Výuce',description:'Praktický rozcestník pro Gemini Notebook: vlastní zdroje, příprava výuky, studijní materiály a související články.',ogTitle:'Gemini Notebook pro učitele | AI ve Výuce',ogDescription:'Návody a workflow pro výuku s vlastními zdroji v Gemini Notebooku.',canonical:'https://ai-ve-vyuce.netlify.app/gemini-notebook',activeArea:'tools'});
 const chromeStart=chrome.indexOf('<a class="skip-link"'); const chromeEnd=chrome.indexOf('<main id="obsah">');
 const sharedHeader=chrome.slice(chromeStart,chromeEnd);
 const hero=`<section class="catalog-hero chatgpt-hero gemini-notebook-hero"><div class="catalog-hero-copy"><p class="eyebrow">AI asistent pro práci se zdroji · Gemini Notebook</p><h1>Gemini Notebook</h1><p class="hero-lead">Praktický rozcestník pro práci s vlastními materiály, přípravu výuky a tvorbu interaktivních studijních podkladů.</p><div class="hero-links"><a href="#gemini-articles-heading">Prohlédnout články <span aria-hidden="true">↓</span></a><a class="subtle-link" href="gemini-notebook-prompty.html">Prompty pro Gemini Notebook</a></div></div><aside class="product-callout"><p class="eyebrow">Centrální rozcestník</p><h2>Od zdrojů k výukovým výstupům</h2><p>Na jednom místě najdete články o Gemini Notebooku napříč návody, novinkami, workflow a připravenými prompty.</p><div class="product-callout-meta"><span>Vlastní zdroje</span><span>Studijní materiály</span><span>Výuka</span></div><a class="chatgpt-launch-link" href="https://notebooklm.google.com/" target="_blank" rel="noopener noreferrer">Otevřít skutečný Gemini Notebook →</a></aside></section>`;
 template=template.replace('<link rel="stylesheet" href="css/workflow.css?v=20260827-gemini-notebook-workflow" />','<link rel="stylesheet" href="css/catalog-directory.css?v=20261103-catalog" /><link rel="stylesheet" href="css/site-navigation.css?v=20261115-catalog-wave19" />');
 template=template.replace('<body class="workflow-page">','<body class="workflow-page catalog-product-page site-navigation-enabled" data-site-navigation-area="tools">');
 template=template.replace(/<header class="workflow-shell">[\s\S]*?<\/header>/,sharedHeader+hero);
 template=template.replace('<main class="workflow-main">','<main id="obsah" class="workflow-main">');
 template=template.replace(new RegExp(`${start}[\\s\\S]*?${finish}`),`${start}\n${cards}\n${finish}`);
 template=template.replace(/<\/main>\s*<footer class="workflow-footer">[\s\S]*?<\/footer>\s*<script src="js\/site-footer\.js[^\"]*"><\/script>\s*<\/body>\s*<\/html>\s*$/,end);
 if((template.match(/<\/html>/g)||[]).length!==1||(template.match(/<\/body>/g)||[]).length!==1||(template.match(/<main\b/g)||[]).length!==1) throw new Error('Gemini Notebook output has duplicate or missing document structure');
 write('gemini-notebook.html',template);
};
write('ai.html',mainHtml()); write('ai-navody.html',guideHtml()); write('ai-novinky.html',newsHtml()); chatgptHtml(); write('ai-agenti.html',aiAgentsHtml()); geminiNotebookHtml();

