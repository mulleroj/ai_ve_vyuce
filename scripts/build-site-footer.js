'use strict';
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const root = path.resolve(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'templates/shared/site-footer.html'), 'utf8').trim();
function pages() {
  return cp.execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.html'], {cwd: root, encoding:'utf8'}).trim().split(/\r?\n/)
    .filter(p => !/^(?:templates|content|docs|artifacts|test-results|tests|node_modules|\.codex[^/]*)\//.test(p) && p !== 'googled4301464bc8f67c5.html');
}
function prefix(file) { return path.posix.relative(path.posix.dirname(file), '.') || '.'; }
function footer(file) {
  const base = prefix(file);
  return template.replace(/(href|src)="(?![a-z]+:|#|\/)([^"]+)"/g, (_,attr,url) => `${attr}="${base === '.' ? '' : base + '/'}${url}"`);
}
function generate(file, html) {
  const eol = (html.match(/\r?\n/) || ['\n'])[0];
  const matches = html.match(/<footer\b[\s\S]*?<\/footer>/gi) || [];
  if (matches.length > 1) throw Error(`${file}: multiple footers; manual review required`);
  let result = matches.length ? html.replace(matches[0], footer(file)) : html.replace(/<script\b[^>]*src="[^"]*js\/site-footer\.js[^>]*>/i, footer(file) + eol + '$&');
  if (!result.includes(footer(file))) throw Error(`${file}: footer insertion failed`);
  const link = '<link rel="stylesheet" href="' + (prefix(file) === '.' ? '' : prefix(file) + '/') + 'css/site-footer.css?v=20261220-social">';
  const oldLink = /<link\b[^>]*href="[^"]*css\/site-footer\.css[^>]*>/gi;
  if (oldLink.test(result)) return result.replace(oldLink, link);
  return result.replace(/<\/head>/i, '  ' + link + eol + '</head>');

}
if (require.main === module) {
  let changed=0;
  for (const file of pages()) {
    const full=path.join(root,file), html=fs.readFileSync(full,'utf8'), next=generate(file,html);
    if (html!==next) { if (!process.argv.includes('--check')) fs.writeFileSync(full,next); changed++; }
  }
  console.log(`${pages().length} pages; ${changed} ${process.argv.includes('--check') ? 'out of date' : 'updated'}`);
  if (process.argv.includes('--check') && changed) process.exitCode=1;
}
module.exports={root,pages,footer,generate};
