/// <reference types="vitest" />
// ──────────────────────────────────────────────────────────────────────────────
// Vitest config (separada do vite.config.ts para isolar o ambiente de testes)
//
// Por que separada?
//   • vite.config.ts tem um proxy custom de `react-router-dom` que interfere
//     em testes de componente que renderizam rotas.
//   • vite.config.ts inclui plugins (cdn-prefix-images,
//     tailwindcss) desnecessários e possivelmente pesados para testes.
//   • Configuração dedicada facilita CI futura.
//
// Ambiente: happy-dom (mais leve que jsdom, suficiente para Testing Library).
// ──────────────────────────────────────────────────────────────────────────────
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

// No CI a suíte roda em pedaços (`--shard=1/4`), cada um numa máquina. Um pedaço
// sozinho nunca chega à cobertura mínima: quem confere é a junção (ci.yml, trabalho
// «cobertura»), que lê o resultado de todos.
const PEDACO = process.argv.some(a => a.startsWith('--shard'));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Constantes que o `vite.config.ts` injeta no build. Sem elas aqui, qualquer
  // módulo que as leia no topo do arquivo estoura com "is not defined" no teste.
  // Constantes que o `vite.config.ts` injeta no build. Sem elas aqui, qualquer
  // módulo que as leia no topo do arquivo estoura com "is not defined".
  define: {
    __APP_RELEASE__: JSON.stringify('teste'),
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // 5s (o padrão) é curto demais para os testes de MONTAGEM de tela.
    //
    // `AnaliticoOperador.montagem` passava sozinho e estourava na suíte
    // cheia — 326 arquivos disputando CPU, e um render de tabela real leva
    // mais que 5s sob essa carga. O vermelho não dizia nada sobre o código:
    // dizia que a máquina estava ocupada. Um teste que falha por carga treina
    // todo mundo a ignorar a suíte.
    testTimeout: 20_000,
    // Credenciais de fachada para o teste.
    //
    // `src/lib/supabase.ts` chama `createClient` no topo do módulo, e o
    // supabase-js valida a URL na hora. Sem estas duas, QUALQUER arquivo cuja
    // árvore de imports encoste em `@/lib/supabase` morria na coleta com
    // "supabaseUrl is required" — mesmo testando função pura, mesmo com o
    // supabase mockado, porque o erro acontece antes do mock entrar.
    //
    // Eram 6 suítes inteiras sem rodar por isso. Os valores não conectam em
    // lugar nenhum: só precisam ter forma de URL e de chave.
    env: {
      VITE_SUPABASE_URL:      'http://localhost:54321',
      VITE_SUPABASE_ANON_KEY: 'chave-de-teste-sem-uso-real',
    },
    // Por padrão ignora node_modules, dist etc. — mantemos o padrão.
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'server/**/*.test.ts', 'scripts/suporte-mcp/**/*.test.mjs'],
    // Excluímos arquivos de tipo e mocks compartilhados.
    exclude: ['**/node_modules/**', '**/dist/**', 'src/test/__mocks__/**'],
    coverage: {
      provider: 'v8',
      reporter: PEDACO ? [] : ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/test/**',
        'src/**/*.d.ts',
        'src/main.tsx',
        'src/vite-env.d.ts',
        // Cola de build, não código de produto: só existe quando o alias de
        // `vite.config.ts` está ativo, e o alias não existe aqui. Sem ele o
        // import de 'react-router-dom-original' não resolve, a transformação
        // falha, e o v8 acaba tentando ler o TSX cru como JavaScript:
        // "RolldownError: Parse failed". O arquivo já ficava fora da conta —
        // isto só troca o erro por uma exclusão declarada.
        'src/lib/react-router-dom-proxy.tsx',
      ],
      thresholds: PEDACO ? undefined : {
        // Catraca: cada valor fica logo abaixo do que a suíte entrega hoje
        // (37,52 / 31,39 / 29,99 / 35,81 em 2026-09-07, depois da faxina dos
        // 26 arquivos órfãos). Boa parte desta subida NÃO é teste novo: é
        // denominador menor — saiu código morto que ninguém cobria. A folga é
        // pequena de propósito — o portão só serve enquanto doer descer. Ao
        // subir a cobertura, suba estes números junto, no mesmo commit.
        //
        // Histórico: 36,89 / 30,86 / 29,65 / 35,30 em 2026-09-07 (dreno do
        //            expurgo e guardas de SQL dos backups);
        //            35,09 / 30,07 / 28,80 / 33,76 em 2026-08-23 (`fila.ts`, o
        //            cartão de ticket e os três módulos de carregamento);
        //            32,5 / 27 / 26 / 31 em 2026-08-12 (Logs 2.0);
        //            27,5 / 22,5 / 21 / 26,5 em 2026-08-03.
        lines: 36.9,
        functions: 30.8,
        branches: 29.4,
        statements: 35.2,
      },
    },
  },
});
