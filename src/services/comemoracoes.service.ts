/**
 * comemoracoes.service.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Comemoração de meta — migration 20260731e. Design em
 * `docs/superpowers/specs/2026-07-31-comemoracao-de-meta-design.md`.
 *
 * Regras que NÃO moram aqui, e sim no banco:
 *   • quem pode criar          → `fn_comemoracao_pode_criar` + policies
 *   • para quem a festa vai    → trigger que preenche `setores_alvo`
 *   • um parabéns por pessoa   → PK composta de `comemoracao_parabens`
 */
import { supabase } from '@/lib/supabase';
import type { Json } from '@/lib/database.types';
import { logger } from '@/lib/logger';
import { lerComCache } from '@/lib/cacheCurto';
import type { EfeitoId, SomId } from '@/pages/Comemoracoes/catalogo';
import { validarAgendamento } from '@/pages/Comemoracoes/janela';
import {
  layoutDoJson, layoutParaJson, ehLayoutPadrao, type LayoutComemoracao,
} from '@/pages/Comemoracoes/layout';
import { PREFIXO_MIDIAS, listarMidias } from './comemoracaoMidias.service';
import {
  designDoJson, designParaJson, type DesignCard,
} from '@/components/comemoracao2/design';
import { musicaDoPlayer } from '@/components/comemoracao2/musicasDoPlayer';

// ── Tipos ────────────────────────────────────────────────────────────────────

export interface PessoaComemoracao {
  id:        string;
  nome:      string;
  foto_url:  string | null;
}

/**
 * Para quem a comemoração é.
 *
 * `operadores` — lista de homenageados; explode no setor de cada um.
 * `equipe`     — sem homenageados; explode no setor daquela equipe.
 * `setor`      — sem homenageados; explode na EMPRESA INTEIRA, porque meta de
 *                setor é notícia para todo mundo, não só para o próprio setor.
 */
export type AlvoTipo = 'operadores' | 'equipe' | 'setor';

export interface Comemoracao {
  id:            string;
  empresa_id:    string;
  criado_por:    string | null;
  titulo:        string;
  mensagem:      string | null;
  efeito:        EfeitoId;
  som:           SomId;
  /** Mídia própria (migration 20260731f). NULL = usa o catálogo. */
  gif_midia_id:  string | null;
  som_midia_id:  string | null;
  /** URLs resolvidas pelo service a partir de `comemoracao_midias`. */
  gif_url:       string | null;
  som_url:       string | null;
  /**
   * Segundo em que a música começa. Quanto tempo toca é `duracao_s`, a duração
   * da própria comemoração — o som termina junto com o card.
   */
  som_inicio_s:  number;
  /**
   * Multiplicador do volume para o arquivo de `som_url`. 1 = como veio; a
   * música do player traz o ganho que deixa todas na mesma altura.
   */
  som_ganho:     number;
  layout:        LayoutComemoracao;
  /** Arranjo escolhido (20260801a). Só rótulo — quem manda é `layout`. */
  modelo:        string;
  anim_texto:    string;
  /** Percentual do volume padrão de cada som. 100 = como sempre foi. */
  volume:        number;
  inicia_em:     string;
  duracao_s:     number;
  setores_alvo:  string[];
  /**
   * Recorte por equipe (20260810a). Vazio = vale o setor, como sempre valeu.
   * Quem preenche é o banco; ver `escopo.ts` para o efeito na exibição.
   */
  equipes_alvo:  string[];
  /** "Exibir apenas para a equipe" ligado na montagem. */
  somente_equipe: boolean;
  /** Alvo (20260801a): operadores | equipe | setor. */
  alvo_tipo:     AlvoTipo;
  equipe_id:     string | null;
  setor_id:      string | null;
  /** Meta de setor aparece para a empresa toda, não só para o setor dela. */
  empresa_inteira: boolean;
  cancelada_em:  string | null;
  /** Preenchida ao terminar. Finalizada nunca mais dispara (20260801a). */
  finalizada_em: string | null;
  /**
   * Card da Comemoração 2.0 (20261015120000). null = comemoração da 1.0, que
   * segue desenhada pelo card antigo.
   */
  design:        DesignCard | null;
  criado_em:     string;
  /** Preenchido pelo service a partir de `comemoracao_homenageados`. */
  homenageados:  PessoaComemoracao[];
  autor?:        PessoaComemoracao | null;
}

export const DURACAO_MIN_S = 5;
export const DURACAO_MAX_S = 60;
/** Acima disso o card vira mosaico de fotos ilegível — melhor duas festas. */
export const MAX_HOMENAGEADOS = 12;

export interface NovaComemoracao {
  empresaId:   string;
  criadoPor:   string;
  titulo:      string;
  mensagem:    string | null;
  efeito:      EfeitoId;
  som:         SomId;
  duracaoS:    number;
  operadorIds: string[];
  /** Ausente = agora. */
  iniciaEm?:   string;
  /** Mídia própria. Ausente = catálogo. */
  gifMidiaId?: string | null;
  somMidiaId?: string | null;
  layout?:     LayoutComemoracao;
  /** Arranjo escolhido. Ausente = 'midia_topo'. */
  modelo?:     string;
  /** Entrada do texto. Ausente = 'subir'. */
  animTexto?:  string;
  /** Percentual do volume padrão. Ausente = 100. */
  volume?:     number;
  /** Ausente = 'operadores', o comportamento de sempre. */
  alvoTipo?:   AlvoTipo;
  equipeId?:   string | null;
  setorId?:    string | null;
  /**
   * "Exibir apenas para a equipe" (20260810a). Ausente = false, ou seja, o
   * setor inteiro vê — como era antes.
   */
  somenteEquipe?: boolean;
  /**
   * Em que setores cada homenageado deve ser comemorado — a resposta da
   * pergunta do clone. Ausente para um operador = o banco cai no setor do
   * perfil dele. Ver `pages/Comemoracoes/clones.ts`.
   */
  setoresPorOperador?: Record<string, string[]>;
  /** Card da 2.0. Ausente = comemoração da 1.0. */
  design?: DesignCard;
}

interface Resultado<T = null> {
  ok:    boolean;
  erro:  string | null;
  dados: T | null;
}

/** A migration ainda não rodou? */
function tabelaAusente(erro: { code?: string; message?: string } | null): boolean {
  if (!erro) return false;
  return erro.code === '42P01' || /relation .* does not exist/i.test(erro.message ?? '');
}

/** A tabela existe, mas é da versão anterior — falta a 20260801a. */
function colunaAusente(erro: { code?: string; message?: string } | null): boolean {
  if (!erro) return false;
  // 42703 vem do Postgres; PGRST204 é o PostgREST dizendo que a coluna não
  // está no cache do schema — o caso de um INSERT com coluna nova.
  return erro.code === '42703' || erro.code === 'PGRST204'
    || /column .* does not exist|could not find the .* column/i.test(erro.message ?? '');
}

// ── Leitura ──────────────────────────────────────────────────────────────────

/**
 * Pessoas da empresa, para montar nomes e fotos sem depender de join.
 *
 * Guardadas por 5 min (05/10/2026): a sobreposição relia nomes e fotos da
 * empresa INTEIRA a cada atualização das comemorações — eram ~8 mil leituras
 * por dia de uma lista que muda quando entra gente nova ou alguém troca a foto.
 */
const PESSOAS_VALIDADE_MS = 5 * 60_000;

async function buscarPessoas(empresaId: string): Promise<Map<string, PessoaComemoracao>> {
  return lerComCache(`comemoracoes:pessoas:${empresaId}`, PESSOAS_VALIDADE_MS, async () => {
    const { data, error } = await supabase
      .from('perfis')
      .select('id, nome, foto_url')
      .eq('empresa_id', empresaId);

    if (error) {
      logger.warn('[comemoracoes] erro ao listar pessoas:', error.message);
      return new Map<string, PessoaComemoracao>();
    }
    const mapa = new Map<string, PessoaComemoracao>();
    for (const p of (data ?? []) as PessoaComemoracao[]) mapa.set(p.id, p);
    return mapa;
  }, { guardarSe: m => m.size > 0 });
}

export interface ListaComemoracoes {
  data:     Comemoracao[];
  dbAtiva:  boolean;
  erro:     string | null;
}

/**
 * Comemorações que a RLS deixa este usuário ver.
 *
 * `desdeMs` recorta o passado: a tela não precisa do histórico inteiro, e o
 * overlay só se importa com o que ainda pode estar no ar.
 */
export async function buscarComemoracoes(
  empresaId: string,
  desdeMs = 24 * 3_600_000,
): Promise<ListaComemoracoes> {
  const desde = new Date(Date.now() - desdeMs).toISOString();

  const [{ data, error }, pessoas, midias] = await Promise.all([
    supabase
      .from('comemoracoes')
      .select('*, comemoracao_homenageados(operador_id)')
      .eq('empresa_id', empresaId)
      .gte('inicia_em', desde)
      .order('inicia_em', { ascending: false }),
    buscarPessoas(empresaId),
    // null = migration da fase 2 ainda não aplicada; sem mídia própria, o
    // catálogo cobre tudo e a tela não muda. Guardada por 5 min (09/10/2026:
    // 16 mil leituras em 26 h de uma biblioteca de no máximo 30 arquivos);
    // quem envia, fixa ou exclui descarta na hora — `invalidarMidiasGuardadas`.
    lerComCache(`${PREFIXO_MIDIAS}${empresaId}`, 5 * 60_000, () => listarMidias(empresaId)),
  ]);

  if (error) {
    if (tabelaAusente(error)) {
      return { data: [], dbAtiva: false, erro: null };
    }
    logger.warn('[comemoracoes] erro ao listar:', error.message);
    return { data: [], dbAtiva: true, erro: 'Não foi possível carregar as comemorações.' };
  }

  // As colunas da 20260801a chegam ausentes num banco que ainda não migrou —
  // daí serem opcionais aqui e ganharem padrão no mapa abaixo. A aba continua
  // funcionando como a de ontem em vez de quebrar.
  type Linha = Omit<
    Comemoracao,
    | 'homenageados' | 'autor' | 'layout' | 'gif_url' | 'som_url' | 'som_inicio_s' | 'som_ganho'
    | 'modelo' | 'anim_texto' | 'volume' | 'alvo_tipo' | 'equipe_id' | 'setor_id'
    | 'empresa_inteira' | 'finalizada_em' | 'equipes_alvo' | 'somente_equipe' | 'design'
  > & {
    layout?: unknown;
    design?: unknown;
    modelo?:          string | null;
    anim_texto?:      string | null;
    volume?:          number | null;
    alvo_tipo?:       AlvoTipo | null;
    equipe_id?:       string | null;
    setor_id?:        string | null;
    empresa_inteira?: boolean | null;
    finalizada_em?:   string | null;
    equipes_alvo?:    string[] | null;
    somente_equipe?:  boolean | null;
    comemoracao_homenageados?: { operador_id: string }[] | null;
  };

  const porId = new Map((midias ?? []).map((m) => [m.id, m]));
  const somDe = (id: string | null) => (id ? porId.get(id) ?? null : null);

  const lista = ((data ?? []) as unknown as Linha[]).map((linha) => {
    const som = somDe(linha.som_midia_id);
    const design = designDoJson(linha.design);
    // Música do player: mora no próprio app. Faixa que saiu cai no som do catálogo.
    const doPlayer = musicaDoPlayer(design?.somFaixa);
    return {
      ...linha,
      // O layout vem de uma coluna JSONB: pode ter qualquer coisa dentro, então
      // é saneado antes de chegar à tela.
      layout: layoutDoJson(linha.layout),
      // Também JSONB livre: saneado campo a campo. Ausente = comemoração 1.0.
      design,
      gif_url: linha.gif_midia_id ? porId.get(linha.gif_midia_id)?.url ?? null : null,
      som_url: doPlayer?.url ?? som?.url ?? null,
      som_ganho: doPlayer?.ganho ?? 1,
      // A 2.0 guarda o trecho escolhido para ESTA festa; sem ele, o ponto da música.
      som_inicio_s: Number(design?.somInicioS ?? som?.inicio_s ?? 0),
      modelo:     linha.modelo     ?? 'midia_topo',
      anim_texto: linha.anim_texto ?? 'subir',
      // 100 = volume padrão de cada som. Banco sem a coluna soa como sempre.
      volume:     Number(linha.volume ?? 100),
      alvo_tipo:  linha.alvo_tipo ?? 'operadores',
      equipe_id:  linha.equipe_id ?? null,
      setor_id:   linha.setor_id  ?? null,
      empresa_inteira: linha.empresa_inteira ?? false,
      finalizada_em:   linha.finalizada_em   ?? null,
      // Banco sem a 20260810a não estreita nada: vale o setor, como antes.
      equipes_alvo:    linha.equipes_alvo   ?? [],
      somente_equipe:  linha.somente_equipe ?? false,
      homenageados: (linha.comemoracao_homenageados ?? [])
        .map((h) => pessoas.get(h.operador_id))
        .filter((p): p is PessoaComemoracao => !!p),
      autor: linha.criado_por ? pessoas.get(linha.criado_por) ?? null : null,
    };
  });

  return { data: lista, dbAtiva: true, erro: null };
}

/**
 * Nome da equipe ou do setor festejado, para o convite do parabéns ("A equipe
 * Águias bateu a meta!").
 *
 * Guardado por 30 min: o nome muda quase nunca e cada tela da festa pergunta.
 * Falha em silêncio (null): o convite fica genérico, a festa não para.
 */
export async function buscarNomeDoAlvo(tipo: 'equipe' | 'setor', id: string): Promise<string | null> {
  return lerComCache(`comemoracoes:alvo:${tipo}:${id}`, 30 * 60_000, async () => {
    const { data, error } = await supabase
      .from(tipo === 'equipe' ? 'equipes' : 'setores')
      .select('nome')
      .eq('id', id)
      .maybeSingle();
    if (error) {
      logger.warn('[comemoracoes] erro ao ler nome do alvo:', error.message);
      return null;
    }
    return (data as { nome?: string } | null)?.nome?.trim() || null;
  }, { guardarSe: (nome) => !!nome });
}

/** Onde eu trabalho além do cadastro — ver `buscarMinhasEquipes`. */
export interface MinhasEquipes {
  /** A equipe do perfil mais aquelas em que sou clone. */
  equipes: string[];
  /** Os setores das equipes em que sou clone (sem o setor do cadastro). */
  setoresClone: string[];
}

/**
 * Minhas equipes — a do perfil mais aquelas em que sou clone — e os setores
 * dessas equipes clonadas.
 *
 * As equipes são o que `deveExplodir` cruza com `equipes_alvo` para decidir se
 * a comemoração estreitada aparece na minha tela. Espelha
 * `fn_equipes_do_operador` (20260810a) do lado do navegador.
 *
 * Os setores são a plateia do setor alternativo (30/11/2026): o Marília
 * Digital é feito só de clones (cadastro em Play 5, Play Mix Marília, Play
 * Night), e festa mandada para ele chegava a 1 pessoa em vez de 27. Quem é
 * clone num setor é plateia desse setor — mesma regra da policy
 * `comemoracoes_select` (`fn_meus_setores_plateia`).
 *
 * Falha em silêncio devolvendo só a equipe do perfil: o pior caso é um clone
 * não ver a festa do time em que é clone, e isso é bem melhor que a tela
 * inteira parar por causa de uma tabela auxiliar.
 */
export async function buscarMinhasEquipes(
  usuarioId: string | null,
  equipeDoPerfil: string | null,
): Promise<MinhasEquipes> {
  const proprias = equipeDoPerfil ? [equipeDoPerfil] : [];
  if (!usuarioId) return { equipes: proprias, setoresClone: [] };

  const { data, error } = await supabase
    .from('equipe_operadores_clones')
    .select('equipe_id, equipes(setor_id)')
    .eq('operador_id', usuarioId);

  if (error) {
    logger.warn('[comemoracoes] erro ao listar minhas equipes:', error.message);
    return { equipes: proprias, setoresClone: [] };
  }
  type Linha = { equipe_id: string; equipes: { setor_id: string | null } | null };
  const linhas = (data ?? []) as unknown as Linha[];
  return {
    equipes:      [...new Set([...proprias, ...linhas.map((c) => c.equipe_id)])],
    setoresClone: [...new Set(linhas.map((c) => c.equipes?.setor_id).filter((s): s is string => !!s))],
  };
}

// ── Escrita ──────────────────────────────────────────────────────────────────

export async function criarComemoracao(p: NovaComemoracao): Promise<Resultado<string>> {
  const titulo = p.titulo.trim();
  const alvo   = p.alvoTipo ?? 'operadores';

  if (!titulo) return { ok: false, erro: 'Escreva um título.', dados: null };

  // Equipe e setor dispensam homenageado: quem bateu a meta é o grupo, e
  // listar 40 pessoas no card não diria nada que o nome da equipe já não diga.
  if (alvo === 'equipe' && !p.equipeId) {
    return { ok: false, erro: 'Escolha a equipe.', dados: null };
  }
  if (alvo === 'setor' && !p.setorId) {
    return { ok: false, erro: 'Escolha o setor.', dados: null };
  }
  if (alvo === 'operadores') {
    if (!p.operadorIds.length) {
      return { ok: false, erro: 'Escolha quem vai ser homenageado.', dados: null };
    }
    if (p.operadorIds.length > MAX_HOMENAGEADOS) {
      return { ok: false, erro: `São no máximo ${MAX_HOMENAGEADOS} homenageados por comemoração.`, dados: null };
    }
  }
  if (p.duracaoS < DURACAO_MIN_S || p.duracaoS > DURACAO_MAX_S) {
    return { ok: false, erro: `A duração vai de ${DURACAO_MIN_S} a ${DURACAO_MAX_S} segundos.`, dados: null };
  }
  if (p.iniciaEm) {
    // Validado aqui também, e não só na tela: a data pode chegar de um
    // formulário que ficou aberto meia hora antes do clique.
    const erroData = validarAgendamento(p.iniciaEm, Date.now());
    if (erroData) return { ok: false, erro: erroData, dados: null };
  }

  const { data, error } = await supabase
    .from('comemoracoes')
    .insert({
      empresa_id: p.empresaId,
      criado_por: p.criadoPor,
      titulo,
      mensagem:   p.mensagem?.trim() || null,
      efeito:     p.efeito,
      som:        p.som,
      duracao_s:  p.duracaoS,
      ...(p.iniciaEm ? { inicia_em: p.iniciaEm } : {}),
      // Layout de fábrica não vira JSON no banco: a coluna fica `{}` e a tela
      // cai no padrão, que é o que uma comemoração antiga também faz.
      ...(p.layout && !ehLayoutPadrao(p.layout) ? { layout: layoutParaJson(p.layout) } : {}),
      ...(p.gifMidiaId ? { gif_midia_id: p.gifMidiaId } : {}),
      ...(p.somMidiaId ? { som_midia_id: p.somMidiaId } : {}),
      // Colunas da 20260801a só entram quando fogem do padrão: assim um banco
      // que ainda não migrou continua criando comemoração comum sem erro, e só
      // esbarra na coluna ausente quem usar as novidades.
      ...(p.modelo    && p.modelo    !== 'midia_topo' ? { modelo: p.modelo } : {}),
      ...(p.animTexto && p.animTexto !== 'subir'      ? { anim_texto: p.animTexto } : {}),
      ...(p.volume !== undefined && p.volume !== 100  ? { volume: p.volume } : {}),
      ...(alvo === 'equipe' ? { alvo_tipo: 'equipe', equipe_id: p.equipeId } : {}),
      ...(alvo === 'setor'  ? { alvo_tipo: 'setor',  setor_id:  p.setorId  } : {}),
      // Meta de setor é a empresa inteira por definição: estreitar para uma
      // equipe não faz sentido, e a tela nem oferece.
      ...(p.somenteEquipe && alvo !== 'setor' ? { somente_equipe: true } : {}),
      // Só a 2.0 manda `design`: a 1.0 continua criando sem esbarrar na coluna
      // num banco que ainda não tem a 20261015120000.
      ...(p.design ? { design: designParaJson(p.design) as Json } : {}),
    })
    .select('id')
    .single();

  if (error || !data) {
    if (tabelaAusente(error)) {
      return { ok: false, erro: 'A migration 20260731e ainda não foi aplicada no banco.', dados: null };
    }
    if (colunaAusente(error)) {
      // Qual migration falta depende de QUAL coluna o banco não conhece —
      // mandar sempre para a 20260801a fazia a pessoa aplicar a errada.
      const msg = error?.message ?? '';
      const qual = /design/.test(msg) ? '20261015120000_comemoracoes_2_0'
        : /somente_equipe|equipes_alvo/.test(msg) ? '20260810a' : '20260801a';
      return { ok: false, erro: `A migration ${qual} ainda não foi aplicada no banco.`, dados: null };
    }
    logger.warn('[comemoracoes] erro ao criar:', error?.message);
    return { ok: false, erro: error?.message ?? 'Não foi possível criar a comemoração.', dados: null };
  }

  // Equipe e setor já saíram do INSERT com a plateia resolvida pelo trigger
  // `trg_comemoracao_alvo_direto`. Não há homenageado a gravar.
  if (alvo !== 'operadores') return { ok: true, erro: null, dados: data.id };

  // Os homenageados vão depois, e é o INSERT deles que dispara o trigger de
  // `setores_alvo`. Se esta parte falhar, a comemoração existiria sem plateia —
  // por isso a linha é apagada em vez de ficar órfã.
  const linhas = p.operadorIds.map((operador_id) => ({
    comemoracao_id: data.id,
    operador_id,
    setores_escolhidos: p.setoresPorOperador?.[operador_id] ?? [],
  }));

  let { error: erroHomenageados } = await supabase
    .from('comemoracao_homenageados').insert(linhas);

  // Banco sem a 20260810a não tem `setores_escolhidos`. Repete sem a coluna em
  // vez de apagar a comemoração: sem ela o trigger antigo resolve o clone
  // sozinho, que é exatamente como aquele banco já se comportava.
  if (erroHomenageados && colunaAusente(erroHomenageados)) {
    ({ error: erroHomenageados } = await supabase
      .from('comemoracao_homenageados')
      .insert(linhas.map((l) => ({
        comemoracao_id: l.comemoracao_id, operador_id: l.operador_id,
      }))));
  }

  if (erroHomenageados) {
    logger.warn('[comemoracoes] erro nos homenageados:', erroHomenageados.message);
    await supabase.from('comemoracoes').delete().eq('id', data.id);
    return { ok: false, erro: 'Não foi possível registrar os homenageados.', dados: null };
  }

  return { ok: true, erro: null, dados: data.id };
}

/**
 * Marca a comemoração como finalizada.
 *
 * Chamada pelo cliente que exibiu o card quando a duração acaba. Idempotente e
 * best-effort: falhar aqui não pode atrapalhar quem está trabalhando, e a
 * faxina do pg_cron fecha o que escapar.
 *
 * A trava contra encerrar a festa dos outros mora na RPC: fora da janela
 * qualquer um finaliza, dentro dela só quem criou.
 */
export async function finalizarComemoracao(id: string): Promise<void> {
  const { error } = await supabase.rpc('fn_comemoracao_finalizar', { p_id: id });
  if (error && !tabelaAusente(error) && !funcaoAusente(error)) {
    logger.warn('[comemoracoes] erro ao finalizar:', error.message);
  }
}

/** A RPC da 20260801a ainda não existe neste banco. */
function funcaoAusente(erro: { code?: string; message?: string } | null): boolean {
  if (!erro) return false;
  return erro.code === 'PGRST202' || /could not find the function/i.test(erro.message ?? '');
}

/** Tira da tela de todo mundo. Não apaga: o histórico continua na aba. */
export async function cancelarComemoracao(id: string): Promise<Resultado> {
  const { error } = await supabase
    .from('comemoracoes')
    .update({ cancelada_em: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    logger.warn('[comemoracoes] erro ao cancelar:', error.message);
    return { ok: false, erro: 'Não foi possível cancelar.', dados: null };
  }
  return { ok: true, erro: null, dados: null };
}

// ── Parabéns ─────────────────────────────────────────────────────────────────

export interface ParabensComemoracao {
  comemoracao_id: string;
  usuario_id:     string;
  frase:          string;
  criado_em:      string;
  /** Resolvido pelo service; o realtime não traz join. */
  pessoa?:        PessoaComemoracao | null;
}

/**
 * Registra o parabéns de quem clicou.
 *
 * Um por pessoa, garantido pela PK composta da tabela. Clicar de novo devolve
 * `ok` em vez de erro: para quem clicou não houve falha nenhuma, e o botão já
 * mostra que o parabéns foi dado.
 */
export async function parabenizar(params: {
  comemoracaoId: string;
  usuarioId:     string;
  frase:         string;
}): Promise<Resultado> {
  const { error } = await supabase
    .from('comemoracao_parabens')
    .insert({
      comemoracao_id: params.comemoracaoId,
      usuario_id:     params.usuarioId,
      frase:          params.frase,
    });

  if (error) {
    // 23505 = violação de unicidade, ou seja, já tinha parabenizado.
    if (error.code === '23505') return { ok: true, erro: null, dados: null };
    logger.warn('[comemoracoes] erro ao parabenizar:', error.message);
    return { ok: false, erro: 'Não foi possível registrar o parabéns.', dados: null };
  }
  return { ok: true, erro: null, dados: null };
}

/** Parabéns já dados numa comemoração, com nome e foto de quem deu. */
export async function buscarParabens(
  comemoracaoId: string,
  empresaId: string,
): Promise<ParabensComemoracao[]> {
  const [{ data, error }, pessoas] = await Promise.all([
    supabase
      .from('comemoracao_parabens')
      .select('*')
      .eq('comemoracao_id', comemoracaoId)
      .order('criado_em', { ascending: true }),
    buscarPessoas(empresaId),
  ]);

  if (error) {
    logger.warn('[comemoracoes] erro ao listar parabéns:', error.message);
    return [];
  }
  return ((data ?? []) as ParabensComemoracao[]).map((p) => ({
    ...p,
    pessoa: pessoas.get(p.usuario_id) ?? null,
  }));
}

export async function excluirComemoracao(id: string): Promise<Resultado> {
  const { error } = await supabase.from('comemoracoes').delete().eq('id', id);
  if (error) {
    logger.warn('[comemoracoes] erro ao excluir:', error.message);
    return { ok: false, erro: 'Não foi possível excluir.', dados: null };
  }
  return { ok: true, erro: null, dados: null };
}
