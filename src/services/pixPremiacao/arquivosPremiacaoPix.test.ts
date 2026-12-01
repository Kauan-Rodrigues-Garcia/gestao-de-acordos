/**
 * arquivosPremiacaoPix.test.ts — o Excel e a página da Premiação dobrada.
 *
 * O que importa: os números do arquivo são os da tela, e a coluna «Confere»
 * do Excel aponta para as linhas certas da aba Acordos.
 */
import { describe, it, expect } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import type { PixAutoAcordo } from '@/services/pix_automatico.service';
import { painelPremiacoes, pertoDeDobrar } from '@/pages/Acordos/pixPremiacao';
import { montarDadosPremiacaoPix, nomeArquivoPremiacaoPix } from './dadosPremiacaoPix';
import { montarPlanilhaPremiacaoPix } from './planilhaPremiacaoPix';
import { montarHtmlPremiacaoPix } from './htmlPremiacaoPix';

const MES = '2026-11';
const PCT = { 'setor-1': 1 };
const META = { metaValor: 1000, recebidoMes: 1500 };

function acordo(p: Partial<PixAutoAcordo> & { id: string }): PixAutoAcordo {
  return {
    empresa_id: 'emp', operador_id: 'ana', operador_nome: 'Ana', setor_id: 'setor-1',
    nr_cliente: `NR-${p.id}`, valor: 5000, status: 'aprovado', pct_comissao: 1,
    avaliado_por: null, avaliado_por_nome: null, avaliado_em: null,
    pago: false, pago_em: null, pago_por: null, pago_por_nome: null,
    ajuste_valor: null, ajuste_motivo: null, ajuste_em: null, ajuste_por: null, ajuste_por_nome: null,
    extra: false, criado_em: `${MES}-05T13:00:00Z`, atualizado_em: `${MES}-05T13:00:00Z`,
    ...p,
  } as PixAutoAcordo;
}

const itens = [
  ...Array.from({ length: 20 }, (_, i) => acordo({
    id: `a${i}`, pago: i < 5, pago_em: i < 5 ? `${MES}-10T15:00:00Z` : null, pago_por_nome: i < 5 ? 'Gi' : null,
  })),
  // Nome com caractere de HTML: o arquivo precisa escapar.
  ...Array.from({ length: 20 }, (_, i) => acordo({
    id: `b${i}`, operador_id: 'bia', operador_nome: 'Bia <Souza> & Cia', valor: 2000,
  })),
  ...Array.from({ length: 18 }, (_, i) => acordo({ id: `c${i}`, operador_id: 'caio', operador_nome: 'Caio' })),
];
const metaPorOperador = { ana: META, bia: META, caio: { metaValor: 1000, recebidoMes: 500 } };

function dados() {
  const linhas = painelPremiacoes({
    itens, pctPorSetor: PCT, mes: MES, metaPorOperador,
    pagamentoPorOperador: { bia: { pago: true, valorPago: 200 } },
  });
  const quase = pertoDeDobrar({ itens, pctPorSetor: PCT, mes: MES, metaPorOperador });
  return montarDadosPremiacaoPix({
    empresaNome: 'BookPlay', recorteNome: 'Play 3', mes: MES, parcial: true,
    geradoEm: new Date('2026-11-30T15:00:00Z'), linhas, quase, itens, pctPorSetor: PCT,
    pagamentos: [{
      operador_id: 'bia', pago: true, valor_pago: 200, pago_por_nome: 'Gerente', pago_em: `${MES}-28T15:00:00Z`,
    } as never],
    setorNomePorOperador: { ana: 'Play 3', bia: 'Play 3' },
  });
}

describe('dados dos arquivos', () => {
  it('leva as linhas da tela, com extrato e conferência', () => {
    const d = dados();
    expect(d.pessoas.map(p => p.nome)).toEqual(['Ana', 'Bia <Souza> & Cia']);
    const ana = d.pessoas[0];
    expect(ana.premiacao).toBe(2000);
    expect(ana.pagoNasLinhas).toBe(250);
    expect(ana.extrato).toHaveLength(20);
    expect(ana.confere).toBe(true);
    const bia = d.pessoas[1];
    expect(bia.premiacao).toBe(800);
    expect(bia.situacao).toBe('diferenca');
    expect(bia.pagoPorNome).toBe('Gerente');
    expect(bia.pagoEm).toBe(`${MES}-28`);
    expect(d.quase.map(q => q.nome)).toEqual(['Caio']);
  });

  it('nome do arquivo sem acento nem espaço', () => {
    expect(nomeArquivoPremiacaoPix({ mes: MES, recorteNome: 'Play 3 · Equipe Ânia' }, 'xlsx'))
      .toBe('premiacao-dobrada-pix-2026-11-play-3-equipe-ania.xlsx');
  });
});

describe('Excel para conferir', () => {
  const partes = unzipSync(montarPlanilhaPremiacaoPix(dados()));
  const livro = strFromU8(partes['xl/workbook.xml']);
  const resumo = strFromU8(partes['xl/worksheets/sheet1.xml']);
  const acordos = strFromU8(partes['xl/worksheets/sheet2.xml']);
  const quase = strFromU8(partes['xl/worksheets/sheet3.xml']);

  it('tem as três abas', () => {
    expect(livro).toContain('name="Premiação dobrada"');
    expect(livro).toContain('name="Acordos"');
    expect(livro).toContain('name="Perto de dobrar"');
  });

  it('premiação, já pago e falta são fórmulas, com o valor pronto', () => {
    // Primeira pessoa: linha logo abaixo do cabeçalho.
    const linhaAna = resumo.match(/<row r="(\d+)"[^>]*>(?:(?!<\/row>).)*Ana<\/t>/)?.[1];
    expect(linhaAna).toBeDefined();
    const r = linhaAna!;
    expect(resumo).toContain(`<c r="H${r}" s="`);
    expect(resumo).toMatch(new RegExp(`<c r="H${r}"[^>]*><f>G${r}\\*2</f><v>2000</v>`));
    expect(resumo).toMatch(new RegExp(`<c r="K${r}"[^>]*><f>I${r}\\+J${r}</f><v>250</v>`));
    expect(resumo).toMatch(new RegExp(`<c r="L${r}"[^>]*><f>H${r}-K${r}</f><v>1750</v>`));
  });

  it('«Confere» soma a aba Acordos na faixa certa', () => {
    // Cabeçalho da aba Acordos na linha 4; 40 acordos (Ana + Bia) de 5 a 44.
    expect(acordos).toMatch(/<row r="4"[^>]*>.*Comissão/);
    expect(resumo).toContain('SUMIFS(Acordos!$G$5:$G$44,Acordos!$A$5:$A$44');
    expect(resumo).toContain('<v>✓ Confere</v>');
    expect(resumo).not.toContain('<v>⚠ Verificar</v>');
  });

  it('total de «Falta pagar» soma só o positivo', () => {
    expect(resumo).toMatch(/<f>SUMIF\(L\d+:L\d+,&quot;&gt;0&quot;\)<\/f><v>2350<\/v>/);
  });

  it('acordos: Nº da pessoa, Sim/Não, e total que segue o filtro', () => {
    expect(acordos).toContain('Bia &lt;Souza&gt; &amp; Cia');
    expect(acordos).toContain('SUBTOTAL(9,G5:G44)');
    expect(acordos).toContain('<autoFilter ref="A4:M44"/>');
  });

  it('perto de dobrar lista quem falta a meta', () => {
    expect(quase).toContain('Caio');
  });
});

describe('página baixada', () => {
  const html = montarHtmlPremiacaoPix(dados());

  it('abre clara e sem nada de fora', () => {
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('color-scheme:light');
    expect(html).not.toMatch(/<script|https?:\/\/(?!www\.w3\.org)/);
  });

  it('mostra o resumo, a conferência e escapa os nomes', () => {
    expect(html).toContain('Premiação dobrada');
    expect(html).toContain('Bia &lt;Souza&gt; &amp; Cia');
    expect(html).not.toContain('Bia <Souza>');
    expect(html).toMatch(/pede[m]? conferência antes de pagar/);
    expect(html).toContain('Diferença a pagar');
    expect(html).toContain('<details>');
    expect(html).toContain('Perto de dobrar');
  });
});
