/**
 * A cena «Projeção» (ticket #22, 03/12/2026): o mesmo número do topo do
 * Painel do Líder.
 *
 * O painel monta a leitura com `detalharEquipe` (Desempenho Equipes) e escreve
 * `recebido ÷ esperado` com uma casa. A TV tem de dar o MESMO número com o
 * mesmo pacote — aqui as duas contas rodam lado a lado.
 *
 * A régua de dias do setor é do banco (20261203160000): o último bloco confere
 * que ela está escrita na migration.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { montarVisao, projecaoDaVisao, quartisDoPacote } from './numeros';
import { numerosDemo } from './demo';
import type { NumerosTv } from './tipos';
import { detalharEquipe } from '@/pages/Dashboard/Analitico/desempenhoEquipe';
import { QUARTIS_PADRAO } from '@/lib/diasUteis';
import { formatarPctDaMeta } from '@/lib/projecaoMetas';

const base = (parcial: Partial<NumerosTv> = {}): NumerosTv => ({ ...numerosDemo(), ...parcial });

const CONFIG = [
  { quartil: 1, min_pct: 100 }, { quartil: 2, min_pct: 80 },
  { quartil: 3, min_pct: 50 }, { quartil: 4, min_pct: 0 },
];

describe('projecaoDaVisao — igual ao Painel do Líder', () => {
  const casos = [
    { meta: 260_000, recebido: 31_420.55, uteis: 13, decorridos: 2 },
    { meta: 260_000, recebido: 0, uteis: 13, decorridos: 0 },
    { meta: 500_000, recebido: 612_345.67, uteis: 21, decorridos: 21 },
    { meta: 90_000, recebido: 40_000, uteis: 22, decorridos: 9 },
  ];

  for (const k of casos) {
    it(`meta ${k.meta}, recebido ${k.recebido}, ${k.decorridos} de ${k.uteis}`, () => {
      const v = montarVisao(base({
        regra: 'nosso_produto', meta: k.meta, recebido: k.recebido,
        dias_uteis: k.uteis, dias_decorridos: k.decorridos, quartis: CONFIG,
      }), 'bruto');
      const tv = projecaoDaVisao(v)!;

      const painel = detalharEquipe({
        acumulado: k.recebido, meta: k.meta, totalUteis: k.uteis, decorridos: k.decorridos,
        quartis: CONFIG, operadores: [],
      });
      const esperado = (k.meta / k.uteis) * Math.max(k.decorridos, 1);

      expect(tv.pct).toBe(painel.projecaoPct);
      expect(formatarPctDaMeta(tv.pctExato)).toBe(formatarPctDaMeta((k.recebido / esperado) * 100));
      expect(tv.quartil?.quartil).toBe(painel.faixaAtual?.quartil);
      expect(tv.esperado).toBeCloseTo(esperado, 6);
      expect(v.projecao).toBeCloseTo(painel.projecaoFechamento, 1);
    });
  }

  it('a faixa segue a config da aba Metas, não o padrão', () => {
    // Com 70% para o 2º, 75% do ritmo é 2º quartil — no padrão seria 3º.
    const proprios = [{ quartil: 1, min_pct: 100 }, { quartil: 2, min_pct: 70 }, { quartil: 3, min_pct: 40 }, { quartil: 4, min_pct: 0 }];
    const v = montarVisao(base({ meta: 100_000, recebido: 37_500, dias_uteis: 20, dias_decorridos: 10, quartis: proprios }), 'bruto');
    const p = projecaoDaVisao(v)!;
    expect(p.pct).toBe(75);
    expect(p.quartil?.quartil).toBe(2);
  });

  it('mês sem dia útil restante: fechado', () => {
    const v = montarVisao(base({ meta: 100_000, recebido: 90_000, dias_uteis: 20, dias_decorridos: 20 }), 'bruto');
    expect(projecaoDaVisao(v)!.fechado).toBe(true);
    expect(projecaoDaVisao(v)!.pct).toBe(90);
  });

  it('sem meta: nada (a tela avisa)', () => {
    const v = montarVisao(base({ meta: 0 }), 'bruto');
    expect(projecaoDaVisao(v)).toBeNull();
  });

  it('Cofen em H.O.: meta e recebido em H.O., como o card do painel', () => {
    const v = montarVisao(base({
      regra: 'cofen', meta: 1_000_000, recebido_ho: 22_600, ho_percentual: 0.226,
      dias_uteis: 20, dias_decorridos: 2,
    }), 'ho');
    // Meta H.O. 226.000 → 11.300 por dia → esperado 22.600 → 100%.
    expect(projecaoDaVisao(v)!.pct).toBe(100);
  });
});

describe('quartisDoPacote', () => {
  it('pacote antigo (sem quartis) usa o padrão do sistema', () => {
    expect(quartisDoPacote(undefined)).toEqual(QUARTIS_PADRAO);
    expect(quartisDoPacote(null)).toEqual(QUARTIS_PADRAO);
    expect(quartisDoPacote([])).toEqual(QUARTIS_PADRAO);
    expect(quartisDoPacote('lixo')).toEqual(QUARTIS_PADRAO);
  });

  it('lê os do banco, com número em texto', () => {
    expect(quartisDoPacote([{ quartil: '1', min_pct: '90' }, { quartil: 2, min_pct: 0 }]))
      .toEqual([{ quartil: 1, min_pct: 90 }, { quartil: 2, min_pct: 0 }]);
  });
});

describe('migration 20261203160000 — a régua da TV é a do setor', () => {
  const MIGRATIONS = path.resolve(__dirname, '../../../supabase/migrations');
  const arquivo = fs.readdirSync(MIGRATIONS).find(f => f.startsWith('20261203160000'));
  const sql = fs.readFileSync(path.join(MIGRATIONS, arquivo as string), 'utf8')
    .replace(/--[^\n]*/g, ' ');
  const metricas = sql.slice(sql.indexOf('FUNCTION public.fn_tv_metricas_setor'), sql.indexOf('FUNCTION public.fn_tv_numeros_calcular'));

  it('lê a exceção do setor e ela manda sozinha', () => {
    expect(metricas).toMatch(/FROM public\.metas_config_setor_mes ms\s+WHERE ms\.setor_id = p_setor_id/);
    expect(metricas).toMatch(/CASE WHEN EXISTS \(SELECT 1 FROM do_setor\)\s+THEN \(SELECT feriados FROM do_setor\)/);
  });

  it('não conta o dia de hoje sem config (padrão FALSE, como o front)', () => {
    expect(metricas).not.toMatch(/contar_dia_atual, TRUE/);
    expect(metricas).toMatch(/COALESCE\(mc\.contar_dia_atual, FALSE\)/);
  });

  it('o pacote leva os quartis', () => {
    expect(metricas).toMatch(/'quartis',\s+\(SELECT quartis FROM geral\)/);
    expect(sql).toMatch(/'quartis',\s+v_dias->'quartis'/);
  });

  it('esvazia o cache das TVs', () => {
    expect(sql).toMatch(/DELETE FROM public\.tv_numeros_cache/);
  });
});
