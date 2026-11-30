/**
 * PixAbaPremiacao — a sub-aba «Premiação dobrada», só de quem vê o Pix dos
 * outros (o operador vê a dobra dele em Registros). Em cima, a dobra de quem
 * está olhando, se ele também fecha acordo; embaixo, quem dobrou e quanto
 * falta pagar.
 *
 * A conta usa TODAS as linhas carregadas (`itens`) e o recorte da barra só
 * decide quem aparece (`recortePremiacao`) — os filtros de status, pagamento,
 * período e busca de Registros não mexem aqui. Ver «Conferência» em
 * `pixPremiacao.ts`.
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/index';
import { rotuloDoMes } from '@/lib/mesReferencia';
import { marcarPremiacaoPaga } from '@/services/pix_automatico.service';
import { montarDadosPremiacaoPix } from '@/services/pixPremiacao/dadosPremiacaoPix';
import { baixarPremiacaoPix } from '@/services/pixPremiacao/baixarPremiacaoPix';
import { PixComissaoDobrada } from './PixComissaoDobrada';
import { PixPainelPremiacoes, type FormatoArquivoPremiacao } from './PixPainelPremiacoes';
import type { Premiacao, QuaseDobra } from './pixPremiacao';
import type { PixTela } from './usePixAutomatico';

export function PixAbaPremiacao({ pix }: { pix: PixTela }) {
  const {
    empresa, mes, loading, dobra, bonusMeta, itens, recortePremiacao, pctPorSetor, metaPorOperador,
    metaPorSetor, pagamentosPremiacao, setPagamentosPremiacao, podeMarcarPremiacaoPaga,
    fotoPorOperador, chaveAba, noMesAtual, setorEscopo, setorFoco, nomePorSetor,
    filtroEquipe, equipesDoFoco, filtroOperador, nomePorOperador, operadores, operadorSetor,
  } = pix;
  const [alterandoPremiacaoId, setAlterandoPremiacaoId] = useState<string | null>(null);
  const [baixando, setBaixando] = useState<FormatoArquivoPremiacao | null>(null);

  /**
   * Marca a premiação do mês como paga — e grava QUANTO saiu.
   *
   * O valor vem do painel: é o total pago na premiação depois do clique (o
   * «falta pagar» daquele instante, mais o que já tinha saído quando é a
   * diferença de quem já estava pago). Antes só o booleano era gravado, e a
   * linha continuava mostrando "falta R$ X" ao lado de "Pago".
   */
  async function alternarPremiacaoPaga(
    operadorId: string, pago: boolean, valorPago: number,
  ) {
    if (!empresa?.id || !podeMarcarPremiacaoPaga) return;
    const anterior = pagamentosPremiacao.find(x => x.operador_id === operadorId);
    const eraPago = anterior?.pago === true;
    setAlterandoPremiacaoId(operadorId);
    try {
      const resultado = await marcarPremiacaoPaga({
        empresaId: empresa.id,
        operadorId,
        mes,
        pago,
        valorPago: pago ? valorPago : null,
      });
      if (!resultado.ok || !resultado.pagamento) {
        toast.error(resultado.error ?? 'Não foi possível alterar o pagamento da premiação.');
        return;
      }
      setPagamentosPremiacao(atual => [
        ...atual.filter(x => x.operador_id !== operadorId),
        resultado.pagamento!,
      ]);
      if (!pago) toast.success('Pagamento da premiação desmarcado.');
      else if (eraPago) {
        const antes = Number(anterior?.valor_pago) || 0;
        toast.success(`Diferença de ${formatCurrency(valorPago - antes)} paga — ${formatCurrency(valorPago)} na premiação.`);
      } else {
        toast.success(`Premiação marcada como paga${valorPago > 0 ? ` — ${formatCurrency(valorPago)}` : ''}.`);
      }
    } finally {
      setAlterandoPremiacaoId(null);
    }
  }

  /** «Play 3 · Equipe Ana · Fulano», do recorte que a tela está mostrando. */
  function nomeDoRecorte(): string {
    const setor = setorEscopo ?? setorFoco;
    const partes = [
      setor ? (nomePorSetor[setor] ?? 'Setor') : 'Todos os setores',
      filtroEquipe ? equipesDoFoco.find(e => e.id === filtroEquipe)?.nome ?? null : null,
      filtroOperador ? nomePorOperador[filtroOperador] ?? null : null,
    ];
    return partes.filter(Boolean).join(' · ');
  }

  function baixar(
    formato: FormatoArquivoPremiacao,
    conteudo: { linhas: readonly Premiacao[]; quase: readonly QuaseDobra[] },
  ) {
    if (!empresa?.id) return;
    setBaixando(formato);
    try {
      const setorNomePorOperador: Record<string, string> = {};
      for (const o of operadores) {
        const s = o.setor_id ?? operadorSetor[o.id];
        if (s && nomePorSetor[s]) setorNomePorOperador[o.id] = nomePorSetor[s];
      }
      const dados = montarDadosPremiacaoPix({
        empresaNome: empresa.nome ?? '',
        recorteNome: nomeDoRecorte(),
        mes,
        parcial: noMesAtual,
        geradoEm: new Date(),
        linhas: conteudo.linhas,
        quase: conteudo.quase,
        itens,
        pctPorSetor,
        pagamentos: pagamentosPremiacao,
        setorNomePorOperador,
      });
      const r = baixarPremiacaoPix(dados, empresa.id, formato);
      if (!r.ok) toast.error('Não foi possível gerar o arquivo', { description: r.erro });
    } finally {
      setBaixando(null);
    }
  }

  return (
    loading ? (
      <div className="space-y-2.5">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
      </div>
    ) : (
    <div className="space-y-4">
      {dobra.feitos > 0 && (
        <PixComissaoDobrada dobra={dobra} projecao={bonusMeta?.projecao ?? null} />
      )}
      <PixPainelPremiacoes
        itens={itens}
        recorte={recortePremiacao}
        pctPorSetor={pctPorSetor}
        mes={mes}
        nomePorOperador={nomePorOperador}
        metaPorOperador={metaPorOperador}
        metaPorSetor={metaPorSetor}
        pagamentos={pagamentosPremiacao}
        podeMarcarPago={podeMarcarPremiacaoPaga}
        alterandoOperadorId={alterandoPremiacaoId}
        fotoPorOperador={fotoPorOperador}
        rotuloMes={rotuloDoMes(mes)}
        // Busca e recorte sobrevivem a sair da aba e voltar.
        chaveEstado={`${chaveAba}|premiacoes`}
        onMarcarPago={alternarPremiacaoPaga}
        onBaixar={baixar}
        baixando={baixando}
      />
    </div>
    )
  );
}
