/**
 * planilhaPremiacaoPix.ts — a «Premiação dobrada» do Pix em Excel, para CONFERIR.
 *
 * Pedido de 30/11/2026: um Excel que facilite conferir os valores pagos. Por
 * isso o arquivo não é só a foto da tela — ele refaz a conta sozinho:
 *
 *   • **Premiação dobrada** — uma linha por pessoa que dobrou. Premiação, já
 *     pago e falta são FÓRMULAS (`=G×2`, `=I+J`, `=H−K`), e a coluna «Confere»
 *     soma de novo a aba Acordos (`SOMASES`) e compara com a comissão e o pago
 *     nas linhas. Mexeu num número para testar? O resto acompanha.
 *   • **Acordos** — o extrato de cada pessoa, linha a linha: NR, data, valor,
 *     status, comissão, se conta na premiação, se foi pago, quando e por quem.
 *     Com filtro, para conferir um nome de cada vez.
 *   • **Perto de dobrar** — quem está a um passo, com o que falta.
 *
 * Fórmula sempre com o valor pronto em `<v>`: a prévia do WhatsApp e o Google
 * Drive mostram o número sem calcular; o Excel refaz ao abrir
 * (`fullCalcOnLoad`, em `montarPacoteXlsx`).
 *
 * Paleta e fonte: as do Gestão (`relatorioGestao`), como o Fechamento.
 *
 * Função pura: nada de `document`.
 */
import {
  Estilos, escXml, montarPacoteXlsx, refCelula, type Borda, type Estilo,
} from '@/lib/xlsxEstilizado';
import { COR_GESTAO as G, FONTE_PLANILHA, rotuloGeradoEm } from '@/lib/relatorioGestao';
import { dataLocalPix } from '@/lib/mesPix';
import { ROTULO_SITUACAO } from '@/pages/Acordos/pixPremiacao';
import {
  dataBR, rotuloPeriodoPix, ROTULO_STATUS, totalDoArquivo,
  type DadosArquivoPremiacaoPix,
} from './dadosPremiacaoPix';

const BRL = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const PCT = '0%';
const VERMELHO = 'B42318';
const VERMELHO_FUNDO = 'FDECEA';

export const TITULO_PREMIACAO_PIX = 'Premiação dobrada — Pix Automático';

// ── Montador de folha ───────────────────────────────────────────────────────

type Celula =
  | { col: number; s: number; texto: string }
  | { col: number; s: number; num: number; f?: string }
  | { col: number; s: number; formulaTexto: string; valorTexto: string }
  | { col: number; s: number };

interface ColunaFolha { titulo: string; largura: number; h: 'left' | 'center' | 'right' }

class Folha {
  linhas: { altura: number; celulas: Celula[] }[] = [];
  mesclas: string[] = [];
  constructor(readonly colunas: readonly ColunaFolha[]) {}

  get ultima() { return this.colunas.length; }

  nova(altura = 18) {
    const l = { altura, celulas: [] as Celula[] };
    this.linhas.push(l);
    return { l, r: this.linhas.length };
  }

  faixa(altura: number, s: number, texto: string) {
    const { l, r } = this.nova(altura);
    l.celulas.push({ col: 1, s, texto });
    for (let c = 2; c <= this.ultima; c++) l.celulas.push({ col: c, s });
    this.mesclas.push(`${refCelula(1, r)}:${refCelula(this.ultima, r)}`);
    return r;
  }

  xml(p: { cabecalho: number; filtroAte?: number; cor: string; rodape: string }): string {
    const linhasXml = this.linhas.map((l, i) => {
      const r = i + 1;
      const cel = l.celulas.map(c => {
        const ref = refCelula(c.col, r);
        if ('texto' in c) return `<c r="${ref}" s="${c.s}" t="inlineStr"><is><t xml:space="preserve">${escXml(c.texto)}</t></is></c>`;
        if ('num' in c) return `<c r="${ref}" s="${c.s}">${c.f ? `<f>${escXml(c.f)}</f>` : ''}<v>${c.num}</v></c>`;
        if ('formulaTexto' in c) return `<c r="${ref}" s="${c.s}" t="str"><f>${escXml(c.formulaTexto)}</f><v>${escXml(c.valorTexto)}</v></c>`;
        return `<c r="${ref}" s="${c.s}"/>`;
      }).join('');
      return `<row r="${r}" spans="1:${this.ultima}" ht="${l.altura}" customHeight="1">${cel}</row>`;
    }).join('');
    const topo = refCelula(1, p.cabecalho + 1);
    const painel = `<pane ySplit="${p.cabecalho}" topLeftCell="${topo}" activePane="bottomLeft" state="frozen"/>`
      + `<selection pane="bottomLeft" activeCell="${topo}" sqref="${topo}"/>`;
    const cols = this.colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.largura}" customWidth="1"/>`).join('');
    const filtro = p.filtroAte && p.filtroAte > p.cabecalho
      ? `<autoFilter ref="${refCelula(1, p.cabecalho)}:${refCelula(this.ultima, p.filtroAte)}"/>`
      : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + `<sheetPr><tabColor rgb="FF${p.cor}"/><pageSetUpPr fitToPage="1"/></sheetPr>`
      + `<dimension ref="A1:${refCelula(this.ultima, Math.max(this.linhas.length, 1))}"/>`
      + `<sheetViews><sheetView showGridLines="0" workbookViewId="0">${painel}</sheetView></sheetViews>`
      + '<sheetFormatPr defaultRowHeight="15"/>'
      + `<cols>${cols}</cols>`
      + `<sheetData>${linhasXml}</sheetData>`
      + filtro
      + (this.mesclas.length ? `<mergeCells count="${this.mesclas.length}">${this.mesclas.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '')
      + '<printOptions horizontalCentered="1"/>'
      + '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.6" header="0.3" footer="0.3"/>'
      + '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>'
      + `<headerFooter><oddFooter>&amp;L&amp;8${escXml(p.rodape)}&amp;R&amp;8Página &amp;P de &amp;N</oddFooter></headerFooter>`
      + '</worksheet>';
  }
}

/** Os estilos que as três folhas repetem. */
function paleta(estilos: Estilos) {
  const fina = (cor: string): Borda => ({ estilo: 'thin', cor });
  const media = (cor: string): Borda => ({ estilo: 'medium', cor });
  const id = (e: Estilo) => estilos.id({ fonte: FONTE_PLANILHA, ...e });
  return {
    titulo: id({ tamanho: 15, negrito: true, cor: 'FFFFFF', fundo: G.primarioEscuro, recuo: 1 }),
    subtitulo: id({ tamanho: 10, cor: G.primarioClaro, fundo: G.primarioEscuro, recuo: 1 }),
    nota: id({ tamanho: 9, italico: true, cor: G.fraco, recuo: 1 }),
    explica: id({ tamanho: 9, cor: G.primarioEscuro, fundo: G.realce, recuo: 1, quebrar: true }),
    cab: (h: ColunaFolha['h']) => id({
      tamanho: 10, negrito: true, cor: 'FFFFFF', fundo: G.primario, horizontal: h,
      recuo: h === 'left' ? 1 : 0, quebrar: true,
    }),
    vazio: id({ tamanho: 11, italico: true, cor: G.fraco, horizontal: 'center' }),
    corpo: (zebra: boolean, e: Estilo = {}) => id({
      tamanho: 10, fundo: zebra ? G.cartao : undefined, cor: G.texto, ...e,
      bordas: { bottom: fina(G.bordaSuave), ...e.bordas },
    }),
    total: (e: Estilo = {}) => id({
      tamanho: 10, negrito: true, fundo: G.realce, cor: G.primarioEscuro, ...e,
      bordas: { top: media(G.primario), bottom: fina(G.primario) },
    }),
  };
}

// ── Folha 1: Premiação dobrada ──────────────────────────────────────────────

const COLS_RESUMO: ColunaFolha[] = [
  { titulo: 'Nº', largura: 5, h: 'center' },                       // A
  { titulo: 'Nome', largura: 30, h: 'left' },                      // B
  { titulo: 'Setor', largura: 16, h: 'left' },                     // C
  { titulo: 'Acordos (feitos / meta)', largura: 12, h: 'center' }, // D
  { titulo: 'Meta de recebimento', largura: 15, h: 'right' },      // E
  { titulo: 'Recebido no mês', largura: 15, h: 'right' },          // F
  { titulo: 'Comissão aprovada', largura: 15, h: 'right' },        // G
  { titulo: 'Premiação (comissão × 2)', largura: 16, h: 'right' }, // H
  { titulo: 'Pago nas linhas', largura: 14, h: 'right' },          // I
  { titulo: 'Pago na premiação', largura: 15, h: 'right' },        // J
  { titulo: 'Já pago', largura: 14, h: 'right' },                  // K
  { titulo: 'Falta pagar', largura: 14, h: 'right' },              // L
  { titulo: 'Situação', largura: 16, h: 'center' },                // M
  { titulo: 'Premiação paga por', largura: 20, h: 'left' },        // N
  { titulo: 'Paga em', largura: 11, h: 'center' },                 // O
  { titulo: 'Confere com Acordos', largura: 13, h: 'center' },     // P
  { titulo: 'Observações', largura: 60, h: 'left' },               // Q
];

// Colunas da aba Acordos que a fórmula de conferência lê.
const AC_NUM = 'A';
const AC_COMISSAO = 'G';
const AC_CONTA = 'H';
const AC_PAGO = 'I';
const NOME_ABA_ACORDOS = 'Acordos';

function folhaResumo(d: DadosArquivoPremiacaoPix, estilos: Estilos, faixaAcordos: { de: number; ate: number }): string {
  const s = paleta(estilos);
  const f = new Folha(COLS_RESUMO);
  const tot = totalDoArquivo(d);

  f.faixa(30, s.titulo, TITULO_PREMIACAO_PIX);
  f.faixa(20, s.subtitulo, `Período: ${rotuloPeriodoPix(d.mes)}  ·  Gerado em: ${rotuloGeradoEm(d.geradoEm)}`);
  f.faixa(18, s.nota, [
    `${d.empresaNome} · ${d.recorteNome}`,
    `${d.pessoas.length} ${d.pessoas.length === 1 ? 'pessoa dobrou' : 'pessoas dobraram'}`,
    d.parcial ? 'mês em aberto: valores parciais' : null,
  ].filter(Boolean).join('  ·  '));
  f.faixa(30, s.explica,
    'Como conferir: Premiação = Comissão aprovada × 2  ·  Já pago = Pago nas linhas + Pago na premiação  ·  '
    + 'Falta pagar = Premiação − Já pago  ·  «Confere com Acordos» soma de novo a aba Acordos '
    + '(comissão dos aprovados e comissão das linhas pagas) e compara com G e I.');
  f.nova(6);

  const cab = f.nova(32);
  COLS_RESUMO.forEach((c, i) => cab.l.celulas.push({ col: i + 1, s: s.cab(c.h), texto: c.titulo }));
  const linhaCab = cab.r;

  if (!d.pessoas.length) f.faixa(34, s.vazio, 'Ninguém dobrou a comissão neste recorte.');

  const acRange = (col: string) =>
    `${NOME_ABA_ACORDOS}!$${col}$${faixaAcordos.de}:$${col}$${Math.max(faixaAcordos.ate, faixaAcordos.de)}`;

  d.pessoas.forEach((p, i) => {
    const z = i % 2 === 1;
    const { l, r } = f.nova(20);
    const n = i + 1;
    const ref = (col: string) => `${col}${r}`;
    const dinheiro = (col: number, v: number | null, e: Estilo = {}, formula?: string) => {
      if (v === null) { l.celulas.push({ col, s: s.corpo(z, { horizontal: 'right', cor: G.tenue }) }); return; }
      l.celulas.push({ col, s: s.corpo(z, { formato: BRL, horizontal: 'right', ...e }), num: v, f: formula });
    };
    const deve = p.falta < -0.005;
    const aPagar = p.falta > 0.005;
    const corSituacao = p.situacao === 'quitada' ? G.sucesso
      : p.situacao === 'pago_a_mais' ? VERMELHO
      : p.situacao === 'diferenca' ? G.alerta : G.primario;
    const fundoSituacao = p.situacao === 'quitada' ? G.sucessoFundo
      : p.situacao === 'pago_a_mais' ? VERMELHO_FUNDO
      : p.situacao === 'diferenca' ? G.alertaFundo : undefined;

    l.celulas.push({ col: 1, s: s.corpo(z, { horizontal: 'center', cor: G.fraco }), num: n });
    l.celulas.push({ col: 2, s: s.corpo(z, { negrito: true, recuo: 1 }), texto: p.nome });
    l.celulas.push({ col: 3, s: s.corpo(z, { cor: G.fraco, recuo: 1 }), texto: p.setorNome });
    l.celulas.push({ col: 4, s: s.corpo(z, { horizontal: 'center' }), texto: `${p.feitos} / ${p.metaAcordos}` });
    dinheiro(5, p.metaValor, { cor: G.fraco });
    dinheiro(6, p.recebidoMes, { cor: G.fraco });
    dinheiro(7, p.comissao);
    dinheiro(8, p.premiacao, { negrito: true, cor: G.primarioEscuro }, `${ref('G')}*2`);
    dinheiro(9, p.pagoNasLinhas, { cor: G.fraco });
    dinheiro(10, p.pagoNaPremiacao, { cor: G.fraco });
    dinheiro(11, p.jaPago, { cor: G.sucesso }, `${ref('I')}+${ref('J')}`);
    dinheiro(12, p.falta, {
      negrito: aPagar || deve,
      cor: deve ? VERMELHO : aPagar ? G.texto : G.tenue,
      fundo: deve ? VERMELHO_FUNDO : aPagar ? G.alertaFundo : undefined,
    }, `${ref('H')}-${ref('K')}`);
    l.celulas.push({
      col: 13,
      s: s.corpo(z, { horizontal: 'center', negrito: true, cor: corSituacao, fundo: fundoSituacao }),
      texto: ROTULO_SITUACAO[p.situacao],
    });
    l.celulas.push({ col: 14, s: s.corpo(z, { cor: G.fraco, recuo: 1 }), texto: p.pagoPorNome ?? '' });
    l.celulas.push({ col: 15, s: s.corpo(z, { cor: G.fraco, horizontal: 'center' }), texto: dataBR(p.pagoEm) });
    const somaAc = (criterioCol: string) =>
      `SUMIFS(${acRange(AC_COMISSAO)},${acRange(AC_NUM)},${ref('A')},${acRange(criterioCol)},"Sim")`;
    l.celulas.push({
      col: 16,
      s: s.corpo(z, {
        horizontal: 'center', negrito: true,
        cor: p.confere ? G.sucesso : VERMELHO,
        fundo: p.confere ? G.sucessoFundo : VERMELHO_FUNDO,
      }),
      formulaTexto: `IF(AND(ABS(${ref('G')}-${somaAc(AC_CONTA)})<0.01,ABS(${ref('I')}-${somaAc(AC_PAGO)})<0.01),"✓ Confere","⚠ Verificar")`,
      valorTexto: p.confere ? '✓ Confere' : '⚠ Verificar',
    });
    l.celulas.push({
      col: 17,
      s: s.corpo(z, { cor: G.fraco, recuo: 1, tamanho: 9, quebrar: true }),
      texto: p.alertas.map(a => (a.tom === 'alerta' ? `⚠ ${a.texto}` : a.texto)).join('  ·  '),
    });
    // Linha com observação longa precisa de altura.
    const obs = p.alertas.map(a => a.texto).join(' ').length;
    if (obs > 90) l.altura = Math.min(20 + Math.ceil(obs / 90) * 12, 60);
  });

  const primeira = linhaCab + 1;
  const ultima = linhaCab + d.pessoas.length;
  if (d.pessoas.length) {
    const t = f.nova(22);
    const soma = (col: number, valor: number, formula: string, cor: string = G.primarioEscuro) =>
      t.l.celulas.push({ col, s: s.total({ formato: BRL, horizontal: 'right', cor }), num: valor, f: formula });
    const sum = (col: number) => `SUM(${refCelula(col, primeira)}:${refCelula(col, ultima)})`;
    t.l.celulas.push({ col: 1, s: s.total({ recuo: 1 }), texto: `TOTAL  ·  ${d.pessoas.length} ${d.pessoas.length === 1 ? 'pessoa' : 'pessoas'}` });
    for (let c = 2; c <= 6; c++) t.l.celulas.push({ col: c, s: s.total() });
    f.mesclas.push(`${refCelula(1, t.r)}:${refCelula(6, t.r)}`);
    soma(7, tot.comissao, sum(7));
    soma(8, tot.premiacao, sum(8));
    soma(9, tot.pagoNasLinhas, sum(9));
    soma(10, tot.pagoNaPremiacao, sum(10));
    soma(11, tot.jaPago, sum(11), G.sucesso);
    // Só o que falta: quem recebeu a mais não desconta dos outros (igual à tela).
    soma(12, tot.falta, `SUMIF(${refCelula(12, primeira)}:${refCelula(12, ultima)},">0")`);
    for (let c = 13; c <= 16; c++) t.l.celulas.push({ col: c, s: s.total() });
    t.l.celulas.push({
      col: 17, s: s.total({ cor: tot.pagoAMais > 0.005 ? VERMELHO : G.fraco, recuo: 1 }),
      texto: tot.pagoAMais > 0.005
        ? `Pago a mais (fora do «Falta pagar»): R$ ${tot.pagoAMais.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
        : 'Falta pagar = soma só de quem ainda tem a receber',
    });
  }

  return f.xml({
    cabecalho: linhaCab,
    filtroAte: ultima,
    cor: G.primario,
    rodape: `${TITULO_PREMIACAO_PIX} · ${rotuloPeriodoPix(d.mes)}`,
  });
}

// ── Folha 2: Acordos ────────────────────────────────────────────────────────

const COLS_ACORDOS: ColunaFolha[] = [
  { titulo: 'Nº', largura: 5, h: 'center' },                // A
  { titulo: 'Pessoa', largura: 28, h: 'left' },             // B
  { titulo: 'NR', largura: 16, h: 'left' },                 // C
  { titulo: 'Data', largura: 11, h: 'center' },             // D
  { titulo: 'Valor do acordo', largura: 15, h: 'right' },   // E
  { titulo: 'Status', largura: 13, h: 'center' },           // F
  { titulo: 'Comissão', largura: 13, h: 'right' },          // G
  { titulo: 'Conta na premiação', largura: 11, h: 'center' }, // H
  { titulo: 'Pago', largura: 8, h: 'center' },              // I
  { titulo: 'Pago em', largura: 11, h: 'center' },          // J
  { titulo: 'Pago por', largura: 20, h: 'left' },           // K
  { titulo: 'Acerto de divergência', largura: 14, h: 'right' }, // L
  { titulo: 'Observação', largura: 36, h: 'left' },         // M
];

/** A folha e a faixa de linhas de dados — a fórmula do resumo aponta para ela. */
function folhaAcordos(d: DadosArquivoPremiacaoPix, estilos: Estilos): { xml: string; de: number; ate: number } {
  const s = paleta(estilos);
  const f = new Folha(COLS_ACORDOS);

  f.faixa(26, s.titulo, 'Acordos de quem dobrou — extrato do mês');
  f.faixa(18, s.nota, `${d.empresaNome} · ${d.recorteNome} · ${rotuloPeriodoPix(d.mes)}  ·  `
    + '«Conta na premiação» = aprovado  ·  filtre pela coluna Pessoa para conferir um nome');
  f.nova(6);
  const cab = f.nova(30);
  COLS_ACORDOS.forEach((c, i) => cab.l.celulas.push({ col: i + 1, s: s.cab(c.h), texto: c.titulo }));
  const linhaCab = cab.r;

  let z = false;
  let total = { valor: 0, comissao: 0, acerto: 0, linhas: 0 };
  d.pessoas.forEach((p, ip) => {
    z = !z; // a zebra troca por PESSOA, não por linha: o bloco de cada um fica junto
    for (const a of p.extrato) {
      const { l } = f.nova(18);
      const desaprovadoPago = a.pago && a.status === 'desaprovado';
      const obs = [
        a.extra ? 'Extra' : null,
        desaprovadoPago ? 'Pago e depois desaprovado' : null,
        a.status === 'pendente' ? 'Ainda não avaliado' : null,
      ].filter(Boolean).join(' · ');
      l.celulas.push({ col: 1, s: s.corpo(z, { horizontal: 'center', cor: G.fraco }), num: ip + 1 });
      l.celulas.push({ col: 2, s: s.corpo(z, { negrito: true, recuo: 1 }), texto: p.nome });
      l.celulas.push({ col: 3, s: s.corpo(z, { recuo: 1 }), texto: a.nr });
      l.celulas.push({ col: 4, s: s.corpo(z, { horizontal: 'center', cor: G.fraco }), texto: dataBR(dataLocalPix(a.criadoEm)) });
      l.celulas.push({ col: 5, s: s.corpo(z, { formato: BRL, horizontal: 'right' }), num: a.valor });
      l.celulas.push({
        col: 6,
        s: s.corpo(z, {
          horizontal: 'center',
          cor: a.status === 'aprovado' ? G.sucesso : a.status === 'desaprovado' ? VERMELHO : G.alerta,
        }),
        texto: ROTULO_STATUS[a.status],
      });
      l.celulas.push({
        col: 7,
        s: s.corpo(z, { formato: BRL, horizontal: 'right', cor: a.contaNaPremiacao ? G.texto : G.tenue }),
        num: a.comissao,
      });
      l.celulas.push({ col: 8, s: s.corpo(z, { horizontal: 'center', cor: a.contaNaPremiacao ? G.texto : G.tenue }), texto: a.contaNaPremiacao ? 'Sim' : 'Não' });
      l.celulas.push({ col: 9, s: s.corpo(z, { horizontal: 'center', negrito: a.pago, cor: a.pago ? G.sucesso : G.tenue }), texto: a.pago ? 'Sim' : 'Não' });
      l.celulas.push({ col: 10, s: s.corpo(z, { horizontal: 'center', cor: G.fraco }), texto: a.pagoEm ? dataBR(dataLocalPix(a.pagoEm)) : '' });
      l.celulas.push({ col: 11, s: s.corpo(z, { cor: G.fraco, recuo: 1 }), texto: a.pagoPorNome ?? '' });
      if (Math.abs(a.acerto) >= 0.005) {
        l.celulas.push({ col: 12, s: s.corpo(z, { formato: BRL, horizontal: 'right', cor: G.alerta }), num: a.acerto });
      } else {
        l.celulas.push({ col: 12, s: s.corpo(z) });
      }
      l.celulas.push({ col: 13, s: s.corpo(z, { cor: desaprovadoPago ? VERMELHO : G.fraco, recuo: 1, tamanho: 9 }), texto: obs });
      total = {
        valor: total.valor + a.valor,
        comissao: total.comissao + a.comissao,
        acerto: total.acerto + a.acerto,
        linhas: total.linhas + 1,
      };
    }
  });

  const de = linhaCab + 1;
  const ate = linhaCab + total.linhas;
  if (!total.linhas) {
    f.faixa(30, s.vazio, 'Nenhum acordo neste recorte.');
  } else {
    const t = f.nova(22);
    const sum = (col: number) => `SUBTOTAL(9,${refCelula(col, de)}:${refCelula(col, ate)})`;
    const r2 = (v: number) => Math.round(v * 100) / 100;
    t.l.celulas.push({ col: 1, s: s.total({ recuo: 1 }), texto: `TOTAL VISÍVEL  ·  ${total.linhas} acordos` });
    for (let c = 2; c <= 4; c++) t.l.celulas.push({ col: c, s: s.total() });
    f.mesclas.push(`${refCelula(1, t.r)}:${refCelula(4, t.r)}`);
    t.l.celulas.push({ col: 5, s: s.total({ formato: BRL, horizontal: 'right' }), num: r2(total.valor), f: sum(5) });
    t.l.celulas.push({ col: 6, s: s.total() });
    t.l.celulas.push({ col: 7, s: s.total({ formato: BRL, horizontal: 'right' }), num: r2(total.comissao), f: sum(7) });
    for (let c = 8; c <= 11; c++) t.l.celulas.push({ col: c, s: s.total() });
    t.l.celulas.push({ col: 12, s: s.total({ formato: BRL, horizontal: 'right' }), num: r2(total.acerto), f: sum(12) });
    t.l.celulas.push({ col: 13, s: s.total({ cor: G.fraco, recuo: 1 }), texto: 'O total segue o filtro (SUBTOTAL)' });
  }

  return {
    xml: f.xml({
      cabecalho: linhaCab,
      filtroAte: ate,
      cor: G.sucesso,
      rodape: `Acordos de quem dobrou · ${rotuloPeriodoPix(d.mes)}`,
    }),
    de,
    ate,
  };
}

// ── Folha 3: Perto de dobrar ────────────────────────────────────────────────

const COLS_QUASE: ColunaFolha[] = [
  { titulo: 'Nome', largura: 30, h: 'left' },
  { titulo: 'Acordos feitos', largura: 11, h: 'center' },
  { titulo: 'Meta de acordos', largura: 11, h: 'center' },
  { titulo: 'Faltam acordos', largura: 11, h: 'center' },
  { titulo: 'Meta de recebimento', largura: 15, h: 'right' },
  { titulo: 'Recebido no mês', largura: 15, h: 'right' },
  { titulo: 'Falta receber', largura: 14, h: 'right' },
  { titulo: '% da meta', largura: 10, h: 'center' },
  { titulo: 'Se dobrar, recebe a mais', largura: 16, h: 'right' },
];

function folhaQuase(d: DadosArquivoPremiacaoPix, estilos: Estilos): string {
  const s = paleta(estilos);
  const f = new Folha(COLS_QUASE);
  f.faixa(26, s.titulo, 'Perto de dobrar');
  f.faixa(18, s.nota, 'Um requisito fechado, ou 70% de um deles. «Se dobrar» é a comissão aprovada de hoje.');
  f.nova(6);
  const cab = f.nova(30);
  COLS_QUASE.forEach((c, i) => cab.l.celulas.push({ col: i + 1, s: s.cab(c.h), texto: c.titulo }));
  if (!d.quase.length) f.faixa(30, s.vazio, 'Ninguém perto de dobrar neste recorte.');
  d.quase.forEach((q, i) => {
    const z = i % 2 === 1;
    const { l } = f.nova(18);
    const ok = (b: boolean) => (b ? G.sucesso : G.texto);
    l.celulas.push({ col: 1, s: s.corpo(z, { negrito: true, recuo: 1 }), texto: q.nome });
    l.celulas.push({ col: 2, s: s.corpo(z, { horizontal: 'center', cor: ok(q.acordosOk) }), num: q.feitos });
    l.celulas.push({ col: 3, s: s.corpo(z, { horizontal: 'center', cor: G.fraco }), num: q.meta });
    l.celulas.push({ col: 4, s: s.corpo(z, { horizontal: 'center' }), num: q.faltamAcordos });
    const din = (col: number, v: number | null, cor: string = G.texto) => (v == null
      ? l.celulas.push({ col, s: s.corpo(z, { horizontal: 'right', cor: G.tenue }), texto: 'sem meta' })
      : l.celulas.push({ col, s: s.corpo(z, { formato: BRL, horizontal: 'right', cor }), num: v }));
    din(5, q.metaDefinida ? q.metaValor : null, G.fraco);
    din(6, q.recebidoMes ?? 0, ok(q.metaOk));
    din(7, q.metaDefinida ? q.faltaMeta : null);
    l.celulas.push({ col: 8, s: s.corpo(z, { horizontal: 'center', formato: PCT }), num: q.pctMeta / 100 });
    din(9, q.comissao, G.primario);
  });
  return f.xml({
    cabecalho: cab.r,
    filtroAte: cab.r + d.quase.length,
    cor: G.alerta,
    rodape: `Perto de dobrar · ${rotuloPeriodoPix(d.mes)}`,
  });
}

// ── Pacote ──────────────────────────────────────────────────────────────────

export function montarPlanilhaPremiacaoPix(d: DadosArquivoPremiacaoPix): Uint8Array<ArrayBuffer> {
  const estilos = new Estilos();
  // A aba Acordos é montada antes: o resumo precisa saber onde estão as linhas.
  const acordos = folhaAcordos(d, estilos);
  const resumo = folhaResumo(d, estilos, { de: acordos.de, ate: acordos.ate });
  return montarPacoteXlsx({
    folhas: [
      { nome: 'Premiação dobrada', xml: resumo },
      { nome: NOME_ABA_ACORDOS, xml: acordos.xml },
      { nome: 'Perto de dobrar', xml: folhaQuase(d, estilos) },
    ],
    estilos,
    titulo: `${TITULO_PREMIACAO_PIX} · ${rotuloPeriodoPix(d.mes)}`,
    geradoEm: d.geradoEm,
  });
}
