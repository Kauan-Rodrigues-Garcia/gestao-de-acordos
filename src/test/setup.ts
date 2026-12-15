/**
 * src/test/setup.ts
 * ─────────────────────────────────────────────────────────────────────────
 * Setup global do Vitest: matchers do jest-dom e polyfills mínimos.
 *
 * NÃO fazemos mock global do Supabase aqui. Cada arquivo de teste que
 * precisa de mock deve declará-lo com `vi.mock('@/lib/supabase', ...)`.
 * Isso mantém explícita a intenção de cada teste e evita surpresas.
 */
/// <reference types="vitest/globals" />
/// <reference types="@testing-library/jest-dom" />
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { __resetCacheParaTestes } from '@/lib/cacheInstantaneo';
import { __limparCacheCurtoParaTestes } from '@/lib/cacheCurto';

// ── tesseract.js: stub global ────────────────────────────────────────────────
// Exceção consciente à regra acima. O OCR já é carregado por `import()`
// dinâmico no código de produção, mas o pré-aquecimento (`preaquecerOcr`) roda
// no mount do botão de captura e o worker do tesseract NÃO carrega no ambiente
// de teste: o caminho deste projeto tem acento ("gestão"), o Node recebe a
// versão percent-encoded ("gest%C3%A3o") e a resolução do worker falha com
// MODULE_NOT_FOUND. Isso poluía a saída com 6 erros não tratados e, pior,
// derrubava arquivos inteiros de forma intermitente — foi o que mascarou a
// contagem real de falhas durante a limpeza da suíte.
//
// Não esconde intenção de teste nenhuma: nenhum teste exercita OCR. Se algum dia
// existir, ele deve mockar `@/services/pagueplay/printOcr` no próprio arquivo.
vi.mock('tesseract.js', () => ({
  createWorker: vi.fn(async () => ({
    recognize: vi.fn(async () => ({ data: { text: '' } })),
    setParameters: vi.fn(async () => {}),
    terminate: vi.fn(async () => {}),
  })),
  PSM: { AUTO: '3', SINGLE_BLOCK: '6' },
}));

// ── Web Animations (Element.animate): fora, como no happy-dom 20 ─────────────
// O happy-dom 21 passou a ter `Element.prototype.animate`. Ao achá-lo, o
// framer-motion troca para animação «acelerada» e, ao desmontar, chama
// `Animation.cancel()`, que no happy-dom rejeita a promessa `finished` com
// AbortError sem ninguém ouvindo: 388 «Unhandled Rejection» no CI (todos os
// testes passavam, mas o Vitest reprova a rodada).
//
// Sem `animate`, o framer-motion volta ao caminho de JS que sempre usou nos
// testes: o ambiente fica igual ao do happy-dom 20, com o qual a suíte inteira
// já passava.
// Os testes de banco (PGlite) e do servidor rodam em ambiente `node`, sem DOM.
if (typeof Element !== 'undefined') {
  delete (Element.prototype as { animate?: unknown }).animate;
}

// Limpeza automática do DOM entre testes (evita vazamento de renderizações).
//
// E o mesmo para o CACHE INSTANTÂNEO, pelo mesmo motivo: ele é um `Map` de
// módulo mais o `localStorage`, e nenhum dos dois é tocado por
// `vi.clearAllMocks()` nem pelo `cleanup()` do DOM.
//
// Sem isto ele vaza de um caso para o outro, e o vazamento é silencioso e
// intermitente: hooks como `useAnalytics` leem o instantâneo na montagem,
// preenchem tudo com o valor cacheado e chamam `setLoading(false)` NA HORA.
// Um `waitFor(loading === false)` volta no ato, com o dado do caso anterior, e
// a asserção corre contra a releitura em segundo plano — passa na máquina
// livre, falha quando os 274 arquivos disputam a CPU. Foi assim que
// `valorHOAgendado` mediu 124,8 (o acordo do caso de cima) em vez de 99,84, e
// foi por isso que a falha mudava de linha a cada execução.
//
// Aqui e não em cada arquivo porque a armadilha não é de nenhum teste em
// particular: é de qualquer um que monte um hook que use o cache, e hoje já
// são seis módulos. Os arquivos que semeiam cache de propósito não são
// afetados — todos semeiam DENTRO do caso, depois deste `afterEach`.
afterEach(() => {
  cleanup();
  __resetCacheParaTestes();
  // O cache curto (`cacheCurto.ts`) é um `Map` de módulo pelo mesmo motivo, e
  // guarda leituras por empresa: sem limpar, o caso seguinte recebe a
  // composição de equipes ou as permissões do caso anterior.
  __limparCacheCurtoParaTestes();
});

// Polyfill de window.matchMedia — alguns componentes do Radix/Tailwind consultam
// media-query no mount e happy-dom não implementa por padrão.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}
