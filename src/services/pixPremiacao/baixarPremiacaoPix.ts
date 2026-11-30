/**
 * baixarPremiacaoPix.ts — o clique de «Excel para conferir» e «Baixar página»
 * na aba Premiação dobrada do Pix Automático.
 *
 * A cola entre os montadores (puros) e o navegador. Registra log pelo mesmo
 * motivo de Premiações e Comissões: nome e valor a pagar de cada pessoa saem
 * do sistema e passam a circular.
 */
import { baixarArquivo, TIPO_HTML, TIPO_XLSX } from '@/lib/baixarArquivo';
import { registrarLog } from '@/services/logs.service';
import {
  nomeArquivoPremiacaoPix, rotuloPeriodoPix, totalDoArquivo,
  type DadosArquivoPremiacaoPix,
} from './dadosPremiacaoPix';
import { montarPlanilhaPremiacaoPix } from './planilhaPremiacaoPix';
import { montarHtmlPremiacaoPix } from './htmlPremiacaoPix';

export type FormatoPremiacaoPix = 'xlsx' | 'html';

export function baixarPremiacaoPix(
  dados: DadosArquivoPremiacaoPix,
  empresaId: string,
  formato: FormatoPremiacaoPix,
): { ok: boolean; erro?: string } {
  try {
    const nome = nomeArquivoPremiacaoPix(dados, formato);
    if (formato === 'xlsx') baixarArquivo(montarPlanilhaPremiacaoPix(dados), nome, TIPO_XLSX);
    else baixarArquivo(montarHtmlPremiacaoPix(dados), nome, TIPO_HTML);

    const tot = totalDoArquivo(dados);
    void registrarLog({
      acao: 'pix_premiacao_dobrada_baixada',
      categoria: 'financeiro',
      descricao: `Baixou a Premiação dobrada do Pix de ${rotuloPeriodoPix(dados.mes)} (${dados.recorteNome}) em ${formato === 'xlsx' ? 'Excel' : 'HTML'}`,
      empresaId,
      alvoTipo: 'pix_premiacao_dobrada',
      alvoRotulo: `${rotuloPeriodoPix(dados.mes)} — ${dados.recorteNome}`,
      detalhes: {
        mes: dados.mes,
        recorte: dados.recorteNome,
        formato,
        parcial: dados.parcial,
        pessoas_no_arquivo: dados.pessoas.length,
        total_premiacao: tot.premiacao,
        total_ja_pago: tot.jaPago,
        total_falta: tot.falta,
        arquivo: nome,
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}
