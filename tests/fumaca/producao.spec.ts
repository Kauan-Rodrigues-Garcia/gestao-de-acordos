/**
 * Fumaça: o site no ar abre de verdade?
 *
 * Cada teste aqui nasceu de uma queda real de dezembro/2026:
 *
 * - «arquivos»: a tela preta de 14/12 — um arquivo de /assets/ pedido ao
 *   contêiner velho voltou 404 e ficou guardado no navegador. Aqui todo arquivo
 *   que o index.html chama tem de responder 200 com o tipo certo.
 * - «supabase»: o servidor do link único repassa /auth/v1 e /rest/v1 para o
 *   Kong. Sem chave, o Kong recusa com 401 ANTES de chegar ao banco: 401 prova
 *   que o repasse está vivo; 502 é o servidor sem Supabase.
 * - «login»: o JavaScript rodou (a tela não ficou preta) e nenhum erro
 *   escapou para a página.
 *
 * Nada aqui entra com usuário nem lê dado: é o que qualquer visitante faz.
 */
import { test, expect } from '@playwright/test';

const ARQUIVOS_DO_INDEX = /(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g;

test('index.html e todos os arquivos que ele chama respondem', async ({ request }) => {
  const res = await request.get('/', { headers: { 'cache-control': 'no-cache' } });
  expect(res.status()).toBe(200);
  const html = await res.text();
  const arquivos = [...new Set([...html.matchAll(ARQUIVOS_DO_INDEX)].map(m => m[1]))];
  expect(arquivos.length, 'o index.html não chama nenhum arquivo de /assets/').toBeGreaterThan(0);

  for (const arquivo of arquivos) {
    const r = await request.get(arquivo);
    expect(r.status(), arquivo).toBe(200);
    const tipo = r.headers()['content-type'] ?? '';
    expect(tipo, arquivo).toMatch(arquivo.endsWith('.css') ? /text\/css/ : /javascript/);
  }
});

test('version.json responde com a versão do build', async ({ request }) => {
  const res = await request.get(`/version.json?_t=${Date.now()}`);
  expect(res.status()).toBe(200);
  const { v } = await res.json();
  expect(String(v)).toMatch(/^\d+$/);
});

test('Supabase responde pelo mesmo endereço do site', async ({ request }) => {
  for (const rota of ['/auth/v1/health', '/rest/v1/']) {
    const r = await request.get(rota);
    expect(r.status(), `${rota} (502 = servidor sem Supabase)`).toBe(401);
  }
  const storage = await request.get('/storage/v1/status');
  expect(storage.status(), '/storage/v1/status').toBe(200);
});

test('tela de login abre sem erro de JavaScript', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', e => erros.push(`erro na página: ${e.message}`));
  page.on('response', r => {
    if (r.url().includes('/assets/') && r.status() >= 400) erros.push(`${r.status()} ${r.url()}`);
  });

  await page.goto('/#/login');
  await expect(page.getByRole('button', { name: /entrar/i })).toBeVisible({ timeout: 30_000 });
  expect(erros).toEqual([]);
});
