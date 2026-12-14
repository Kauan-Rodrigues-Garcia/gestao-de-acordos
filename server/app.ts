/**
 * server/app.ts — o site e as rotas `/api` num servidor Node só (link único, 14/12/2026).
 *
 * Na Vercel, o `dist/` é servido pela CDN e cada arquivo de `api/` vira uma
 * função. No servidor da empresa (Coolify) quem faz os dois papéis é este
 * arquivo, com as MESMAS funções de `api/`: elas recebem `{method, body,
 * headers}` e respondem com `status().json()` e `setHeader` — nada delas
 * depende da Vercel, então não foram tocadas.
 *
 * O que a Vercel fazia e aqui é repetido:
 *   - os cabeçalhos de segurança do `vercel.json`;
 *   - arquivo que existe no `dist/` é servido; o resto vai para o `index.html`
 *     (o app usa HashRouter), menos `/api/…` e `/assets/…`, que dão 404;
 *   - corpo JSON chega como objeto em `req.body` (até 1 MB).
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

export interface ReqDaApi {
  method?: string;
  url?: string;
  body?: unknown;
  headers: IncomingMessage['headers'];
  query: Record<string, string>;
}

export interface ResDaApi {
  status: (code: number) => ResDaApi;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

// As funções de `api/` declaram cada uma a sua versão mínima de req/res; todas
// cabem nestes tipos, mas o TypeScript não enxerga isso pela assinatura delas.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FuncaoDaApi = (req: any, res: any) => unknown;

/** Os cabeçalhos do `vercel.json` (valem para tudo, página e API). */
export const CABECALHOS_SEGURANCA: Readonly<Record<string, string>> = {
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "frame-ancestors 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

const LIMITE_CORPO = 1024 * 1024;

const TIPOS: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
};

class CorpoGrande extends Error {}
class CorpoInvalido extends Error {}

function aplicarSeguranca(res: ServerResponse): void {
  for (const [nome, valor] of Object.entries(CABECALHOS_SEGURANCA)) res.setHeader(nome, valor);
}

function responderJson(res: ServerResponse, codigo: number, dados: unknown): void {
  if (res.headersSent) { res.end(); return; }
  res.statusCode = codigo;
  if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(dados));
}

async function lerCorpo(req: IncomingMessage): Promise<unknown> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    const b = parte as Buffer;
    total += b.length;
    if (total > LIMITE_CORPO) throw new CorpoGrande();
    partes.push(b);
  }
  if (total === 0) return undefined;
  const texto = Buffer.concat(partes).toString('utf8');
  const tipo = String(req.headers['content-type'] ?? '').toLowerCase();
  if (tipo.includes('application/json')) {
    try { return JSON.parse(texto) as unknown; } catch { throw new CorpoInvalido(); }
  }
  if (tipo.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(texto));
  }
  return texto;
}

async function atenderApi(
  req: IncomingMessage,
  res: ServerResponse,
  funcao: FuncaoDaApi,
  url: URL,
): Promise<void> {
  let body: unknown;
  try {
    body = await lerCorpo(req);
  } catch (e) {
    if (e instanceof CorpoGrande) return responderJson(res, 413, { error: 'Corpo da requisição grande demais.' });
    if (e instanceof CorpoInvalido) return responderJson(res, 400, { error: 'JSON inválido.' });
    throw e;
  }

  let codigo = 200;
  const resApi: ResDaApi = {
    status(c: number) { codigo = c; return resApi; },
    json(dados: unknown) { responderJson(res, codigo, dados); },
    setHeader(nome: string, valor: string) { if (!res.headersSent) res.setHeader(nome, valor); },
  };
  const reqApi: ReqDaApi = {
    method: req.method,
    url: req.url,
    body,
    headers: req.headers,
    query: Object.fromEntries(url.searchParams),
  };

  await funcao(reqApi, resApi);
  // Função que terminou sem responder: a Vercel derrubaria por tempo; aqui fecha na hora.
  if (!res.writableEnded) responderJson(res, 500, { error: 'A função não respondeu.' });
}

/** Caminho do arquivo dentro do `dist/`, ou null se a URL tentar sair dele. */
function arquivoNoDist(dist: string, caminhoUrl: string): string | null {
  let decodificado: string;
  try { decodificado = decodeURIComponent(caminhoUrl); } catch { return null; }
  if (decodificado.includes('\0')) return null;
  const alvo = path.resolve(dist, '.' + path.posix.normalize('/' + decodificado));
  if (alvo !== dist && !alvo.startsWith(dist + path.sep)) return null;
  return alvo;
}

async function enviarArquivo(
  req: IncomingMessage,
  res: ServerResponse,
  arquivo: string,
  cache: string,
): Promise<void> {
  const conteudo = await readFile(arquivo);
  res.statusCode = 200;
  res.setHeader('Content-Type', TIPOS[path.extname(arquivo).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Content-Length', String(conteudo.length));
  res.setHeader('Cache-Control', cache);
  res.end(req.method === 'HEAD' ? undefined : conteudo);
}

async function ehArquivo(caminho: string): Promise<boolean> {
  try { return (await stat(caminho)).isFile(); } catch { return false; }
}

async function atenderEstatico(req: IncomingMessage, res: ServerResponse, dist: string, url: URL): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return responderJson(res, 405, { error: 'Método não permitido.' });
  }
  const arquivo = arquivoNoDist(dist, url.pathname);
  if (!arquivo) return responderJson(res, 400, { error: 'Caminho inválido.' });

  if (await ehArquivo(arquivo) && path.basename(arquivo) !== 'index.html') {
    // Os arquivos de `assets/` têm hash no nome: nunca mudam. O resto pode mudar a cada deploy.
    const imutavel = url.pathname.startsWith('/assets/');
    return enviarArquivo(req, res, arquivo, imutavel ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate');
  }
  if (url.pathname.startsWith('/assets/')) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Não encontrado');
    return;
  }
  return enviarArquivo(req, res, path.join(dist, 'index.html'), 'no-cache');
}

export function criarServidor(opcoes: { dist: string; rotas: Readonly<Record<string, FuncaoDaApi>> }): Server {
  const dist = path.resolve(opcoes.dist);
  return createServer((req, res) => {
    void (async () => {
      aplicarSeguranca(res);
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
        const nome = url.pathname.slice('/api/'.length).replace(/\/+$/, '');
        const funcao = Object.prototype.hasOwnProperty.call(opcoes.rotas, nome) ? opcoes.rotas[nome] : undefined;
        if (!funcao) return responderJson(res, 404, { error: 'Rota não encontrada.' });
        return atenderApi(req, res, funcao, url);
      }
      return atenderEstatico(req, res, dist, url);
    })().catch((e: unknown) => {
      console.error('[servidor]', req.method, req.url, e);
      responderJson(res, 500, { error: 'Erro interno.' });
    });
  });
}
