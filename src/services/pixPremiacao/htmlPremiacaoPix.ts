/**
 * htmlPremiacaoPix.ts — a aba «Premiação dobrada» baixada como página.
 *
 * Pedido de 30/11/2026: «um botão para o download da página». O arquivo é a
 * mesma leitura da aba, numa folha clara que abre de anexo, sem internet, e
 * imprime direito (a cara do Gestão, de `relatorioGestao`):
 *
 *   1. o resumo em quatro números — falta pagar, já pago, premiação, dobraram;
 *   2. a conferência — o que precisa de olho antes de pagar, ou «tudo confere»;
 *   3. a tabela de quem dobrou, com a conta escrita (comissão × 2 − já pago);
 *   4. o extrato de cada pessoa, recolhido (`<details>`), para abrir um por um;
 *   5. quem está perto de dobrar.
 *
 * Função pura: nada de `document`.
 */
import { esc } from '@/services/fechamento/formato';
import { kpiHtml, paginaGestaoHtml, type AvisoArquivo } from '@/lib/relatorioGestao';
import { dataLocalPix } from '@/lib/mesPix';
import { ROTULO_SITUACAO } from '@/pages/Acordos/pixPremiacao';
import {
  dataBR, rotuloPeriodoPix, ROTULO_STATUS, totalDoArquivo,
  type DadosArquivoPremiacaoPix, type PessoaPremiacaoPix,
} from './dadosPremiacaoPix';
import { TITULO_PREMIACAO_PIX } from './planilhaPremiacaoPix';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** O que esta página acrescenta ao CSS do Gestão. */
const CSS_EXTRA = `<style>
.sec{margin:22px 0 8px;font-size:15px;font-weight:700}
.sec small{display:block;font-size:11.5px;font-weight:400;color:var(--fraco)}
.res.alerta{background:var(--alerta-fundo);color:var(--alerta);box-shadow:inset 0 0 0 1px rgba(195,112,0,.3)}
.res.primario{background:rgba(0,100,142,.08);color:var(--primario);box-shadow:inset 0 0 0 1px rgba(0,100,142,.25)}
.res.erro{background:#FDECEA;color:#B42318;box-shadow:inset 0 0 0 1px rgba(180,35,24,.3)}
.neg{color:#B42318;font-weight:700}
.forte{font-weight:700}
.conta{font-size:10.5px;color:var(--fraco);white-space:nowrap}
.conf{border:1px solid var(--borda);border-radius:12px;background:#fff;padding:12px 16px;margin:4px 0 6px}
.conf.ok{border-color:rgba(0,139,29,.3);background:var(--sucesso-fundo);color:var(--sucesso);font-weight:600}
.conf ul{margin:6px 0 0;padding-left:18px}
.conf li{margin:3px 0;font-size:12px}
.conf li.info{color:var(--fraco)}
.conf li b{color:var(--texto)}
details{border:1px solid var(--borda);border-radius:12px;background:#fff;margin:8px 0;overflow:hidden}
summary{cursor:pointer;padding:10px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-weight:600;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:'▸';color:var(--fraco)}
details[open] summary::before{content:'▾'}
summary span.q{margin-left:auto;font-weight:400;color:var(--fraco);font-size:12px;font-family:var(--mono)}
details .tabela{border:0;border-top:1px solid var(--borda);border-radius:0}
.como{font-size:11.5px;color:var(--fraco);margin:6px 2px 0}
@media print{details{break-inside:avoid}}
</style>`;

function pillSituacao(p: PessoaPremiacaoPix): string {
  const tom = p.situacao === 'quitada' ? 'sucesso'
    : p.situacao === 'pago_a_mais' ? 'erro'
    : p.situacao === 'diferenca' ? 'alerta' : 'primario';
  return `<span class="res ${tom}">${esc(ROTULO_SITUACAO[p.situacao])}</span>`;
}

function tabelaPessoas(d: DadosArquivoPremiacaoPix): string {
  const tot = totalDoArquivo(d);
  const linhas = d.pessoas.map((p, i) => {
    const meta = p.metaValor == null
      ? '<span class="tenue">sem meta</span>'
      : `${esc(brl(p.recebidoMes ?? 0))}<div class="conta">de ${esc(brl(p.metaValor))}</div>`;
    const pagoDet = [
      p.pagoNasLinhas > 0 ? `${brl(p.pagoNasLinhas)} nas linhas` : null,
      p.pagoNaPremiacao > 0 ? `${brl(p.pagoNaPremiacao)} na premiação` : null,
    ].filter(Boolean).join(' + ');
    const quem = p.pagoPorNome ? `<div class="conta">${esc(p.pagoPorNome)}${p.pagoEm ? ` · ${esc(dataBR(p.pagoEm))}` : ''}</div>` : '';
    return `<tr>
<td class="c fraco">${i + 1}</td>
<td class="nome">${esc(p.nome)}<small>${esc(p.setorNome)}</small></td>
<td class="c">${p.feitos} / ${p.metaAcordos}</td>
<td class="n">${meta}</td>
<td class="n">${esc(brl(p.comissao))}</td>
<td class="n"><span class="total">${esc(brl(p.premiacao))}</span><div class="conta">${esc(brl(p.comissao))} × 2</div></td>
<td class="n"><span class="valor-pago">${esc(brl(p.jaPago))}</span>${pagoDet ? `<div class="conta">${esc(pagoDet)}</div>` : ''}</td>
<td class="n ${p.falta < -0.005 ? 'neg' : p.falta > 0.005 ? 'forte' : 'tenue'}">${esc(brl(p.falta))}</td>
<td class="c">${pillSituacao(p)}${quem}</td>
<td class="c">${p.confere ? '<span class="res sucesso">✓ Confere</span>' : '<span class="res erro">⚠ Verificar</span>'}</td>
</tr>`;
  }).join('\n');

  return `<div class="tabela"><table>
<thead><tr>
<th class="c">Nº</th><th>Pessoa</th><th class="c">Acordos</th><th class="n">Recebido / meta</th>
<th class="n">Comissão</th><th class="n">Premiação</th><th class="n">Já pago</th><th class="n">Falta pagar</th>
<th class="c">Situação</th><th class="c">Conferência</th>
</tr></thead>
<tbody>
${linhas || '<tr><td colspan="10" class="c fraco" style="padding:24px">Ninguém dobrou a comissão neste recorte.</td></tr>'}
</tbody>
${d.pessoas.length ? `<tfoot><tr>
<td colspan="4">Total · ${d.pessoas.length} ${d.pessoas.length === 1 ? 'pessoa' : 'pessoas'}</td>
<td class="n">${esc(brl(tot.comissao))}</td>
<td class="n">${esc(brl(tot.premiacao))}</td>
<td class="n">${esc(brl(tot.jaPago))}</td>
<td class="n">${esc(brl(tot.falta))}</td>
<td colspan="2" class="fraco">${tot.pagoAMais > 0.005 ? `Pago a mais: <span class="neg">${esc(brl(tot.pagoAMais))}</span>` : ''}</td>
</tr></tfoot>` : ''}
</table></div>
<p class="como">Como conferir: premiação = comissão aprovada × 2 · já pago = linhas pagas em Registros + pagamento da premiação · falta = premiação − já pago. «Confere» soma de novo o extrato de cada pessoa (abaixo) e compara.</p>`;
}

function conferencia(d: DadosArquivoPremiacaoPix): string {
  const comAlerta = d.pessoas.filter(p => !p.confere || p.alertas.some(a => a.tom === 'alerta'));
  const comInfo = d.pessoas.filter(p => p.alertas.some(a => a.tom === 'info'));
  if (!d.pessoas.length) return '';
  const itens = d.pessoas.flatMap(p => [
    ...(!p.confere ? [{ tom: 'alerta' as const, nome: p.nome, texto: 'o extrato somado não bate com a conta — conferir na planilha.' }] : []),
    ...p.alertas.map(a => ({ tom: a.tom, nome: p.nome, texto: a.texto })),
  ]).sort((a, b) => (a.tom === b.tom ? 0 : a.tom === 'alerta' ? -1 : 1));
  if (!comAlerta.length && !comInfo.length) {
    return `<div class="conf ok">✓ Tudo confere: as ${d.pessoas.length} premiações batem com o extrato, sem diferença nem pagamento a mais.</div>`;
  }
  return `<div class="conf${comAlerta.length ? '' : ' ok'}">
${comAlerta.length
    ? `<b>${comAlerta.length} ${comAlerta.length === 1 ? 'pessoa pede' : 'pessoas pedem'} conferência antes de pagar</b>`
    : `✓ Valores conferidos — só observações`}
<ul>${itens.map(i => `<li class="${i.tom === 'info' ? 'info' : ''}"><b>${esc(i.nome)}:</b> ${esc(i.texto)}</li>`).join('')}</ul>
</div>`;
}

function extratos(d: DadosArquivoPremiacaoPix): string {
  if (!d.pessoas.length) return '';
  const blocos = d.pessoas.map(p => {
    const linhas = p.extrato.map(a => `<tr>
<td>${esc(a.nr)}${a.extra ? ' <span class="res neutro">Extra</span>' : ''}</td>
<td class="c fraco">${esc(dataBR(dataLocalPix(a.criadoEm)))}</td>
<td class="n">${esc(brl(a.valor))}</td>
<td class="c">${esc(ROTULO_STATUS[a.status])}</td>
<td class="n ${a.contaNaPremiacao ? '' : 'tenue'}">${esc(brl(a.comissao))}</td>
<td class="c">${a.pago ? `<span class="res sucesso">Pago</span>${a.status === 'desaprovado' ? ' <span class="res erro">desaprovado</span>' : ''}` : '<span class="tenue">—</span>'}</td>
<td class="fraco">${a.pago ? esc([a.pagoPorNome, a.pagoEm ? dataBR(dataLocalPix(a.pagoEm)) : null].filter(Boolean).join(' · ')) : ''}</td>
<td class="n">${Math.abs(a.acerto) >= 0.005 ? esc(brl(a.acerto)) : ''}</td>
</tr>`).join('\n');
    return `<details>
<summary><span>${esc(p.nome)} <span class="fraco" style="font-weight:400">· ${p.extrato.length} acordos</span></span>
<span class="q">comissão ${esc(brl(p.comissao))} · pago nas linhas ${esc(brl(p.pagoNasLinhas))}</span></summary>
<div class="tabela"><table>
<thead><tr><th>NR</th><th class="c">Data</th><th class="n">Valor</th><th class="c">Status</th><th class="n">Comissão</th><th class="c">Pago</th><th>Por / em</th><th class="n">Acerto</th></tr></thead>
<tbody>${linhas}</tbody>
</table></div>
</details>`;
  }).join('\n');
  return `<h2 class="sec">Extrato de cada pessoa<small>Clique no nome para abrir. Comissão em cinza não entra na premiação (pendente ou desaprovado).</small></h2>\n${blocos}`;
}

function perto(d: DadosArquivoPremiacaoPix): string {
  if (!d.quase.length) return '';
  const linhas = d.quase.map(q => `<tr>
<td class="nome">${esc(q.nome)}</td>
<td class="c">${q.acordosOk ? '<span class="res sucesso">' : ''}${q.feitos} / ${q.meta}${q.acordosOk ? ' ✓</span>' : ` <span class="fraco">· faltam ${q.faltamAcordos}</span>`}</td>
<td class="c">${!q.metaDefinida ? '<span class="tenue">sem meta</span>' : q.metaOk ? `<span class="res sucesso">${q.pctMeta}% ✓</span>` : `${q.pctMeta}% <span class="fraco">· faltam ${esc(brl(q.faltaMeta))}</span>`}</td>
<td class="n">+${esc(brl(q.comissao))}</td>
</tr>`).join('\n');
  return `<h2 class="sec">Perto de dobrar<small>Um requisito fechado, ou 70% de um deles. O valor é o que a dobra pagaria a mais hoje.</small></h2>
<div class="tabela"><table>
<thead><tr><th>Pessoa</th><th class="c">Acordos</th><th class="c">Meta de recebimento</th><th class="n">Se dobrar</th></tr></thead>
<tbody>${linhas}</tbody>
</table></div>`;
}

export function montarHtmlPremiacaoPix(d: DadosArquivoPremiacaoPix): string {
  const tot = totalDoArquivo(d);
  const quitadas = d.pessoas.filter(p => p.situacao === 'quitada' || p.situacao === 'pago_a_mais').length;
  const aPagar = d.pessoas.length - quitadas;
  const pct = tot.premiacao > 0 ? Math.min(Math.round((tot.jaPago / tot.premiacao) * 100), 100) : 0;

  const kpis = `<div class="kpis">
${kpiHtml({ rotulo: 'Falta pagar', valor: brl(tot.falta), detalhe: aPagar ? `${aPagar} ${aPagar === 1 ? 'pessoa' : 'pessoas'} a pagar` : 'nada pendente', tom: 'primario', icone: 'wallet' })}
${kpiHtml({ rotulo: 'Já pago', valor: brl(tot.jaPago), detalhe: `${pct}% da premiação`, tom: 'sucesso', icone: 'selo' })}
${kpiHtml({ rotulo: 'Premiação total', valor: brl(tot.premiacao), detalhe: `bônus da dobra: ${brl(tot.bonus)}`, tom: 'neutro', icone: 'trofeu' })}
${kpiHtml({ rotulo: 'Dobraram', valor: String(d.pessoas.length), detalhe: `${quitadas} de ${d.pessoas.length} quitadas`, tom: 'neutro', icone: 'pessoas' })}
</div>`;

  const avisos: AvisoArquivo[] = [];
  if (d.parcial) avisos.push({ tom: 'info', texto: 'Mês em aberto: os valores podem mudar até o fechamento.' });
  if (tot.pagoAMais > 0.005) {
    avisos.push({ tom: 'alerta', texto: `Saiu ${brl(tot.pagoAMais)} a mais do que a premiação devida — fora do «Falta pagar».` });
  }

  return paginaGestaoHtml({
    tituloAba: `${TITULO_PREMIACAO_PIX} · ${rotuloPeriodoPix(d.mes)}`,
    icone: 'trofeu',
    titulo: 'Premiação dobrada',
    subtitulo: `Pix Automático · ${d.recorteNome} · ${rotuloPeriodoPix(d.mes)}`,
    empresaNome: d.empresaNome,
    geradoEm: d.geradoEm,
    avisos,
    corpo: `${CSS_EXTRA}
${kpis}
<h2 class="sec">Conferência</h2>
${conferencia(d) || '<div class="conf">Ninguém dobrou a comissão neste recorte.</div>'}
<h2 class="sec">Quem dobrou<small>Quem cumpriu os dois requisitos do mês recebe a comissão de novo.</small></h2>
${tabelaPessoas(d)}
${extratos(d)}
${perto(d)}`,
  });
}
