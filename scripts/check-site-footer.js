'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, footer, generate } = require('./build-site-footer');
const { files, source } = require('./publishing/public-files.json');

const publicFiles = new Set(files);
const verificationFile = 'googled4301464bc8f67c5.html';
// This page ships a generated footer and stylesheet with no legacy JS fallback.
const staticOnlyPage = 'gemini-notebook-generator-promptu.html';
const pages = files.filter((file) => file.endsWith('.html') && file !== verificationFile);

assert.ok(pages.length > 0, 'No public pages in the publishing inventory');
assert.equal(new Set(pages.map((file) => file.toLowerCase())).size, pages.length,
    'Duplicate HTML paths in the publishing inventory');
assert.ok(publicFiles.has(verificationFile), 'Google verification file missing from the publishing inventory');

const readPage = (file) => fs.readFileSync(path.join(root, source[file] ?? file), 'utf8');
const readAttribute = (tag, name) => tag.match(new RegExp('\\s' + name + '\\s*=\\s*(["\'])(.*?)\\1', 'i'))?.[2];
const socialLinks = ['https://www.facebook.com/aivevyuce', 'https://www.instagram.com/aivevyuce/'];
const URLPath = (url) => url.split(/[?#]/, 1)[0];

for (const asset of ['css/site-footer.css', 'js/site-footer.js']) {
    assert.ok(publicFiles.has(asset) && fs.statSync(path.join(root, source[asset] ?? asset)).isFile(),
        'Missing shared footer asset: ' + asset);
}

for (const file of pages) {
    const html = readPage(file);
    const markup = html
        .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
        .replace(/<(script|style|template|textarea|title|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
            (element, tag) => tag.toLowerCase() === 'script' ? element.slice(0, element.indexOf('>') + 1) : '');
    const activeFooter = markup.match(/<body\b[^>]*>[\s\S]*?(<footer(?=[\s>])[\s\S]*?<\/footer\s*>)[\s\S]*?<\/body\s*>/i)?.[1];

    assert.equal((markup.match(/<footer(?=[\s>])/gi) ?? []).length, 1, file + ': expected exactly one footer');
    assert.equal(activeFooter, footer(file), file + ': active footer differs from the shared template');
    assert.equal((activeFooter.match(/HUMAN IN THE LOOP/g) ?? []).length, 1,
        file + ': expected exactly one HUMAN IN THE LOOP label');
    assert.equal(generate(file, html), html, file + ': footer generator drift');

    const directory = path.posix.dirname(file);
    const footerCss = path.posix.relative(directory, 'css/site-footer.css');
    const footerScript = path.posix.relative(directory, 'js/site-footer.js');
    const stylesheets = [...markup.matchAll(/<link\b[^>]*>/gi)]
        .filter(([tag]) => readAttribute(tag, 'rel')?.toLowerCase() === 'stylesheet')
        .map(([tag]) => readAttribute(tag, 'href'))
        .filter(Boolean)
        .map(URLPath);
    assert.deepEqual(stylesheets.filter((url) => /(?:^|\/)site-footer\.css$/.test(url)), [footerCss],
        file + ': expected one shared footer stylesheet');
    assert.equal(stylesheets.at(-1), footerCss, file + ': footer stylesheet must be last');

    const scripts = [...markup.matchAll(/<script\b[^>]*>/gi)]
        .map(([tag]) => readAttribute(tag, 'src'))
        .filter(Boolean)
        .map(URLPath)
        .filter((url) => /(?:^|\/)site-footer\.js$/.test(url));
    if (file !== staticOnlyPage || scripts.length > 0) {
        assert.deepEqual(scripts, [footerScript], file + ': expected one shared footer script');
    }

    const externalLinks = [...activeFooter.matchAll(/\shref="(https:[^"]+)"/g)].map(([, url]) => url);
    assert.deepEqual(externalLinks, socialLinks, file + ': expected exactly the two direct social links');
    for (const [, url] of activeFooter.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
        if (socialLinks.includes(url)) continue;
        const target = path.posix.normalize(path.posix.join(directory, URLPath(url)));
        assert.ok(publicFiles.has(target) && fs.statSync(path.join(root, source[target] ?? target)).isFile(),
            file + ': missing public footer target ' + target);
    }

    if (file === 'ai-workflow.html') {
        const body = markup.match(/<body\b[^>]*>/i)[0];
        assert.equal(readAttribute(body, 'data-site-navigation-area'), 'prepare', file + ': workflow navigation area');
        assert.ok(readAttribute(body, 'class')?.split(/\s+/).includes('light-background-pilot')
            && stylesheets.includes('css/ai-agent-light-page.css'), file + ': approved light workflow layout');
    }
}

assert.equal(readPage(verificationFile).trim(), 'google-site-verification: ' + verificationFile,
    'Invalid Google site verification file');
console.log('PASS: ' + pages.length + ' public pages, shared footer, stylesheet, script references and local links.');
