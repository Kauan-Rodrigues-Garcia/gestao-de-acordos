/**
 * calendarioSetor.ts — as regras da aba Calendário, sem tela e sem banco.
 *
 * Tudo aqui é função pura sobre datas 'yyyy-MM-dd'. As datas nunca passam por
 * `new Date(iso)` sozinho — meia-noite UTC é 21h do dia anterior em São Paulo —
 * e sim por `new Date(ano, mes - 1, dia)`, que é meia-noite local.
 *
 * ## O dia útil não é decidido aqui
 *
 * `ehDiaUtil` chega pronto de quem chama: na cobrança é segunda a sexta menos
 * os feriados das Metas (`metas_config_mes`); no Comercial, a regra de
 * `vendasCalendario`. O calendário MOSTRA o dia útil que a meta conta — nunca
 * um terceiro. O feriado também: o dia só fica de feriado se está nas Metas
 * (`feriadosDoMes`).
 */
import { diasNoMes } from '@/lib/mesReferencia';
import { feriadosNacionais } from '@/lib/feriadosNacionais';
import { feriasDoMes } from '@/lib/diasUteisDoSetor';

// ── Os tipos de evento ───────────────────────────────────────────────────────

/** Espelho do CHECK `calendario_eventos_tipo` (migration 20261006170000). */
export const TIPOS_EVENTO = [
  'banco_horas', 'feriado', 'aniversario', 'evento', 'aviso', 'folga', 'horario',
] as const;
export type TipoEvento = typeof TIPOS_EVENTO[number];

export interface InfoTipo {
  rotulo: string;
  /**
   * Cor do tipo. `null` = a cor do TEMA do mês: o banco de horas é o que mais
   * aparece, e é ele que veste a cor da campanha (o rosa do Outubro Rosa).
   */
  cor: string | null;
}

export const INFO_TIPO: Record<TipoEvento, InfoTipo> = {
  banco_horas: { rotulo: 'Banco de horas',   cor: null },
  feriado:     { rotulo: 'Feriado',          cor: '#DC2626' },
  aniversario: { rotulo: 'Aniversário',      cor: '#D97706' },
  evento:      { rotulo: 'Evento',           cor: '#2563EB' },
  aviso:       { rotulo: 'Aviso',            cor: '#7C3AED' },
  folga:       { rotulo: 'Folga / recesso',  cor: '#0D9488' },
  horario:     { rotulo: 'Horário especial', cor: '#EA580C' },
};

export function ehTipoEvento(v: unknown): v is TipoEvento {
  return typeof v === 'string' && (TIPOS_EVENTO as readonly string[]).includes(v);
}

// ── Os modelos (atalhos de preenchimento) ────────────────────────────────────

/** Que dias um modelo sugere quando aplicado em lote. */
export type RegraDias =
  | { tipo: 'semana'; dia: number }   // 0 = domingo … 6 = sábado
  | { tipo: 'dias_uteis' }
  | { tipo: 'fins_de_semana' }
  | { tipo: 'todos' };

export interface ModeloEvento {
  id: string;
  rotulo: string;
  tipo: TipoEvento;
  titulo: string;
  detalhe?: string;
  destaque?: boolean;
}

/**
 * Os modelos do dia a dia, tirados dos calendários que a liderança já monta à
 * mão (o do Outubro Rosa e o de horário por dia). O modelo só PREENCHE o
 * formulário — título e detalhe continuam editáveis.
 *
 * Um modelo só de banco de horas (08/10/2026): o horário — uma hora, das 08:30
 * às 12:00, até às 19:00 — se configura depois de escolher, em vez de um
 * modelo para cada. Feriado não tem modelo: vem das Metas (`feriadosDoMes`).
 */
export const MODELOS: readonly ModeloEvento[] = [
  { id: 'banco_horas', rotulo: 'Banco de horas',   tipo: 'banco_horas', titulo: 'Banco de horas' },
  { id: 'ate_bater',   rotulo: 'Até bater a meta', tipo: 'horario',     titulo: 'Até bater a meta', destaque: true },
  { id: 'aniversario', rotulo: 'Aniversário',      tipo: 'aniversario', titulo: 'Aniversário' },
  { id: 'reuniao',     rotulo: 'Reunião do setor', tipo: 'evento',      titulo: 'Reunião do setor' },
  { id: 'treinamento', rotulo: 'Treinamento',      tipo: 'evento',      titulo: 'Treinamento' },
  { id: 'campanha',    rotulo: 'Campanha / ação',  tipo: 'evento',      titulo: 'Campanha' },
  { id: 'aviso',       rotulo: 'Aviso',            tipo: 'aviso',       titulo: 'Aviso' },
];

/**
 * Os tipos que se lançam à mão. O feriado fica de fora: quem diz se a
 * operação para é a aba Metas. Os feriados lançados antes disso continuam no
 * banco e aparecem como evento, mas não pintam mais o dia.
 */
export const TIPOS_LANCAVEIS: readonly TipoEvento[] = TIPOS_EVENTO.filter(t => t !== 'feriado');

// ── O horário do banco de horas ──────────────────────────────────────────────

/**
 * Como a liderança escreve o banco de horas: quanto tempo («01 hora»), de que
 * horas a que horas («08:30 às 12:00») ou até quando («até às 19:00»). Vira o
 * `detalhe` do evento — o mesmo texto que já se lia na casa do dia.
 * `livre` é o texto que não segue nenhum dos três, escrito à mão.
 */
export type HorarioBanco =
  | { modo: 'duracao'; minutos: number }
  | { modo: 'intervalo'; de: string; ate: string }
  | { modo: 'ate'; ate: string }
  | { modo: 'livre'; texto: string };

export const HORARIO_BANCO_PADRAO: HorarioBanco = { modo: 'duracao', minutos: 60 };

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function textoDoBanco(h: HorarioBanco): string {
  switch (h.modo) {
    case 'duracao': {
      const horas = Math.floor(h.minutos / 60);
      const min = h.minutos % 60;
      if (horas === 0) return `${min} minutos`;
      const hh = String(horas).padStart(2, '0');
      return min === 0 ? `${hh} ${horas === 1 ? 'hora' : 'horas'}` : `${hh}h${String(min).padStart(2, '0')}`;
    }
    case 'intervalo': return `${h.de} às ${h.ate}`;
    case 'ate':       return `até às ${h.ate}`;
    case 'livre':     return h.texto.trim();
  }
}

/** O texto gravado de volta no formulário. O que não se reconhece fica `livre`. */
export function lerHorarioBanco(detalhe: string | null | undefined): HorarioBanco {
  const t = (detalhe ?? '').trim();
  if (!t) return HORARIO_BANCO_PADRAO;
  let m = /^(\d{1,2}) horas?$/i.exec(t);
  if (m) return { modo: 'duracao', minutos: Number(m[1]) * 60 };
  m = /^(\d{1,2})h(\d{2})$/i.exec(t);
  if (m) return { modo: 'duracao', minutos: Number(m[1]) * 60 + Number(m[2]) };
  m = /^(\d{1,3}) minutos$/i.exec(t);
  if (m) return { modo: 'duracao', minutos: Number(m[1]) };
  m = /^(\d{2}:\d{2}) às (\d{2}:\d{2})$/i.exec(t);
  if (m) return { modo: 'intervalo', de: m[1], ate: m[2] };
  m = /^até às (\d{2}:\d{2})$/i.exec(t);
  if (m) return { modo: 'ate', ate: m[1] };
  return { modo: 'livre', texto: t };
}

/** O que falta no horário (`null` = pronto). */
export function faltaNoHorarioBanco(h: HorarioBanco): string | null {
  switch (h.modo) {
    case 'duracao':   return h.minutos > 0 ? null : 'Escolha quanto tempo de banco de horas.';
    case 'intervalo':
      if (!HORA.test(h.de) || !HORA.test(h.ate)) return 'Preencha o horário de início e de fim do banco de horas.';
      return h.de < h.ate ? null : 'O fim do banco de horas precisa ser depois do início.';
    case 'ate':       return HORA.test(h.ate) ? null : 'Preencha até que horas vai o banco de horas.';
    case 'livre':     return h.texto.trim() ? null : 'Escreva o horário do banco de horas.';
  }
}

// ── Os temas do mês ──────────────────────────────────────────────────────────

/** O desenho do tema na capa do gibi (`gibi/desenhos.tsx`). */
export type MotivoTema =
  | 'calendario' | 'fala' | 'mascara' | 'tulipa' | 'quebra_cabeca' | 'semaforo' | 'fogueira'
  | 'laco' | 'bigode' | 'arvore' | 'abobora' | 'estrela' | 'coracao' | 'taca' | 'ovo'
  | 'floco' | 'gravata' | 'flor' | 'balao' | 'etiqueta' | 'bolo';

/**
 * As cores do gibi (`lib/calendarioGibi.ts`). `ac` é o acento, `ac2` a cor do
 * «hoje» e das etiquetas, `ol` o contorno; o resto é papel, tinta e linha.
 */
export interface PaletaGibi {
  ac: string; ac2: string; soft: string; paper: string; surf: string;
  ink: string; muted: string; line: string; ol: string; onac: string; onac2: string;
}

export interface TemaCalendario {
  id: string;
  nome: string;
  /** Cor da campanha. `null` = o destaque do app (tema Padrão). */
  acento: string | null;
  /** A segunda cor do gibi: o «hoje», as etiquetas dos quadros. */
  acento2: string;
  emoji: string;
  motivo: MotivoTema;
  /** Título e frase sugeridos quando a capa ainda está em branco. */
  titulo: string;
  frase: string;
  /** O mês em que este tema entra sozinho no «Automático». Sem mês = data comemorativa, só escolhendo. */
  mes?: number;
  /** Cores do gibi acertadas à mão, por cima das que saem do acento. */
  paleta?: Partial<PaletaGibi>;
  /** O escuro próprio do tema (o Halloween nasce escuro). */
  paletaEscura?: Partial<PaletaGibi>;
}

/*
 * As campanhas do mês (com `mes`) entram sozinhas no «Automático». As datas
 * comemorativas (sem `mes`) só valem quando alguém escolhe — Páscoa, Dia das
 * Mães, Halloween… —, para o mês continuar com a campanha dele por padrão.
 *
 * As paletas à mão são as do «Estúdio do Calendário» (o artefato de referência
 * do gibi); os outros temas tiram as cores do acento.
 */
export const TEMAS: readonly TemaCalendario[] = [
  { id: 'padrao',           nome: 'Padrão',           acento: null,      acento2: '#FACC15', emoji: '📅', motivo: 'calendario',    titulo: '',                 frase: '' },
  { id: 'janeiro_branco',   nome: 'Janeiro Branco',   acento: '#64748B', acento2: '#7DD3FC', emoji: '🤍', motivo: 'fala',          titulo: 'Janeiro Branco',   frase: 'Cuidar da mente também é cuidar da saúde.', mes: 1 },
  { id: 'carnaval',         nome: 'Carnaval',         acento: '#A855F7', acento2: '#FACC15', emoji: '🎉', motivo: 'mascara',       titulo: 'Carnaval',         frase: 'Folia com responsabilidade!', mes: 2 },
  { id: 'marco_mulheres',   nome: 'Mês das Mulheres', acento: '#C026D3', acento2: '#FDE047', emoji: '🌷', motivo: 'tulipa',        titulo: 'Mês das Mulheres', frase: 'Respeito e igualdade todos os dias.', mes: 3 },
  { id: 'abril_azul',       nome: 'Abril Azul',       acento: '#0EA5E9', acento2: '#FACC15', emoji: '🧩', motivo: 'quebra_cabeca', titulo: 'Abril Azul',       frase: 'Conscientização sobre o autismo.', mes: 4 },
  { id: 'maio_amarelo',     nome: 'Maio Amarelo',     acento: '#CA8A04', acento2: '#22C55E', emoji: '🚦', motivo: 'semaforo',      titulo: 'Maio Amarelo',     frase: 'No trânsito, escolha a vida.', mes: 5 },
  { id: 'junino',           nome: 'Arraiá',           acento: '#EA580C', acento2: '#FACC15', emoji: '🌽', motivo: 'fogueira',      titulo: 'Arraiá do setor',  frase: 'Olha a meta! É mentira… é verdade!', mes: 6 },
  { id: 'agosto_lilas',     nome: 'Agosto Lilás',     acento: '#8B5CF6', acento2: '#FACC15', emoji: '💜', motivo: 'laco',          titulo: 'Agosto Lilás',     frase: 'Pelo fim da violência contra a mulher.', mes: 8 },
  {
    id: 'setembro_amarelo', nome: 'Setembro Amarelo', acento: '#F59E0B', acento2: '#F97316', emoji: '💛', motivo: 'laco',
    titulo: 'Setembro Amarelo', frase: 'Falar é a melhor solução.', mes: 9,
    paleta: { ac: '#F5B70A', ac2: '#F97316', soft: '#FFF0BF', paper: '#FFFAE8', surf: '#FFFFFF', ink: '#2A1F00', muted: '#7A6A3D', line: '#ECE1BC', ol: '#2A1F00', onac: '#2A1F00', onac2: '#2A1F00' },
  },
  {
    id: 'outubro_rosa', nome: 'Outubro Rosa', acento: '#EC4899', acento2: '#FACC15', emoji: '🎀', motivo: 'laco',
    titulo: 'Outubro Rosa', frase: 'Prevenção é o melhor caminho!', mes: 10,
    paleta: { ac: '#EC4899', ac2: '#FACC15', soft: '#FDE2EF', paper: '#FFF5FA', surf: '#FFFFFF', ink: '#3A0A22', muted: '#85566E', line: '#F1D5E3', ol: '#2B0718', onac: '#FFFFFF', onac2: '#2B0718' },
  },
  {
    id: 'novembro_azul', nome: 'Novembro Azul', acento: '#2563EB', acento2: '#FACC15', emoji: '💙', motivo: 'bigode',
    titulo: 'Novembro Azul', frase: 'Prevenção também é coisa de homem.', mes: 11,
    paleta: { ac: '#2563EB', ac2: '#FACC15', soft: '#DCE7FF', paper: '#F2F6FF', surf: '#FFFFFF', ink: '#0B1A3A', muted: '#55678C', line: '#D5DEEF', ol: '#0B1A3A', onac: '#FFFFFF', onac2: '#0B1A3A' },
  },
  {
    id: 'natal', nome: 'Natal', acento: '#DC2626', acento2: '#15803D', emoji: '🎄', motivo: 'arvore',
    titulo: 'Boas festas', frase: 'Que venha um ano novo de metas batidas!', mes: 12,
    paleta: { ac: '#D62828', ac2: '#15803D', soft: '#FCE3E3', paper: '#FFF8F1', surf: '#FFFFFF', ink: '#2B0D0D', muted: '#7D5B55', line: '#EED9D2', ol: '#2B0D0D', onac: '#FFFFFF', onac2: '#FFFFFF' },
  },

  // ── Datas comemorativas: só escolhendo ──
  { id: 'ano_novo',         nome: 'Ano Novo',         acento: '#CA8A04', acento2: '#A855F7', emoji: '🥂', motivo: 'taca',          titulo: 'Feliz Ano Novo',       frase: 'Ano novo, metas novas. Bora começar com tudo!' },
  { id: 'pascoa',           nome: 'Páscoa',           acento: '#8B4513', acento2: '#F9A8D4', emoji: '🐰', motivo: 'ovo',           titulo: 'Feliz Páscoa',         frase: 'Que a meta venha recheada de chocolate!' },
  { id: 'dia_das_maes',     nome: 'Dia das Mães',     acento: '#E11D48', acento2: '#FDE68A', emoji: '💐', motivo: 'coracao',       titulo: 'Mês das Mães',         frase: 'Para quem ensinou a nunca desistir.' },
  { id: 'inverno',          nome: 'Inverno',          acento: '#0891B2', acento2: '#FBBF24', emoji: '❄️', motivo: 'floco',         titulo: 'Inverno no setor',     frase: 'Lá fora faz frio, aqui a meta esquenta!' },
  { id: 'dia_dos_pais',     nome: 'Dia dos Pais',     acento: '#334155', acento2: '#F59E0B', emoji: '👔', motivo: 'gravata',       titulo: 'Mês dos Pais',         frase: 'Exemplo de garra todo dia.' },
  { id: 'primavera',        nome: 'Primavera',        acento: '#65A30D', acento2: '#F472B6', emoji: '🌸', motivo: 'flor',          titulo: 'Chegou a primavera',   frase: 'Tempo de florescer resultados.' },
  { id: 'dia_das_criancas', nome: 'Dia das Crianças', acento: '#F43F5E', acento2: '#FACC15', emoji: '🎈', motivo: 'balao',         titulo: 'Dia das Crianças',     frase: 'Bater meta também é brincadeira de gente grande!' },
  {
    id: 'halloween', nome: 'Halloween', acento: '#F97316', acento2: '#65A30D', emoji: '🎃', motivo: 'abobora',
    titulo: 'Mês do Terror', frase: 'Meta batida não assusta ninguém.',
    paleta: { ac: '#F97316', ac2: '#65A30D', soft: '#FFE4CC', paper: '#FFF6EC', surf: '#FFFFFF', ink: '#2A1606', muted: '#8A6A55', line: '#F0DCC8', ol: '#2A1606', onac: '#1A0E00', onac2: '#FFFFFF' },
    paletaEscura: { ac: '#F97316', ac2: '#A3E635', soft: '#33223F', paper: '#140F1C', surf: '#211830', ink: '#F6EBDD', muted: '#B3A3C4', line: '#3A2D4C', ol: '#05030A', onac: '#1A0E00', onac2: '#14210A' },
  },
  {
    id: 'black_friday', nome: 'Black Friday', acento: '#27272A', acento2: '#FACC15', emoji: '🏷️', motivo: 'etiqueta',
    titulo: 'Black Friday', frase: 'Oferta boa é a que vira acordo.',
    // No escuro, o preto sumiria no fundo: o amarelo vira o acento.
    paletaEscura: { ac: '#FACC15', ac2: '#F97316', soft: '#3A3410', onac: '#1A1A1A', onac2: '#1A1A1A' },
  },
  { id: 'aniversario',      nome: 'Aniversário da empresa', acento: '#7C3AED', acento2: '#FACC15', emoji: '🎂', motivo: 'bolo', titulo: 'É festa na firma!',    frase: 'Mais um ano de história, e a gente fazendo parte.' },];

export const TEMA_AUTOMATICO = 'automatico';

/**
 * O tema de cor livre: a cor vai no próprio id (`cor_0d9488`), que cabe no
 * CHECK da coluna (`^[a-z0-9_]{1,40}$`). Tema novo não pede migration.
 */
export const PREFIXO_COR_LIVRE = 'cor_';

export function idDaCorLivre(hex: string): string {
  return PREFIXO_COR_LIVRE + hex.replace('#', '').toLowerCase();
}

/** A cor de um id de cor livre, ou `null` se não for um. */
export function corDoIdLivre(id: string | null | undefined): string | null {
  const m = /^cor_([0-9a-f]{6})$/.exec(id ?? '');
  return m ? `#${m[1].toUpperCase()}` : null;
}

/**
 * O texto que se lê em cima da cor cheia: branco no rosa e no azul, quase preto
 * no amarelo. Pela luminância relativa (WCAG), com o corte onde os dois
 * contrastes se igualam.
 */
export function textoSobreCor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#FFFFFF';
  const canal = (i: number) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
  return l > 0.179 ? '#1A1A1A' : '#FFFFFF';
}

/**
 * A cor do dia em destaque: o acento 18% mais escuro, como o rosa fechado das
 * casas fortes do modelo do Outubro Rosa. Escurecer mantém o texto branco
 * legível nas cores médias (rosa, azul) sem mudar a matiz.
 */
export function corForte(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const escuro = (i: number) =>
    Math.round(parseInt(m[1].slice(i, i + 2), 16) * 0.82).toString(16).padStart(2, '0');
  return `#${escuro(0)}${escuro(2)}${escuro(4)}`.toUpperCase();
}

/**
 * O tema que vale. «Automático» (o padrão de mês sem capa) escolhe a campanha
 * do mês — Outubro Rosa em outubro —, e cai no Padrão em mês sem campanha.
 */
export function temaEfetivo(id: string | null | undefined, mes: number): TemaCalendario {
  const padrao = TEMAS[0];
  if (!id || id === TEMA_AUTOMATICO) return TEMAS.find(t => t.mes === mes) ?? padrao;
  const livre = corDoIdLivre(id);
  if (livre) {
    return {
      id, nome: 'Cor livre', acento: livre, acento2: '#FACC15', emoji: '⭐',
      motivo: 'estrela', titulo: '', frase: '',
    };
  }
  return TEMAS.find(t => t.id === id) ?? padrao;
}

// ── Datas ────────────────────────────────────────────────────────────────────

export function isoDoDia(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** 0 = domingo … 6 = sábado. */
export function diaDaSemana(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/** Todos os dias do mês 'yyyy-MM', em ISO. */
export function diasDoMes(mes: string): string[] {
  const [ano, m] = mes.split('-').map(Number);
  const total = diasNoMes(mes);
  return Array.from({ length: total }, (_, i) => isoDoDia(ano, m, i + 1));
}

/**
 * A grade do mês em semanas de domingo a sábado. `null` são as casas de fora
 * do mês, antes do dia 1 e depois do último.
 */
export function semanasDoMes(mes: string): (string | null)[][] {
  const dias = diasDoMes(mes);
  const casas: (string | null)[] = [
    ...Array<null>(diaDaSemana(dias[0])).fill(null),
    ...dias,
  ];
  while (casas.length % 7 !== 0) casas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < casas.length; i += 7) semanas.push(casas.slice(i, i + 7));
  return semanas;
}

/** Os dias do mês que a regra escolhe. */
export function diasDaRegra(
  mes: string, regra: RegraDias, ehDiaUtil: (iso: string) => boolean,
): string[] {
  return diasDoMes(mes).filter(iso => {
    const dow = diaDaSemana(iso);
    switch (regra.tipo) {
      case 'semana':         return dow === regra.dia;
      case 'dias_uteis':     return ehDiaUtil(iso);
      case 'fins_de_semana': return dow === 0 || dow === 6;
      case 'todos':          return true;
    }
  });
}

// ── O mês montado ────────────────────────────────────────────────────────────

export interface EventoCalendario {
  id: string;
  dia: string;
  tipo: TipoEvento;
  titulo: string;
  detalhe: string | null;
  destaque: boolean;
  pessoa_id: string | null;
  pessoa_nome: string | null;
  pessoa_foto: string | null;
  /**
   * O aniversariante é da diretoria (20261104160000): ganha destaque grande e
   * aparece no calendário de todo setor. Ausente em banco antigo = não.
   */
  pessoa_diretoria?: boolean;
  /** Veio do calendário de outro setor (o aniversário da diretoria). Não se edita daqui. */
  de_outro_setor?: boolean;
  /** O setor que lançou, quando `de_outro_setor`. */
  setor_origem?: string | null;
}

/** Os eventos agrupados por dia, na ordem em que chegaram. */
export function eventosPorDia(eventos: readonly EventoCalendario[]): Map<string, EventoCalendario[]> {
  const mapa = new Map<string, EventoCalendario[]>();
  for (const e of eventos) {
    const lista = mapa.get(e.dia);
    if (lista) lista.push(e); else mapa.set(e.dia, [e]);
  }
  return mapa;
}

/**
 * O feriado de um dia, como o calendário mostra.
 *
 * `folga` vem das Metas: o dia está nos feriados que a meta desconta, e a
 * operação não trabalha. Feriado nacional que as Metas NÃO têm é dia de
 * trabalho — tem feriado em que a operação trabalha, e é lá que se decide —:
 * aparece só com o nome e «expediente normal».
 */
export interface FeriadoDoDia {
  nome: string;
  folga: boolean;
  /**
   * O dia é das férias do fim do mês (02/12/2026), e não um feriado: o bloco
   * de dias sem trabalho que as Metas puseram depois do último dia de trabalho
   * (`feriasDoMes`). Sai como «Férias coletivas», não como «Feriado».
   */
  ferias?: boolean;
}

function ehDomingo(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 0;
}

export function feriadosDoMes(mes: string, feriadosOficiais: readonly string[]): Map<string, FeriadoDoDia> {
  const ano = Number(mes.slice(0, 4));
  const nacionais = new Map(feriadosNacionais(ano).map(f => [f.dia, f.nome]));
  const oficiais = new Set(feriadosOficiais);
  const ferias = feriasDoMes(ano, Number(mes.slice(5, 7)), feriadosOficiais);
  const mapa = new Map<string, FeriadoDoDia>();
  for (const iso of diasDoMes(mes)) {
    const nome = nacionais.get(iso);
    if (oficiais.has(iso) && !nome && ferias && iso >= ferias.feriasDesde) {
      mapa.set(iso, { nome: 'Férias coletivas', folga: true, ferias: true });
    } else if (oficiais.has(iso)) mapa.set(iso, { nome: nome ?? 'Feriado', folga: true });
    // Feriado no domingo nunca é expediente: domingo já não se trabalha.
    else if (nome) mapa.set(iso, { nome, folga: ehDomingo(iso) });
  }
  return mapa;
}

export interface ResumoDoMes {
  diasNoMes: number;
  diasUteis: number;
  /** Dias úteis de hoje (inclusive) em diante. `null` fora do mês corrente. */
  diasUteisRestantes: number | null;
  /** Feriados em que a operação não trabalha: os das Metas, e só eles. */
  feriados: number;
  diasComBancoDeHoras: number;
  aniversariantes: number;
}

export function resumoDoMes(
  mes: string,
  eventos: readonly EventoCalendario[],
  ehDiaUtil: (iso: string) => boolean,
  feriadosOficiais: readonly string[],
  hojeISO: string,
): ResumoDoMes {
  const dias = diasDoMes(mes);
  const uteis = dias.filter(ehDiaUtil);
  const doMes = new Set(dias);
  const feriados = new Set(feriadosOficiais.filter(d => doMes.has(d)));
  const comBanco = new Set<string>();
  const aniversariantes = new Set<string>();
  for (const e of eventos) {
    if (e.tipo === 'banco_horas') comBanco.add(e.dia);
    if (e.tipo === 'aniversario') aniversariantes.add(e.pessoa_id ?? `${e.titulo}|${e.dia}`);
  }
  const ehMesCorrente = hojeISO.slice(0, 7) === mes;
  return {
    diasNoMes: dias.length,
    diasUteis: uteis.length,
    diasUteisRestantes: ehMesCorrente ? uteis.filter(d => d >= hojeISO).length : null,
    feriados: feriados.size,
    diasComBancoDeHoras: comBanco.size,
    aniversariantes: aniversariantes.size,
  };
}

/**
 * Os próximos eventos a partir de hoje (no mês corrente) ou do dia 1 (nos
 * outros), para a agenda — é por ela que o operador lê o mês no celular.
 */
export function proximosEventos(
  mes: string, eventos: readonly EventoCalendario[], hojeISO: string,
): EventoCalendario[] {
  const desde = hojeISO.slice(0, 7) === mes ? hojeISO : `${mes}-01`;
  return eventos.filter(e => e.dia >= desde);
}

/** Um dia da agenda «Próximos dias»: tudo o que há nele, junto. */
export interface DiaDaAgenda {
  dia: string;
  feriado: FeriadoDoDia | null;
  eventos: EventoCalendario[];
}

export interface AgendaDosDias {
  dias: DiaDaAgenda[];
  /** Dias com coisa marcada que ficaram de fora da lista. */
  ocultos: number;
  /** O primeiro deles — o rodapé leva até ele. */
  proximoOculto: string | null;
}

/**
 * A agenda do lado, agrupada por DIA (04/11/2026).
 *
 * Até então era um evento por linha, seis no máximo: o dia com reunião,
 * treinamento e aniversário gastava três linhas repetindo a data, e o banco de
 * horas nem entrava — quem olhava via uma coisa por dia quando havia várias.
 *
 * Agora são os `quantosDias` próximos dias com algo marcado (três, a pedido),
 * cada um com TUDO o que tem: feriado, banco de horas, aniversário, evento,
 * aviso. Os outros dias ficam para a grade, e o rodapé leva ao próximo deles.
 */
export function agendaPorDia(
  eventos: readonly EventoCalendario[],
  feriados: ReadonlyMap<string, FeriadoDoDia>,
  desde: string,
  { quantosDias = 3 }: { quantosDias?: number } = {},
): AgendaDosDias {
  const porDia = new Map<string, DiaDaAgenda>();
  const doDia = (dia: string) => {
    let d = porDia.get(dia);
    if (!d) { d = { dia, feriado: null, eventos: [] }; porDia.set(dia, d); }
    return d;
  };
  for (const [dia, f] of feriados) if (dia >= desde) doDia(dia).feriado = f;
  for (const e of eventos) if (e.dia >= desde) doDia(e.dia).eventos.push(e);

  const todos = [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  const dias = todos.slice(0, quantosDias);
  const ocultos = todos.length - dias.length;
  return { dias, ocultos, proximoOculto: ocultos > 0 ? todos[dias.length].dia : null };
}

// ── Textos ───────────────────────────────────────────────────────────────────

const SEMANA_LONGA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const SEMANA_CURTA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** «Sexta-feira, 16 de outubro». */
export function rotuloDoDia(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  const semana = SEMANA_LONGA[diaDaSemana(iso)];
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${d} de ${MESES[m - 1]}`;
}

/** «Outubro de 2026». */
export function rotuloDoMesLongo(mes: string): string {
  const [ano, m] = mes.split('-').map(Number);
  const nome = MESES[m - 1];
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`;
}
