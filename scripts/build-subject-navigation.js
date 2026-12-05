const fs = require('fs');
const path = require('path');
const { generate } = require('./build-site-header');

const ROOT = path.resolve(__dirname, '..');
const SUBJECT_PAGES = ['anglictina', 'matematika', 'cestina', 'prirodoveda', 'dejepis'];

function renderPage(file) {
    const filePath = path.join(ROOT, file);
    const source = fs.readFileSync(filePath, 'utf8');
    const lineEnding = source.includes('\r\n') ? '\r\n' : '\n';
    const html = source.replace(/\r\n?/g, '\n');
    const updated = generate(file, html);
    return { file, filePath, html, updated, lineEnding };
}

function main() {
    const args = process.argv.slice(2);
    if (args.some(arg => arg !== '--check')) throw new Error(`Unknown argument: ${args.find(arg => arg !== '--check')}`);
    const checkOnly = args.includes('--check');
    let driftCount = 0;
    SUBJECT_PAGES.forEach(subjectId => {
        const result = renderPage(`${subjectId}.html`);
        const drift = result.updated !== result.html;
        console.log(`${result.file}: ${drift ? 'DRIFT' : 'OK'}`);
        if (drift && checkOnly) driftCount += 1;
        if (drift && !checkOnly) fs.writeFileSync(result.filePath, result.updated.replace(/\n/g, result.lineEnding), 'utf8');
    });
    if (driftCount) throw new Error(`${driftCount} subject navigation page(s) are out of date`);
}

if (require.main === module) {
    try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { SUBJECT_PAGES, renderPage };
