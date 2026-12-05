import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.zip': 'application/zip', '.pdf': 'application/pdf',
};

export const routeFor = (file) => file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, '');

export async function startPreview({ root, port = 0 }) {
  const folder = path.resolve(root);
  const routing = (await readFile(path.join(root, '_redirects'), 'utf8')).split(/\r?\n/).flatMap(line => {
    const [from, to, status] = line.trim().split(/\s+/);
    return from?.startsWith('/') && to?.startsWith('/') && /^\d/.test(status || '') ?
      [[from, { to, status: +status.replace('!', '') }]] : [];
  });
  const redirects = new Map(routing.reverse());
  const server = createServer(async (req, res) => {
    try {
      const request = new URL(req.url, 'http://localhost');
      const address = decodeURIComponent(request.pathname);
      if (address.split('/').some(part => part.startsWith('.')) || address.includes('\\')) {
        res.writeHead(404).end();
        return;
      }
      const redirect = redirects.get(address);
      if (redirect) {
        res.writeHead(redirect.status, { Location: redirect.to + request.search }).end();
        return;
      }
      const file = address === '/' ? 'index.html' :
        address.slice(1).replace(/\/$/, '') + (path.extname(address) ? '' : '.html');
      const target = path.resolve(folder, file);
      if (target.startsWith(folder + path.sep)) {
        try {
          const bytes = await readFile(target);
          res.writeHead(200, {
            'Content-Type': TYPES[path.extname(target)] || 'application/octet-stream',
            'Cache-Control': 'no-store',
          }).end(req.method === 'HEAD' ? undefined : bytes);
          return;
        } catch (error) {
          if (!['ENOENT', 'EISDIR'].includes(error.code)) throw error;
        }
      }
      res.writeHead(404).end('Nenalezeno');
    } catch (error) {
      res.writeHead(500).end('Chyba lokálního náhledu');
      console.error(error);
    }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
  return { origin: 'http://127.0.0.1:' + server.address().port, close: () => server.close() };
}
