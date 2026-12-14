/**
 * catracas.test.ts — dívidas que só podem diminuir.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * ## O problema
 *
 * Algumas regras do projeto valem para código novo, mas o código antigo ainda
 * não segue: consertar tudo de uma vez é grande demais, e enquanto isso nada
 * impede que um arquivo novo nasça no padrão velho. A dívida cresce sem
 * ninguém perceber.
 *
 * ## A catraca
 *
 * Cada catraca conta um padrão por arquivo e compara com `catracas.json`, que
 * guarda a contagem de hoje. A contagem é EXATA, no mesmo espírito do
 * `painel-manda.test.ts`:
 *
 *   - arquivo novo com o padrão, ou arquivo listado com número maior → reprova:
 *     o código novo tem de seguir a regra;
 *   - arquivo com número MENOR que o da lista → reprova também, pedindo para
 *     baixar o número: um número desatualizado esconde quanta dívida sobrou
 *     e deixaria a folga ser gasta depois sem ninguém ver.
 *
 * Consertou um caso? Baixe o número no JSON (ou apague a linha, se zerou).
 *
 * ## As catracas
 *
 * `isPaguePlay` — decisão do Cleber de 04/10/2026 (CLAUDE.md): regra de
 * negócio se decide pela regra do setor (`lib/regraDoSetor.ts`), e a marca
 * pela cidade (`lib/marca.ts`). Nunca pela empresa.
 *
 * `bancoDiretoNasPaginas` — `ARQUITETURA.md`: página não conversa com o
 * Supabase quando há regra envolvida; a regra mora em `services/` e o estado em
 * `hooks/`. Conta `supabase.from(` e `supabase.rpc(` dentro de `src/pages/`
 * (arquivos de serviço que moram dentro de `pages/` também contam: o lugar
 * deles é `services/`).
 *
 * Testes (`*.test.*`, `__tests__/`, `test/`) não contam.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import base from './catracas.json';

const SRC = path.resolve(__dirname, '../..');

function listar(dir: string): string[] {
  const saida: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__' || e.name === 'test') continue;
      saida.push(...listar(p));
    } else if (/\.(ts|tsx)$/.test(e.name) && !/\.(test|spec)\.(ts|tsx)$/.test(e.name)) {
      saida.push(p);
    }
  }
  return saida;
}

/** Contagem por arquivo, com caminho relativo a `src/` e barras normais. */
function contar(pasta: string, padrao: RegExp): Record<string, number> {
  const r: Record<string, number> = {};
  for (const arquivo of listar(path.join(SRC, pasta))) {
    const n = (fs.readFileSync(arquivo, 'utf8').match(padrao) ?? []).length;
    if (n) r[path.relative(SRC, arquivo).split(path.sep).join('/')] = n;
  }
  return r;
}

/** As diferenças entre a contagem real e a lista, já em frase. */
function diferencas(real: Record<string, number>, lista: Record<string, number>): string[] {
  const erros: string[] = [];
  for (const [arquivo, n] of Object.entries(real)) {
    const permitido = lista[arquivo] ?? 0;
    if (n > permitido) {
      erros.push(`${arquivo}: ${n} (a lista permite ${permitido}) — código novo tem de seguir a regra`);
    } else if (n < permitido) {
      erros.push(`${arquivo}: ${n} (a lista diz ${permitido}) — baixe o número em catracas.json`);
    }
  }
  for (const arquivo of Object.keys(lista)) {
    if (!(arquivo in real)) erros.push(`${arquivo}: zerou ou saiu — apague a linha em catracas.json`);
  }
  return erros;
}

describe('catracas: dívidas que só diminuem', () => {
  it('isPaguePlay: regra pelo setor, marca pela cidade — nunca pela empresa', () => {
    const real = contar('.', /\bisPaguePlay\b/g);
    expect(diferencas(real, base.isPaguePlay)).toEqual([]);
  });

  it('bancoDiretoNasPaginas: página não chama supabase.from/rpc — isso mora em services/', () => {
    const real = contar('pages', /\bsupabase\s*\.\s*(?:from|rpc)\s*\(/g);
    expect(diferencas(real, base.bancoDiretoNasPaginas)).toEqual([]);
  });
});
