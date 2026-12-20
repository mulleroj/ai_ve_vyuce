'use strict';
// Development-only browser test. Use an existing Playwright installation or PLAYWRIGHT_MODULE.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {root,pages}=require('./build-site-footer');
const out=path.join(root,'artifacts/8q7a');fs.mkdirSync(out,{recursive:true});
const mime={'.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.html':'text/html'};
const baseline=process.env.FOOTER_REFERENCE_ROOT;
const server=http.createServer((req,res)=>{let url=decodeURIComponent(req.url.split('?')[0]),base=root;if(url.startsWith('/reference/')&&baseline){base=baseline;url=url.slice(10);}const file=path.resolve(base,'.'+url);if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const report={checks:[],errors:[],screenshots:[]};
 const widths=[320,390,768,1024,1440,1920];
 const shots=new Set(['index.html','ai.html','ai-workflow.html','ai-workflow-udl-ai.html','ai-agenti-co-je-ai-agent.html','asistenti/math-cermat.html']);
 try{for(const js of [true,false]){
  const context=await browser.newContext({javaScriptEnabled:js});
  // Offline external services cannot affect this layout regression test.
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/footer/i.test(m.text()))errors.push(m.text());});
  for(const file of pages()){
   errors=[];await page.goto(origin+'/'+file,{waitUntil:'load'});
   if(js){const before=await page.locator('footer').evaluate(e=>e.outerHTML);await page.addScriptTag({url:origin+'/js/site-footer.js'});await page.addScriptTag({url:origin+'/js/site-footer.js'});if(before!==await page.locator('footer').evaluate(e=>e.outerHTML))throw Error(file+': repeated initialization changed footer');}
   for(const width of widths){
    await page.setViewportSize({width,height:900});
    const result=await page.evaluate(()=>{const all=[...document.querySelectorAll('footer')],f=all[0],r=f.getBoundingClientRect(),s=getComputedStyle(f),els=[...f.querySelectorAll('*')];return {count:all.length,visible:r.height>0,bg:s.backgroundColor,font:s.fontFamily,signature:[f,...els].map(e=>{const c=getComputedStyle(e);return ['display','flexDirection','justifyContent','alignItems','fontFamily','fontSize','fontWeight','lineHeight','color','textAlign','gap','marginTop','marginBottom','paddingTop','paddingBottom'].map(k=>c[k]).join('|')}).join('\n'),mark:f.querySelectorAll('[data-site-footer-mark]').length,logos:f.querySelectorAll('img').length,loaded:f.querySelector('img').naturalWidth>0,links:[...f.querySelectorAll('a')].map(a=>a.getAttribute('href')),footerOverflow:els.some(e=>{const b=e.getBoundingClientRect();return b.left<r.left-1||b.right>r.right+1;}),pageOverflow:document.documentElement.scrollWidth>innerWidth+1};});
    const ok=result.count===1&&result.visible&&result.bg==='rgb(17, 59, 54)'&&result.mark===1&&result.logos===1&&result.loaded&&result.links.length===7&&result.links.slice(-2).join('|')==='https://www.facebook.com/aivevyuce|https://www.instagram.com/aivevyuce/'&&!result.footerOverflow;
    report.checks.push({file,js,width,ok,...result});if(!ok)report.errors.push({file,js,width,result});
    if(js&&shots.has(file)&&(width===1440||width===390)){await page.locator('footer').scrollIntoViewIfNeeded();const name=file.replaceAll('/','_')+'-'+width+'.png';await page.locator('footer').screenshot({path:path.join(out,name)});report.screenshots.push(name);}
   }
   if(errors.length) report.errors.push({file,js,console:errors});
  }
  await context.close();console.log(`Completed ${js?'JS':'no-JS'}: ${pages().length} pages x 6 widths`);
 }
 if(baseline){const context=await browser.newContext();await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());const p=await context.newPage();await p.goto(origin+'/reference/index.html');for(const width of [1440,390]){await p.setViewportSize({width,height:900});await p.locator('footer').screenshot({path:path.join(out,'reference-index-'+width+'.png')});}await context.close();}
 }finally{fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();server.close();}
 for(const row of report.checks){
   const known=!row.js&&['index.html','filozofovani-s-ai.html'].includes(row.file)&&[320,390].includes(row.width);
   if(row.pageOverflow&&!known)report.errors.push({file:row.file,js:row.js,width:row.width,reason:'unexpected page overflow'});
 }
 const referenceChecks=report.checks.filter(x=>x.file==='index.html');
 for(const row of report.checks){const ref=referenceChecks.find(x=>x.js===row.js&&x.width===row.width);if(row.signature!==ref.signature)report.errors.push({file:row.file,js:row.js,width:row.width,reason:'computed styles differ from index'});}
 fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({checks:report.checks.length,errors:report.errors.length,pageOverflow:report.checks.filter(x=>x.pageOverflow).length}));if(report.errors.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
