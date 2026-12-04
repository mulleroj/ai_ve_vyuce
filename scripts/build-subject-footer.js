'use strict';
const fs=require('node:fs');
const {root,generate}=require('./build-site-footer');
const path=require('node:path');
const PAGES=['anglictina.html','matematika.html','cestina.html','prirodoveda.html','dejepis.html'];
function renderPage(file){const filename=path.join(root,file),html=fs.readFileSync(filename,'utf8');return {filename,html,updated:generate(file,html)};}
if(require.main===module){let drift=0;for(const file of PAGES){const r=renderPage(file);if(r.html!==r.updated){drift++;if(!process.argv.includes('--check'))fs.writeFileSync(r.filename,r.updated);}}console.log(drift+' subject footer(s) out of date');if(drift&&process.argv.includes('--check'))process.exitCode=1;}
module.exports={PAGES,renderPage};
