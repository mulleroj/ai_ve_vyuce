import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const publicFiles = new Map([
  ['data/activities.json', { bytes: 130349, sha256: 'c1664da71bcaead12a852d5c1022cf8fa70b3e8bfc1e52ac84f60b3d90d74870' }],
  ['data/prompts.json', { bytes: 200585, sha256: 'b435a33f57c7b3e827d5e0b2865dc3fd89f340ed82c7544eb5a937801cbf6cc0' }],
  ['skills/english-teaching-materials/skill.md', { bytes: 5681, sha256: '1f9f9046bb01a1edc13a9ece54226f97a6895784904aca09273eb7e5aa7cb259' }],
]);

function fingerprints(directory, prefix = '') {
  const result = new Map();
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = prefix + entry.name;
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      for (const [file, hash] of fingerprints(fullPath, path + '/')) result.set(file, hash);
    } else {
      assert(entry.isFile(), `Expected a regular file: ${path}`);
      const data = readFileSync(fullPath);
      result.set(path, {
        bytes: data.length,
        sha256: createHash('sha256').update(data).digest('hex'),
      });
    }
  }
  return result;
}

export function verifyPublicFiles(publish) {
  for (const [path, expected] of publicFiles) {
    let directory = publish;
    for (const segment of path.split('/')) {
      assert(readdirSync(directory).includes(segment), `Missing exact public path: /${path}`);
      directory = join(directory, segment);
    }
    const data = readFileSync(directory);
    assert.equal(data.length, expected.bytes, path);
    assert.equal(createHash('sha256').update(data).digest('hex'), expected.sha256, path);
    if (path.endsWith('.json')) JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
  }

  const redirects = readFileSync(join(publish, '_redirects'), 'utf8');
  for (const line of redirects.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [source] = trimmed.split(/\s+/);
    const pattern = source.split('/').map(segment => {
      if (segment === '*') return '.*';
      if (segment.startsWith(':')) return '[^/]+';
      return RegExp.escape(segment);
    }).join('/');
    for (const path of publicFiles.keys()) {
      assert(!new RegExp(`^${pattern}/?$`, 'i').test('/' + path),
        `Redirect or rewrite matches /${path}: ${source}`);
    }
  }
}

// Augment a verified, frozen 8Q/9B baseline without rebuilding its content.
function buildRelease(basePackage, output, sourceCommit) {
  assert(/^[0-9a-f]{40}$/.test(sourceCommit), 'Pass the full RC commit SHA');
  assert(!existsSync(output), 'Output must be a new package directory');
  const parent = realpathSync(dirname(resolve(output)));
  const checkout = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
  const fromCheckout = relative(checkout, parent);
  assert(isAbsolute(fromCheckout) || fromCheckout.split(/[\\/]/)[0] === '..',
    'Place the package outside the checkout');

  const manifest = readFileSync(join(basePackage, 'staging-files-sha256.csv'));
  assert.equal(createHash('sha256').update(manifest).digest('hex'),
    '174cd5d9a001b133b6f4a44e563ab1c45303a4ee2b332e709ae6905fa9ddde55',
    'Expected the approved 8Q/9B baseline manifest');
  const manifestLines = new TextDecoder().decode(manifest).trimEnd().split(/\r?\n/);
  const expected = new Map();
  for (const line of manifestLines.slice(1)) {
    const row = /^"([^"]+)","(\d+)","([a-f0-9]{64})","0a9496af97a24189b77d9578d1977bf086de6efd"$/.exec(line);
    assert(row, 'Invalid baseline manifest row');
    expected.set(row[1], { bytes: Number(row[2]), sha256: row[3] });
  }
  assert.equal(expected.size, 276);
  const baseline = join(basePackage, 'publish');
  assert.deepEqual(fingerprints(baseline), expected, 'Baseline differs from its manifest');
  for (const path of publicFiles.keys()) {
    assert(![...expected.keys()].some(existing => existing.toLowerCase() === path.toLowerCase()),
      `Public path already exists in baseline: ${path}`);
  }

  mkdirSync(output);
  const publish = join(output, 'publish');
  cpSync(baseline, publish, { recursive: true, errorOnExist: true, force: false });
  const overlay = fileURLToPath(new URL('../release-public/', import.meta.url));
  for (const path of publicFiles.keys()) {
    const destination = join(publish, path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(overlay, path), destination);
  }

  verifyPublicFiles(publish);
  const actual = fingerprints(publish);
  assert.deepEqual(actual, new Map([...expected, ...publicFiles]));
  const rows = [...actual.keys()].sort().map(path => {
    const { bytes, sha256 } = actual.get(path);
    return `"${path}","${bytes}","${sha256}","${sourceCommit}"`;
  });
  writeFileSync(join(output, 'staging-files-sha256.csv'),
    ['"path","bytes","sha256","source_commit"', ...rows, ''].join('\n'));
  const comparison = [...actual.keys()].sort().map(path =>
    `"${path}","${expected.has(path) ? 'unchanged' : 'added'}"`);
  writeFileSync(join(output, 'distribution-comparison.csv'),
    ['"path","status"', ...comparison, ''].join('\n'));
  console.log('279 files verified: 276 unchanged, 3 added, 0 modified, 0 removed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [basePackage, output, sourceCommit] = process.argv.slice(2);
  assert(basePackage && output && sourceCommit,
    'Usage: node scripts/build-rc-public-release.mjs <approved-package> <new-package> <rc-sha>');
  buildRelease(basePackage, output, sourceCommit);
}
