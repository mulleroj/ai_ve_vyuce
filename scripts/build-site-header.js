'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root, pages } = require('./build-site-footer');

const template = fs.readFileSync(path.join(root, 'templates/shared/site-header.html'), 'utf8').trim();
const config = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/site-navigation-data.js'), 'utf8'), config);
const areas = config.window.siteNavigationAreas;
const version = '20261207-menu';

const escape = (value) => value.replace(/[&<>"]/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
})[char]);
const prefix = (file) => '../'.repeat(file.split('/').length - 1);

function render(file, areaHint) {
  const current = path.posix.basename(file);
  const linked = areas.find(({ href, links }) => href.split('#')[0] === current || links.some(([, url]) => !url.includes('#') && url === current));
  const inferred = current === 'ai-workflow.html' ? 'prepare'
    : current.startsWith('ai-novinka-') ? 'discover'
    : /^(ai-navod-|ai-workflow-|gemini-notebook-prompty)/.test(current) ? 'prepare'
    : /^(ai-agenti-|vibe-coding-prompty)/.test(current) ? 'create'
    : file.startsWith('asistenti/') ? 'tools' : null;
  const active = linked?.id || areaHint || inferred;
  const menus = areas.map(({ id, label, href, links }) => {
    const selected = active === id ? ' data-active="true"' : '';
    const destinations = links.some(([, url]) => url === href) ? links : [[label, href], ...links];
    const items = destinations.map(([name, url]) => {
      const currentLink = url === current ? ' aria-current="page"' : '';
      return `          <a href="${escape(url)}"${currentLink}>${escape(name)}</a>`;
    });
    return [
      `      <details class="global-area" name="site-navigation-area"${selected}>`,
      `        <summary>${escape(label)}</summary>`,
      '        <div class="global-area-panel">',
      ...items,
      '        </div>',
      '      </details>'
    ].join('\n');
  });
  return template.replace('{{AREAS}}', menus.join('\n'))
    .replace('{{HOME_CURRENT}}', file === 'index.html' ? ' aria-current="page"' : '')
    .replace(/(href|src|action)="([^"]+)"/g, (_, attribute, url) => `${attribute}="${prefix(file)}${url}"`);
}

function generate(file, html) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const area = html.match(/<body\b[^>]*\bdata-site-navigation-area="([^"]+)"/i)?.[1];
  const header = render(file, area).replace(/\r?\n/g, eol);
  const globalHeader = /<header\b[^>]*(?:data-site-header|class="(?:site-header|wave23-existing-header)\b)[^>]*>(?:(?!<\/?(?:header|section|main)\b)[\s\S])*?<\/(?:header|section)>/gi;
  const legacyAssistant = /<nav class="nav" id="nav">[\s\S]*?<\/nav>/gi;
  const target = globalHeader.test(html) ? globalHeader : legacyAssistant;
  const matches = html.match(target) || [];
  if (matches.length !== 1) throw Error(`${file}: expected one global header, got ${matches.length}`);
  let result = html.replace(matches[0], header);

  // Four older articles used a closing section tag for the global header
  // and a closing header tag for the workflow hero. Preserve the hero.
  if (matches[0].endsWith("</section>")) {
    const hero = /(<section class="workflow-shell">(?:(?!<\/?(?:header|section|main)\b)[\s\S])*)<\/header>/i;
    if (!hero.test(result)) throw Error(`${file}: mismatched global header without a matching workflow hero`);
    result = result.replace(hero, "$1</section>");
  }
  if (file === 'vibe-coding-clanky.html') {
    result = result.replace(/^[\t ]*<nav class="nav" id="nav" aria-label="Rychlé odkazy">[\s\S]*?<\/nav>\s*<div class="mobile-menu" id="vibe-clanky-mobile-menu">[\s\S]*?<\/div>\r?\n/m, '');
  }
  if (file.startsWith('asistenti/')) {
    result = result.replace('<div class="container" style="padding-top:120px; padding-bottom:80px;">', '<div class="container assistant-detail-body" style="padding-bottom:80px;">');
  }
  const css = `<link rel="stylesheet" href="${prefix(file)}css/site-navigation.css?v=${version}">`;
  result = result.replace(/(?:^[\t ]*)?<link\b[^>]*href="[^"]*css\/site-navigation\.css(?:\?[^"]*)?"[^>]*>(?:\r?\n)?/gim, '');
  const footerStyle = /(?:^[\t ]*)?<link\b[^>]*href="[^"]*css\/site-footer\.css[^"]*"[^>]*>/im;
  result = result.replace(footerStyle.test(result) ? footerStyle : /<\/head>/i, (tag) => css + eol + tag);
  const script = `<script src="${prefix(file)}js/site-navigation.js?v=${version}" defer></script>`;
  result = result.replace(/(?:^[\t ]*)?<script\b[^>]*src="[^"]*js\/site-navigation(?:-data)?\.js(?:\?[^"]*)?"[^>]*><\/script>(?:\r?\n)?/gim, '');
  return result.replace(/<\/body>/i, script + eol + '</body>');
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const files = pages();
  let changed = 0;
  for (const file of files) {
    const target = path.join(root, file);
    const html = fs.readFileSync(target, 'utf8');
    const next = generate(file, html);
    if (next === html) continue;
    changed++;
    if (!check) fs.writeFileSync(target, next);
  }
  console.log(`${files.length} pages; ${changed} ${check ? 'out of date' : 'updated'}`);
  if (check && changed) process.exitCode = 1;
}

module.exports = { generate, render };
