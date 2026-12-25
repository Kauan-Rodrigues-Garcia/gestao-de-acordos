// @vitest-environment node
/**
 * O servidor do link único faz o que a Vercel fazia: estático, fallback para o
 * index.html, cabeçalhos de segurança e as funções de `api/` com corpo JSON.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { criarServidor, type FuncaoDaApi } from './app';

let dist: string;
let servidor: Server;
let base: string;

const eco: FuncaoDaApi = (req: { method?: string; body?: unknown; headers: Record<string, unknown>; query: Record<string, string> }, res: { status: (c: number) => { json: (d: unknown) => void } }) => {
  res.status(201).json({ metodo: req.method, corpo: req.body, auth: req.headers.authorization ?? null, query: req.query });
};
const comCabecalho: FuncaoDaApi = (_req: unknown, res: { setHeader: (n: string, v: string) => void; status: (c: number) => { json: (d: unknown) => void } }) => {
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.status(200).json({ ok: true });
};
const muda: FuncaoDaApi = () => undefined;
const quebra: FuncaoDaApi = () => { throw new Error('boom'); };

beforeAll(async () => {
  dist = mkdtempSync(path.join(tmpdir(), 'dist-teste-'));
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>app</title>');
  mkdirSync(path.join(dist, 'assets'));
  writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');
  writeFileSync(path.join(dist, 'manifest.webmanifest'), '{}');
  writeFileSync(path.join(dist, 'video.mp4'), Uint8Array.from({ length: 300000 }, (_, i) => i % 256));
  writeFileSync(path.join(path.dirname(dist), 'segredo-fora.txt'), 'não');
  servidor = criarServidor({ dist, rotas: { eco, 'com-cabecalho': comCabecalho, muda, quebra } });
  await new Promise<void>(ok => servidor.listen(0, '127.0.0.1', () => ok()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

afterAll(async () => {
  servidor.closeAllConnections();
  await new Promise<void>(ok => servidor.close(() => ok()));
  rmSync(dist, { recursive: true, force: true });
  rmSync(path.join(path.dirname(dist), 'segredo-fora.txt'), { force: true });
});

describe('estático', () => {
  it('serve o index.html na raiz, sem cache, com os cabeçalhos do vercel.json', async () => {
    const r = await fetch(`${base}/`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(r.headers.get('cache-control')).toBe('no-cache');
    expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(r.headers.get('content-security-policy')).toBe("frame-ancestors 'self'");
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });

  it('rota desconhecida cai no index.html (como o rewrite da Vercel)', async () => {
    const r = await fetch(`${base}/qualquer/coisa`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('<title>app</title>');
  });

  it('URL de 20 KB passa (o .in() com 500 ids do PostgREST dava 431)', async () => {
    const ids = Array.from({ length: 500 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    const query = `id=in.(${ids.join(',')})`;
    expect(query.length).toBeGreaterThan(18_000);
    const r = await fetch(`${base}/qualquer?${query}`);
    expect(r.status).toBe(200);
  });

  it('assets com hash: cache longo; asset que não existe: 404', async () => {
    const r = await fetch(`${base}/assets/app-abc123.js`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/javascript');
    expect(r.headers.get('cache-control')).toContain('immutable');
    const falta = await fetch(`${base}/assets/nao-existe.js`);
    expect(falta.status).toBe(404);
    // Sem isto o Cloudflare põe 12 h e o navegador guarda o 404 (tela preta, 14/12).
    expect(falta.headers.get('cache-control')).toBe('no-store');
  });

  it('arquivo da raiz com o tipo certo', async () => {
    const r = await fetch(`${base}/manifest.webmanifest`);
    expect(r.headers.get('content-type')).toContain('application/manifest+json');
  });

  it('vídeo: Range devolve só o pedaço (206), faixa fora do arquivo dá 416', async () => {
    const r = await fetch(`${base}/video.mp4`, { headers: { Range: 'bytes=10-19' } });
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes 10-19/300000');
    expect(r.headers.get('accept-ranges')).toBe('bytes');
    expect(r.headers.get('content-type')).toBe('video/mp4');
    const b = new Uint8Array(await r.arrayBuffer());
    expect([...b]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    const fimAberto = await fetch(`${base}/video.mp4`, { headers: { Range: 'bytes=299990-' } });
    expect(fimAberto.status).toBe(206);
    expect((await fimAberto.arrayBuffer()).byteLength).toBe(10);
    const ultimos = await fetch(`${base}/video.mp4`, { headers: { Range: 'bytes=-5' } });
    expect(ultimos.headers.get('content-range')).toBe('bytes 299995-299999/300000');
    const fora = await fetch(`${base}/video.mp4`, { headers: { Range: 'bytes=400000-' } });
    expect(fora.status).toBe(416);
    expect(fora.headers.get('content-range')).toBe('bytes */300000');
  });

  it('arquivo grande chega inteiro; com o mesmo ETag, 304 sem corpo', async () => {
    const r = await fetch(`${base}/video.mp4`);
    expect(r.status).toBe(200);
    const b = new Uint8Array(await r.arrayBuffer());
    expect(b.length).toBe(300000);
    expect(b[123456]).toBe(123456 % 256);
    const etag = r.headers.get('etag')!;
    expect(etag).toBeTruthy();
    const de = await fetch(`${base}/video.mp4`, { headers: { 'If-None-Match': etag } });
    expect(de.status).toBe(304);
    expect((await de.arrayBuffer()).byteLength).toBe(0);
  });

  it('não sai da pasta do site', async () => {
    const r = await fetch(`${base}/..%2fsegredo-fora.txt`);
    expect(await r.text()).not.toBe('não');
  });

  it('POST em página não é aceito', async () => {
    expect((await fetch(`${base}/`, { method: 'POST' })).status).toBe(405);
  });
});

describe('api', () => {
  it('corpo JSON chega como objeto, com método, cabeçalho e query', async () => {
    const r = await fetch(`${base}/api/eco?x=1`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer t' },
      body: JSON.stringify({ nome: 'Ana', acento: 'ção' }),
    });
    expect(r.status).toBe(201);
    expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(await r.json()).toEqual({ metodo: 'POST', corpo: { nome: 'Ana', acento: 'ção' }, auth: 'Bearer t', query: { x: '1' } });
  });

  it('sem corpo, body indefinido', async () => {
    const r = await fetch(`${base}/api/eco`);
    expect((await r.json()).corpo).toBeUndefined();
  });

  it('JSON quebrado: 400; corpo acima de 1 MB: 413', async () => {
    const quebrado = await fetch(`${base}/api/eco`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{x' });
    expect(quebrado.status).toBe(400);
    const grande = await fetch(`${base}/api/eco`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 'x'.repeat(1024 * 1024 + 10) }) });
    expect(grande.status).toBe(413);
  });

  it('setHeader da função chega na resposta', async () => {
    const r = await fetch(`${base}/api/com-cabecalho`);
    expect(r.headers.get('cache-control')).toBe('public, max-age=600');
  });

  it('rota que não existe: 404 em JSON (nunca o index.html)', async () => {
    const r = await fetch(`${base}/api/nao-existe`);
    expect(r.status).toBe(404);
    expect(r.headers.get('content-type')).toContain('application/json');
    expect((await fetch(`${base}/api/toString`)).status).toBe(404);
  });

  it('função que não responde ou que quebra: 500', async () => {
    expect((await fetch(`${base}/api/muda`)).status).toBe(500);
    expect((await fetch(`${base}/api/quebra`)).status).toBe(500);
  });
});

/*
 * Supabase pelo mesmo endereço (14/12/2026): as rotas do Supabase vão para
 * dentro com o Host do Traefik; `/pg/` e o resto não passam.
 */
describe('repasse do Supabase', () => {
  let dentro: Server;
  let fora: Server;
  let urlFora: string;
  const abertos = new Set<import('node:stream').Duplex>();
  let chegouLento = false;
  let demorando = false;
  let largado = false;

  beforeAll(async () => {
    const { createServer } = await import('node:http');
    dentro = createServer((req, res) => {
      const partes: Buffer[] = [];
      req.on('data', (b: Buffer) => partes.push(b));
      req.on('end', () => {
        if (req.url?.startsWith('/storage/v1/object/public/perfis/tipo/')) {
          const tipo = decodeURIComponent(req.url.split('/').pop() ?? '');
          res.writeHead(200, { 'content-type': tipo });
          res.end('<x/>');
          return;
        }
        if (req.url?.startsWith('/rest/v1/demora')) {
          demorando = true;
          res.on('close', () => { if (!res.writableFinished) largado = true; });
          return;
        }
        res.writeHead(207, { 'content-type': 'application/json', 'x-de-dentro': 'sim' });
        res.end(JSON.stringify({
          host: req.headers.host, metodo: req.method, url: req.url,
          apikey: req.headers.apikey ?? null, corpo: Buffer.concat(partes).toString('utf8'),
          xff: req.headers['x-forwarded-for'] ?? null,
        }));
      });
    });
    dentro.on('upgrade', (req, socket) => {
      abertos.add(socket);
      socket.on('error', () => socket.destroy());
      if (req.url?.includes('lento')) { chegouLento = true; return; }
      socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nX-Host: ' + String(req.headers.host) + '\r\n\r\n');
      socket.on('data', (b: Buffer) => socket.write(Buffer.concat([Buffer.from('eco:'), b])));
    });
    await new Promise<void>(ok => dentro.listen(0, '127.0.0.1', () => ok()));
    const alvo = `http://127.0.0.1:${(dentro.address() as AddressInfo).port}`;
    fora = criarServidor({ dist, rotas: { eco }, supabase: { alvo, host: 'supabase-acordos.bookplay.local' } });
    await new Promise<void>(ok => fora.listen(0, '127.0.0.1', () => ok()));
    urlFora = `http://127.0.0.1:${(fora.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    for (const s of abertos) s.destroy();
    fora.closeAllConnections();
    dentro.closeAllConnections();
    await new Promise<void>(ok => fora.close(() => ok()));
    await new Promise<void>(ok => dentro.close(() => ok()));
  });

  it('rest/auth/storage vão para dentro com o Host do Traefik, corpo e cabeçalhos', async () => {
    const r = await fetch(`${urlFora}/rest/v1/acordos?select=id&limit=1`, {
      method: 'POST', headers: { apikey: 'chave', 'content-type': 'application/json' }, body: '{"a":"ção"}',
    });
    expect(r.status).toBe(207);
    expect(r.headers.get('x-de-dentro')).toBe('sim');
    const d = await r.json();
    expect(d).toMatchObject({ host: 'supabase-acordos.bookplay.local', metodo: 'POST', url: '/rest/v1/acordos?select=id&limit=1', apikey: 'chave', corpo: '{"a":"ção"}' });
    expect(d.xff).toBeTruthy();
    expect((await (await fetch(`${urlFora}/auth/v1/health`)).json()).url).toBe('/auth/v1/health');
    expect((await (await fetch(`${urlFora}/storage/v1/object/public/perfis/x.png`)).json()).url).toBe('/storage/v1/object/public/perfis/x.png');
  });

  it('/pg/, o Studio e o resto não passam', async () => {
    const pg = await fetch(`${urlFora}/pg/query`, { method: 'POST' });
    expect(pg.headers.get('x-de-dentro')).toBeNull();
    const raiz = await fetch(`${urlFora}/`);
    expect(await raiz.text()).toContain('<title>app</title>');
    expect((await fetch(`${urlFora}/api/eco`)).status).toBe(201);
  });

  it('WebSocket do Realtime atravessa e os bytes vão e voltam', async () => {
    const { connect } = await import('node:net');
    const porta = (fora.address() as AddressInfo).port;
    const recebido = await new Promise<string>((ok, falha) => {
      const s = connect(porta, '127.0.0.1', () => {
        s.write('GET /realtime/v1/websocket?vsn=1.0.0 HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n');
      });
      let txt = '';
      let mandou = false;
      s.on('data', (b: Buffer) => {
        txt += b.toString('utf8');
        if (!mandou && txt.includes('\r\n\r\n')) { mandou = true; s.write('oi'); }
        if (txt.includes('eco:oi')) { s.destroy(); ok(txt); }
      });
      s.on('error', falha);
      setTimeout(() => { s.destroy(); falha(new Error('sem resposta: ' + txt)); }, 3000);
    });
    expect(recebido).toContain('101 Switching Protocols');
    expect(recebido).toContain('X-Host: supabase-acordos.bookplay.local');
    expect(recebido).toContain('eco:oi');
  });

  it('conexão que cai antes de o banco responder não derruba o servidor', async () => {
    const { connect } = await import('node:net');
    const porta = (fora.address() as AddressInfo).port;
    const quedas: unknown[] = [];
    const anotar = (e: unknown) => { quedas.push(e); };
    process.on('uncaughtException', anotar);
    try {
      const s = connect(porta, '127.0.0.1', () => {
        s.write('GET /realtime/v1/lento HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
      });
      s.on('error', () => {});
      await vi.waitFor(() => expect(chegouLento).toBe(true), 3000);
      s.resetAndDestroy();
      // Endereço que `new URL` não entende.
      const torto = connect(porta, '127.0.0.1', () => {
        torto.write('GET // HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
      });
      torto.on('error', () => {});
      await new Promise<void>(ok => torto.on('close', () => ok()));
      await new Promise(ok => setTimeout(ok, 100));
    } finally {
      process.off('uncaughtException', anotar);
    }
    expect(quedas).toEqual([]);
    expect((await fetch(`${urlFora}/api/eco`)).status).toBe(201);
  });

  it('quem desiste de uma leitura cancela o pedido de dentro', async () => {
    const desistir = new AbortController();
    const p = fetch(`${urlFora}/rest/v1/demora`, { signal: desistir.signal }).catch(() => null);
    await vi.waitFor(() => expect(demorando).toBe(true), 3000);
    desistir.abort();
    await p;
    await vi.waitFor(() => expect(largado).toBe(true), 3000);
  });

  it('arquivo que o navegador abriria como página sai sem poder rodar script', async () => {
    const pedir = (tipo: string) => fetch(`${urlFora}/storage/v1/object/public/perfis/tipo/${encodeURIComponent(tipo)}`);
    for (const tipo of ['image/svg+xml', 'text/html; charset=utf-8', 'application/xml']) {
      const r = await pedir(tipo);
      expect(r.headers.get('content-security-policy')).toContain('sandbox');
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    }
    for (const tipo of ['image/png', 'application/pdf']) {
      const r = await pedir(tipo);
      expect(r.headers.get('content-security-policy')).toBeNull();
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    }
    expect((await fetch(`${urlFora}/rest/v1/acordos`)).headers.get('content-security-policy')).toBeNull();
  });

  it('upgrade fora das rotas do Supabase é recusado', async () => {
    const { connect } = await import('node:net');
    const porta = (fora.address() as AddressInfo).port;
    const fechou = await new Promise<boolean>(ok => {
      const s = connect(porta, '127.0.0.1', () => s.write('GET /outra HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'));
      s.on('close', () => ok(true));
      s.on('error', () => ok(true));
      setTimeout(() => { s.destroy(); ok(false); }, 3000);
    });
    expect(fechou).toBe(true);
  });
});
