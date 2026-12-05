'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const validator = path.join(__dirname, 'validate-content.js');

function fixture(t, { sourceTree = false } = {}) {
  const temp = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(temp, 'ai-ve-vyuce-links-'));
  t.after(() => {
    const target = fs.realpathSync(root);
    assert.equal(path.dirname(target), temp);
    fs.rmSync(target, { recursive: true });
  });

  function write(relative, content) {
    const filename = path.join(root, relative);
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(filename, content);
  }

  write('js/site-articles.js', 'window.siteArticles = [];');
  if (sourceTree) write('scripts/publishing/public-files.json', '{}');

  return {
    write,
    validate() {
      const result = spawnSync(process.execPath, [validator, '--root', root], { encoding: 'utf8' });
      if (result.error) throw result.error;
      return result;
    }
  };
}

test('zdrojová kontrola rozlišuje šablonu a vygenerovanou stránku', (t) => {
  const site = fixture(t, { sourceTree: true });
  const sharedLink = '<a href="info.html#kontakt">Kontakt</a>';
  site.write('templates/shared/site-footer.html', sharedLink);
  site.write('content/example/body.inc', '<div>Obsahový fragment</div>');
  site.write('info.html', '<!doctype html><title>Kontakt</title><p id="kontakt">Kontakt</p>');
  site.write('index.html', '<!doctype html><title>Domů</title>' + sharedLink);

  const result = site.validate();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Errors: 0/);
  assert.match(result.stdout, /Warnings: 0/);
});

test('zdrojová kontrola zachytí vadné odkazy v generovaném i ručním HTML', (t) => {
  const site = fixture(t, { sourceTree: true });
  site.write('templates/shared/site-footer.html', '<a href="puvodni.html">Odkaz</a>');
  site.write('index.html', '<!doctype html><title>Generovaná stránka</title><a href="chybi.html">Odkaz</a>');
  site.write('sekce/info.html', '<!doctype html><title>Ruční stránka</title><a href="chybi-take.html">Odkaz</a>');

  const result = site.validate();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Broken local link: index\.html -> chybi\.html/);
  assert.match(result.stderr, /Broken local link: sekce\/info\.html -> chybi-take\.html/);
  assert.doesNotMatch(result.stderr, /templates\/shared/);
});

test('kontrola distribuce projde funkční odkaz a následně zachytí jeho rozbití', (t) => {
  const site = fixture(t);
  site.write('info.html', '<!doctype html><title>Kontakt</title><p id="kontakt">Kontakt</p>');
  site.write('index.html', '<!doctype html><title>Domů</title><a href="info.html#kontakt">Kontakt</a>');
  const valid = site.validate();
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /Warnings: 0/);

  site.write('index.html', '<!doctype html><title>Domů</title><a href="chybi.html">Kontakt</a>');
  const invalid = site.validate();
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Broken local link: index\.html -> chybi\.html/);
});
