// @vitest-environment node
/**
 * O servidor do link único faz o que a Vercel fazia: estático, fallback para o
 * index.html, cabeçalhos de segurança e as funções de `api/` com corpo JSON.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  writeFileSync(path.join(path.dirname(dist), 'segredo-fora.txt'), 'não');
  servidor = criarServidor({ dist, rotas: { eco, 'com-cabecalho': comCabecalho, muda, quebra } });
  await new Promise<void>(ok => servidor.listen(0, '127.0.0.1', () => ok()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

afterAll(async () => {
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

  it('assets com hash: cache longo; asset que não existe: 404', async () => {
    const r = await fetch(`${base}/assets/app-abc123.js`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/javascript');
    expect(r.headers.get('cache-control')).toContain('immutable');
    expect((await fetch(`${base}/assets/nao-existe.js`)).status).toBe(404);
  });

  it('arquivo da raiz com o tipo certo', async () => {
    const r = await fetch(`${base}/manifest.webmanifest`);
    expect(r.headers.get('content-type')).toContain('application/manifest+json');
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
