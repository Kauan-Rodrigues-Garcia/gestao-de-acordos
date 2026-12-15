import { defineConfig, devices } from '@playwright/test';

/**
 * Teste de fumaça do site NO AR (não sobe servidor local).
 *
 * Roda contra produção depois de um deploy: `npm run fumaca`, ou o workflow
 * «Fumaça em produção». Outro endereço: FUMACA_URL=https://... npm run fumaca.
 *
 * Só faz o que um visitante sem login faz: baixa a página, os arquivos dela,
 * a versão, e abre a tela de login. Não entra com usuário nem lê dado nenhum.
 */
export default defineConfig({
  testDir: './tests/fumaca',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // Um deploy recém-trocado pode responder devagar no primeiro pedido.
  retries: 1,
  workers: 1,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.FUMACA_URL ?? 'https://gestaodeacordos.bookplay.com.br',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
