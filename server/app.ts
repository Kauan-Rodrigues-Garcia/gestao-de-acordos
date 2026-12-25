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
 *
 * E uma coisa que a Vercel não fazia: repassar as rotas do Supabase do servidor
 * da empresa, que não tem endereço público (ver `ROTAS_SUPABASE`).
 */
import { createServer, request as httpRequest, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { Duplex } from 'node:stream';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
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

/**
 * Manda o arquivo aos pedaços (stream), nunca inteiro na memória: centenas de
 * PCs baixando o mesmo vídeo de 15 MB juntos (buraco negro, 18/12/2026) seriam
 * centenas de cópias dele na RAM. Aceita `Range` (o `<video>` pula para o meio
 * sem baixar tudo antes) e `If-None-Match` (F5 não baixa de novo: 304).
 */
async function enviarArquivo(
  req: IncomingMessage,
  res: ServerResponse,
  arquivo: string,
  cache: string,
): Promise<void> {
  const info = await stat(arquivo);
  const tamanho = info.size;
  const etag = `W/"${tamanho.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
  res.setHeader('Content-Type', TIPOS[path.extname(arquivo).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Cache-Control', cache);
  res.setHeader('ETag', etag);
  res.setHeader('Accept-Ranges', 'bytes');

  const seTiver = req.headers['if-none-match'];
  if (seTiver && seTiver.split(',').some((t) => t.trim() === etag || t.trim() === '*')) {
    res.statusCode = 304;
    res.end();
    return;
  }

  let inicio = 0;
  let fim = tamanho - 1;
  const faixa = req.headers.range;
  const casou = faixa ? /^bytes=(\d*)-(\d*)$/.exec(faixa.trim()) : null;
  const vale = !req.headers['if-range'] || req.headers['if-range'] === etag;
  if (casou && vale && (casou[1] || casou[2])) {
    if (casou[1]) {
      inicio = Number(casou[1]);
      if (casou[2]) fim = Math.min(Number(casou[2]), tamanho - 1);
    } else {
      inicio = Math.max(0, tamanho - Number(casou[2])); // os últimos N bytes
    }
    if (inicio > fim || inicio >= tamanho) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${tamanho}`);
      res.end();
      return;
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${inicio}-${fim}/${tamanho}`);
  } else {
    res.statusCode = 200;
  }
  res.setHeader('Content-Length', String(fim - inicio + 1));
  if (req.method === 'HEAD' || tamanho === 0) { res.end(); return; }

  await new Promise<void>((resolve) => {
    const leitura = createReadStream(arquivo, { start: inicio, end: fim });
    const terminou = () => resolve();
    leitura.on('error', () => { res.destroy(); resolve(); });
    res.on('close', () => { leitura.destroy(); terminou(); });
    leitura.pipe(res);
  });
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
    // `no-store` é obrigatório: sem cabeçalho, o Cloudflare põe 12 h de cache e
    // o navegador guarda o 404. Num deploy (o Coolify troca o contêiner com os
    // dois no ar por uns segundos) um pedaço novo pode cair no contêiner velho;
    // com o 404 guardado, a pessoa via tela preta até em F5 (14/12/2026).
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('Não encontrado');
    return;
  }
  return enviarArquivo(req, res, path.join(dist, 'index.html'), 'no-cache');
}

/**
 * O Supabase pelo mesmo endereço do site (14/12/2026).
 *
 * O Supabase do servidor da empresa não tem endereço público: está só na rede
 * interna (Kong atrás do Traefik do Coolify). Em vez de esperar um domínio para
 * ele, o link único repassa as rotas do Supabase para dentro — o navegador fala
 * só com `gestaodeacordos.bookplay.com.br`, e o build usa
 * `VITE_SUPABASE_URL` = o próprio link.
 *
 * Só passam as rotas que o app usa. `/pg/` (SQL com a service_role) e o painel
 * do Studio NÃO passam: continuam só na rede interna.
 */
export const ROTAS_SUPABASE: readonly string[] = [
  '/auth/v1/', '/rest/v1/', '/storage/v1/', '/realtime/v1/', '/functions/v1/', '/graphql/v1',
];

export interface OpcoesSupabase {
  /** Para onde repassar, ex.: `http://192.168.4.104` (Traefik) ou `http://supabase-kong:8000`. */
  alvo: string;
  /** Cabeçalho Host que o Traefik espera (ex.: `supabase-acordos.bookplay.local`). Omitido: o host do alvo. */
  host?: string;
}

export function ehRotaSupabase(caminho: string): boolean {
  return ROTAS_SUPABASE.some(r => caminho === r.replace(/\/$/, '') || caminho.startsWith(r));
}

/** Cabeçalhos que não atravessam um proxy (RFC 9110 §7.6.1). */
const SALTO_A_SALTO = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer',
  'transfer-encoding', 'upgrade', 'host',
]);

function cabecalhosParaDentro(req: IncomingMessage, alvo: URL, host: string | undefined, manterUpgrade: boolean): Record<string, string | string[]> {
  const saida: Record<string, string | string[]> = {};
  for (const [nome, valor] of Object.entries(req.headers)) {
    if (valor === undefined) continue;
    if (SALTO_A_SALTO.has(nome) && !(manterUpgrade && (nome === 'upgrade' || nome === 'connection'))) continue;
    saida[nome] = valor;
  }
  saida.host = host || alvo.host;
  const ip = req.socket.remoteAddress ?? '';
  const anterior = req.headers['x-forwarded-for'];
  saida['x-forwarded-for'] = anterior ? `${String(anterior)}, ${ip}` : ip;
  saida['x-forwarded-host'] = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '');
  saida['x-forwarded-proto'] = String(req.headers['x-forwarded-proto'] ?? 'http');
  return saida;
}

/** Arquivo que o navegador abre como PÁGINA, e por isso pode rodar script. */
const TIPO_QUE_VIRA_PAGINA = /^\s*(text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml)\b/i;

/**
 * Arquivo enviado por usuário sai pelo MESMO endereço do site (25/12/2026).
 *
 * Um SVG ou HTML no lugar da foto, aberto pelo link, rodaria script com a
 * sessão de quem clicou. O `sandbox` tira o script e a origem; como imagem
 * dentro da tela (`<img>`) nada muda. O `nosniff` impede o navegador de
 * adivinhar que um arquivo de texto é página.
 */
function protegerArquivoEnviado(caminho: string, cab: Record<string, string | string[]>): void {
  if (!caminho.startsWith('/storage/v1/')) return;
  cab['x-content-type-options'] = 'nosniff';
  if (TIPO_QUE_VIRA_PAGINA.test(String(cab['content-type'] ?? ''))) {
    cab['content-security-policy'] = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:";
  }
}

function repassarHttp(req: IncomingMessage, res: ServerResponse, sb: OpcoesSupabase, caminho: string): void {
  const alvo = new URL(sb.alvo);
  const pedido = (alvo.protocol === 'https:' ? httpsRequest : httpRequest)({
    protocol: alvo.protocol,
    hostname: alvo.hostname,
    port: alvo.port || undefined,
    method: req.method,
    path: req.url,
    headers: cabecalhosParaDentro(req, alvo, sb.host, false),
  }, resposta => {
    const cab: Record<string, string | string[]> = {};
    for (const [nome, valor] of Object.entries(resposta.headers)) {
      if (valor !== undefined && !SALTO_A_SALTO.has(nome)) cab[nome] = valor;
    }
    protegerArquivoEnviado(caminho, cab);
    res.writeHead(resposta.statusCode ?? 502, cab);
    resposta.on('error', () => res.destroy());
    resposta.pipe(res);
  });
  // Quem pediu foi embora: não segura uma consulta que ninguém vai ler. Só em
  // leitura: gravação começada vai até o fim, mesmo com a aba fechada.
  if (req.method === 'GET' || req.method === 'HEAD') {
    res.on('close', () => { if (!res.writableFinished) pedido.destroy(); });
  }
  pedido.on('error', e => {
    if (res.destroyed) return;
    console.error('[servidor] supabase fora do ar:', e.message);
    if (!res.headersSent) responderJson(res, 502, { error: 'Banco indisponível.' });
    else res.destroy();
  });
  req.pipe(pedido);
}

/**
 * WebSocket do Realtime: o pedido de upgrade vai para dentro e os dois sockets ficam ligados.
 *
 * O `error` do socket do navegador é ouvido desde o começo: a rede que cai
 * ANTES de o banco responder emitia `error` sem ouvinte, e isso derruba o
 * processo do Node inteiro, com todo mundo junto (25/12/2026).
 */
function repassarUpgrade(req: IncomingMessage, socket: Duplex, cabeca: Buffer, sb: OpcoesSupabase): void {
  const alvo = new URL(sb.alvo);
  const pedido = (alvo.protocol === 'https:' ? httpsRequest : httpRequest)({
    protocol: alvo.protocol,
    hostname: alvo.hostname,
    port: alvo.port || undefined,
    method: req.method,
    path: req.url,
    headers: cabecalhosParaDentro(req, alvo, sb.host, true),
  });
  socket.on('error', () => socket.destroy());
  socket.on('close', () => pedido.destroy());
  pedido.on('upgrade', (resposta, dentro, cabecaDentro) => {
    const fechar = () => { dentro.destroy(); socket.destroy(); };
    dentro.on('error', fechar);
    dentro.on('close', fechar);
    socket.on('close', fechar);
    if (socket.destroyed) return fechar();
    const linhas = [`HTTP/1.1 ${resposta.statusCode ?? 101} ${resposta.statusMessage ?? 'Switching Protocols'}`];
    for (let i = 0; i < resposta.rawHeaders.length; i += 2) linhas.push(`${resposta.rawHeaders[i]}: ${resposta.rawHeaders[i + 1]}`);
    socket.write(linhas.join('\r\n') + '\r\n\r\n');
    if (cabecaDentro.length) socket.write(cabecaDentro);
    if (cabeca.length) dentro.write(cabeca);
    dentro.pipe(socket);
    socket.pipe(dentro);
  });
  pedido.on('response', resposta => {
    // O alvo recusou o upgrade: devolve a resposta como veio e fecha.
    socket.write(`HTTP/1.1 ${resposta.statusCode ?? 502} ${resposta.statusMessage ?? ''}\r\nConnection: close\r\n\r\n`);
    resposta.resume();
    socket.destroy();
  });
  pedido.on('error', () => socket.destroy());
  pedido.end();
}

/** Teto da linha do pedido + cabeçalhos, em bytes. Ver `criarServidor`. */
export const TAMANHO_MAXIMO_CABECALHOS = 64 * 1024;

export function criarServidor(opcoes: {
  dist: string;
  rotas: Readonly<Record<string, FuncaoDaApi>>;
  supabase?: OpcoesSupabase | null;
}): Server {
  const dist = path.resolve(opcoes.dist);
  const sb = opcoes.supabase ?? null;
  /*
   * Cabeçalhos até 64 KiB (o padrão do Node é 16 KiB, e conta a URL). O app
   * manda `id=in.(…)` com centenas de ids na URL do PostgREST; na nuvem isso
   * passava, aqui dava 431 (14/12/2026). O limite de verdade fica no
   * Cloudflare e no Kong (KONG_NGINX_HTTP_LARGE_CLIENT_HEADER_BUFFERS).
   */
  const servidor = createServer({ maxHeaderSize: TAMANHO_MAXIMO_CABECALHOS }, (req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (sb && ehRotaSupabase(url.pathname)) return repassarHttp(req, res, sb, url.pathname);
      aplicarSeguranca(res);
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
  servidor.on('upgrade', (req: IncomingMessage, socket: Duplex, cabeca: Buffer) => {
    // Fora de qualquer try do Node: um endereço torto aqui também derrubaria o processo.
    try {
      const caminho = new URL(req.url ?? '/', 'http://localhost').pathname;
      if (sb && ehRotaSupabase(caminho)) return repassarUpgrade(req, socket, cabeca, sb);
    } catch (e) {
      console.error('[servidor] upgrade recusado:', e instanceof Error ? e.message : e);
    }
    socket.on('error', () => socket.destroy());
    socket.destroy();
  });
  return servidor;
}
