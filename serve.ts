import { readFileSync, realpathSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.vert': 'text/plain; charset=utf-8',
  '.frag': 'text/plain; charset=utf-8',
  '.glsl': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
};

function parsePort(argv: string[]): number {
  let port = 8080;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    let raw: string | undefined;
    if (arg === '--port') {
      raw = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--port=')) {
      raw = arg.slice('--port='.length);
    } else {
      continue;
    }
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
      throw new Error(`Invalid --port value: ${String(raw)}`);
    }
    port = parsed;
  }
  return port;
}

function isInsideRoot(rootDir: string, candidatePath: string): boolean {
  const rel = relative(rootDir, candidatePath);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function sendText(res: ServerResponse, statusCode: number, body: string): void {
  res.writeHead(statusCode, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

function handleRequest(gameDir: string, realGameDir: string, req: IncomingMessage, res: ServerResponse): void {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    sendText(res, 405, 'Method Not Allowed');
    return;
  }

  let pathname: string;
  try {
    const rawPath = (req.url ?? '/').split(/[?#]/, 1)[0] || '/';
    pathname = decodeURIComponent(rawPath);
  } catch {
    sendText(res, 400, 'Bad Request');
    return;
  }

  if (pathname.includes('\0')) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  const normalizedRel = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const candidate = resolve(gameDir, normalizedRel.replace(/^\/+/, ''));

  if (!isInsideRoot(gameDir, candidate)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  let targetFile = candidate;
  try {
    const stat = statSync(targetFile);
    if (stat.isDirectory()) {
      targetFile = join(targetFile, 'index.html');
    }
  } catch {
    sendText(res, 404, 'Not Found');
    return;
  }

  if (!isInsideRoot(gameDir, targetFile)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  let realTarget: string;
  try {
    realTarget = realpathSync(targetFile);
    if (!statSync(realTarget).isFile()) {
      sendText(res, 404, 'Not Found');
      return;
    }
  } catch {
    sendText(res, 404, 'Not Found');
    return;
  }

  if (!isInsideRoot(realGameDir, realTarget)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  const ext = extname(realTarget).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const payload = readFileSync(realTarget);

  res.writeHead(200, {
    'content-type': contentType,
    'content-length': String(payload.byteLength),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(method === 'HEAD' ? undefined : payload);
}

function main(): void {
  const port = parsePort(process.argv.slice(2));
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const gameDir = resolve(repoDir, 'game');
  let realGameDir = gameDir;
  try {
    realGameDir = realpathSync(gameDir);
  } catch {
    // Allow starting before game/ is created; requests will return 404 until game/ exists.
  }

  const server = createServer((req, res) => {
    let resolvedRealGameDir = realGameDir;
    try {
      resolvedRealGameDir = realpathSync(gameDir);
    } catch {
      resolvedRealGameDir = gameDir;
    }
    handleRequest(gameDir, resolvedRealGameDir, req, res);
  });

  server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`Serving ${gameDir} at http://127.0.0.1:${port}/\n`);
  });
}

main();
