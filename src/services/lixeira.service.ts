/**
 * src/services/lixeira.service.ts
 * ─────────────────────────────────────────────────────────────────────────
 * Serviço de Lixeira — armazena acordos excluídos (manual ou por transferência de NR)
 * na tabela `lixeira_acordos` por um período de retenção (padrão 3 dias).
 *
 * SQL para criar a tabela no Supabase (executar uma vez):
 * ───────────────────────────────────────────────────────
 * CREATE TABLE IF NOT EXISTS public.lixeira_acordos (
 *   id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 *   acordo_id       UUID NOT NULL,
 *   empresa_id      UUID,
 *   operador_id     UUID,
 *   operador_nome   TEXT,
 *   nome_cliente    TEXT,
 *   nr_cliente      TEXT,
 *   valor           NUMERIC,
 *   vencimento      DATE,
 *   tipo            TEXT,
 *   status          TEXT,
 *   observacoes     TEXT,
 *   instituicao     TEXT,
 *   dados_completos JSONB,          -- snapshot completo do acordo
 *   motivo          TEXT,           -- 'exclusao_manual' | 'transferencia_nr'
 *   autorizado_por_id   UUID,       -- ID do líder/admin que autorizou (se transferência)
 *   autorizado_por_nome TEXT,       -- nome do líder/admin
 *   transferido_para_id   UUID,     -- novo operador (se transferência)
 *   transferido_para_nome TEXT,     -- nome do novo operador
 *   excluido_em     TIMESTAMPTZ DEFAULT NOW(),
 *   expira_em       TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '3 days')
 * );
 * CREATE INDEX IF NOT EXISTS idx_lixeira_empresa ON public.lixeira_acordos(empresa_id);
 * CREATE INDEX IF NOT EXISTS idx_lixeira_operador ON public.lixeira_acordos(operador_id);
 * CREATE INDEX IF NOT EXISTS idx_lixeira_nr ON public.lixeira_acordos(nr_cliente);
 * -- RLS: habilitar e criar políticas conforme necessário
 * ALTER TABLE public.lixeira_acordos ENABLE ROW LEVEL SECURITY;
 * CREATE POLICY "lixeira_select" ON public.lixeira_acordos FOR SELECT USING (true);
 * CREATE POLICY "lixeira_insert" ON public.lixeira_acordos FOR INSERT WITH CHECK (true);
 */

import { supabase, Acordo, LixeiraAcordo, MotivoLixeira } from '@/lib/supabase';
import { rpcSemTipo } from '@/lib/supabaseSemTipo';

// LixeiraAcordo e MotivoLixeira sao definidos em @/lib/supabase.
// Re-exportados aqui para compatibilidade.
export type { LixeiraAcordo, MotivoLixeira };


export interface EnviarLixeiraParams {
  acordo: Acordo;
  motivo: MotivoLixeira;
  operadorNome?: string;
  autorizadoPorId?: string;
  autorizadoPorNome?: string;
  transferidoParaId?: string;
  transferidoParaNome?: string;
}

/** Envia um acordo para a lixeira (snapshot completo) */
export async function enviarParaLixeira(params: EnviarParaLixeiraParams): Promise<{ ok: boolean; error?: string }> {
  const { acordo, motivo, operadorNome, autorizadoPorId, autorizadoPorNome, transferidoParaId, transferidoParaNome } = params;

  const payload = {
    acordo_id: acordo.id,
    empresa_id: acordo.empresa_id ?? null,
    operador_id: acordo.operador_id ?? null,
    operador_nome: operadorNome ?? null,
    nome_cliente: acordo.nome_cliente ?? null,
    nr_cliente: acordo.nr_cliente ?? null,
    valor: acordo.valor ?? null,
    vencimento: acordo.vencimento ?? null,
    tipo: acordo.tipo ?? null,
    status: acordo.status ?? null,
    observacoes: acordo.observacoes ?? null,
    instituicao: acordo.instituicao ?? null,
    dados_completos: acordo as unknown as Record<string, unknown>,
    motivo,
    autorizado_por_id: autorizadoPorId ?? null,
    autorizado_por_nome: autorizadoPorNome ?? null,
    transferido_para_id: transferidoParaId ?? null,
    transferido_para_nome: transferidoParaNome ?? null,
  };

  // dados_completos é Record<string, unknown> (snapshot dinâmico) — não bate
  // estruturalmente com o tipo Json gerado; mesmo padrão de restaurarItemLixeira acima.
  const { error } = await supabase.from('lixeira_acordos').insert(payload as never);

  if (error) {
    console.warn('[lixeira.service] enviarParaLixeira error:', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Busca itens da lixeira de uma empresa.
 *
 * - Perfis Elite+ (líder, gerencia, diretoria, administrador, super_admin): passar só `empresaId`
 *   retorna todos os itens da empresa.
 * - Perfis Operador: passar `operadorId` (= perfil.id) para restringir à lixeira pessoal
 *   do próprio operador.
 *
 * Aceita tanto a assinatura nova `(empresaId, { operadorId?, limit? })` quanto a
 * antiga `(empresaId, limit?)` para retrocompatibilidade.
 *
 * Falha LANÇA (25/12/2026): devolver `[]` fazia a tela dizer «a lixeira está
 * vazia» para quem procurava um acordo que estava lá.
 */
export async function fetchLixeira(
  empresaId: string,
  optsOrLimit?: number | { operadorId?: string; limit?: number },
): Promise<LixeiraAcordo[]> {
  let operadorId: string | undefined;
  let limit = 200;
  if (typeof optsOrLimit === 'number') {
    limit = optsOrLimit;
  } else if (optsOrLimit && typeof optsOrLimit === 'object') {
    operadorId = optsOrLimit.operadorId;
    if (typeof optsOrLimit.limit === 'number') limit = optsOrLimit.limit;
  }

  let query = supabase
    .from('lixeira_acordos')
    .select('*')
    .eq('empresa_id', empresaId);
  if (operadorId) {
    query = query.eq('operador_id', operadorId);
  }

  const { data, error } = await query
    .order('excluido_em', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('[lixeira.service] fetchLixeira error:', error.message);
    throw new Error(error.message);
  }
  return (data as LixeiraAcordo[]) || [];
}

/** Quantos itens vão em cada pedido de esvaziar (os ids viajam na URL). */
const LOTE_ESVAZIAR = 100;

/**
 * Apaga de vez os itens informados: os que a pessoa está VENDO.
 *
 * Até 25/12/2026 apagava por empresa. A tela mostra os 200 mais recentes, e
 * para o operador só os próprios: confirmar «Os 3 acordos serão excluídos»
 * levava embora a lixeira da empresa inteira.
 */
export async function esvaziarLixeira(
  ids: readonly string[],
): Promise<{ apagados: string[]; error?: string }> {
  const apagados: string[] = [];
  for (let i = 0; i < ids.length; i += LOTE_ESVAZIAR) {
    const { data, error } = await supabase
      .from('lixeira_acordos')
      .delete()
      .in('id', ids.slice(i, i + LOTE_ESVAZIAR))
      .select('id');
    if (error) {
      console.warn('[lixeira.service] esvaziarLixeira error:', error.message);
      return { apagados, error: error.message };
    }
    apagados.push(...(data ?? []).map(l => l.id));
  }
  return { apagados };
}

// ── Quem restaura o quê (28/09/2026) ────────────────────────────────────────

/**
 * Motivos que são TRANSFERÊNCIA: o acordo saiu de uma pessoa e entrou para
 * outra. Até 28/09/2026 a tela só reconhecia `transferencia_nr`, e os outros
 * dois apareciam como «Exclusão Manual».
 */
export const MOTIVOS_TRANSFERENCIA: ReadonlySet<string> = new Set([
  'transferencia_nr', 'autorizacao_solicitada', 'troca_extra',
]);

export function ehTransferenciaLixeira(motivo: string | null | undefined): boolean {
  return MOTIVOS_TRANSFERENCIA.has(String(motivo ?? ''));
}

export const ROTULO_MOTIVO_LIXEIRA: Record<string, string> = {
  exclusao_manual:        'Exclusão Manual',
  transferencia_nr:       'Transferência de NR',
  autorizacao_solicitada: 'Transferência autorizada',
  troca_extra:            'Troca Extra → Direto',
};

/**
 * O botão de restaurar aparece? A mesma regra de `fn_lixeira_restaurar`, para
 * a tela não oferecer o que o banco recusa:
 *
 *   - transferência não se restaura, nunca;
 *   - precisa da chave `lixeira_restaurar`;
 *   - quem vê só os próprios itens (escopo individual) restaura só o que ELE
 *     excluiu; a liderança (escopo equipe/setor/todos) devolve o acordo à
 *     pessoa — o banco confere se o dono está no alcance dela.
 */
export function podeRestaurarItemLixeira(
  item: Pick<LixeiraAcordo, 'motivo' | 'excluido_por_id'>,
  quem: { meuId: string | null | undefined; temChave: boolean; soOsProprios: boolean },
): boolean {
  if (!quem.temChave || ehTransferenciaLixeira(item.motivo)) return false;
  if (!quem.soOsProprios) return true;
  return !!quem.meuId && item.excluido_por_id === quem.meuId;
}

/** Traduz a recusa do banco (`LIXEIRA_*`) para a frase da tela. */
export function mensagemRestaurarLixeira(bruta: string): string {
  if (/LIXEIRA_TRANSFERENCIA/.test(bruta)) {
    const para = /transferido para (.+?)\. /.exec(bruta)?.[1];
    return `Este acordo foi transferido${para ? ` para ${para}` : ''} — transferência não se desfaz pela lixeira.`;
  }
  if (/LIXEIRA_REFEITO/.test(bruta)) {
    const m = /o (.+?) foi lancado de novo em (\d\d\/\d\d \d\d:\d\d)/.exec(bruta);
    return m
      ? `O ${m[1].replace('Codigo', 'Código')} foi lançado de novo em ${m[2]} pelo próprio operador. Restaurar duplicaria o acordo.`
      : 'Este acordo já foi lançado de novo pelo próprio operador. Restaurar duplicaria o acordo.';
  }
  if (/LIXEIRA_PARCELA_OCUPADA/.test(bruta)) {
    const m = /a parcela (\d+) do (.+?) ja foi/.exec(bruta);
    return m
      ? `A parcela ${m[1]} do ${m[2].replace('Codigo', 'Código')} já foi lançada de novo. Restaurar duplicaria a parcela.`
      : 'Esta parcela já foi lançada de novo. Restaurar duplicaria a parcela.';
  }
  if (/LIXEIRA_NR_OCUPADO/.test(bruta)) {
    const hoje = /o (.+?) esta com (.+?) hoje\./.exec(bruta);
    if (hoje) {
      return `O ${hoje[1].replace('Codigo', 'Código')} está com ${hoje[2]} hoje. Restaurar deixaria duas pessoas com o mesmo acordo.`;
    }
    const m = /o (.+?) foi registrado (.+?) em (\d\d\/\d\d \d\d:\d\d)/.exec(bruta);
    if (m) {
      const quem = m[2].replace('proprio', 'próprio');
      return `O ${m[1].replace('Codigo', 'Código')} foi registrado ${quem} em ${m[3]}, enquanto este acordo estava na lixeira. Restaurar duplicaria o acordo.`;
    }
    return 'O NR deste acordo já foi registrado de novo enquanto ele estava na lixeira. Restaurar duplicaria o acordo.';
  }
  if (/LIXEIRA_NAO_FOI_VOCE/.test(bruta)) {
    return 'Só restaura quem excluiu o acordo, ou a liderança de quem é o acordo.';
  }
  if (/LIXEIRA_SEM_PERMISSAO/.test(bruta)) return 'Você não tem a permissão de restaurar da lixeira.';
  if (/LIXEIRA_EXPIRADO/.test(bruta)) return 'O prazo de 3 dias deste item já acabou.';
  if (/LIXEIRA_JA_VOLTOU/.test(bruta)) return 'Este acordo já está de volta na lista.';
  if (/LIXEIRA_ITEM_NAO_ENCONTRADO/.test(bruta)) return 'Este item já saiu da lixeira — recarregue a lista.';
  if (/LIXEIRA_SEM_SNAPSHOT/.test(bruta)) return 'Este item não guardou o acordo completo e não pode ser restaurado.';
  if (/LIXEIRA_SEM_ACESSO/.test(bruta)) return 'Este item é de outra empresa.';
  return bruta;
}

/**
 * Restaura um acordo da lixeira pelo banco (`fn_lixeira_restaurar`,
 * migration 20260928220000).
 *
 * Era um insert do snapshot feito daqui, sem regra: restaurava transferência
 * (o NR voltava para quem o perdeu, e ficava em duas mãos), restaurava por
 * cima de um NR que outra pessoa já tinha registrado, e qualquer um com a
 * chave restaurava qualquer item. O acordo volta como era — mesmo id, mesmo
 * operador —, e o dono é avisado quando foi outra pessoa que o devolveu.
 */
export async function restaurarItemLixeira(
  item: Pick<LixeiraAcordo, 'id'>,
): Promise<{ ok: boolean; error?: string; operadorNome?: string | null }> {
  const { data, error } = await rpcSemTipo<{ operador_nome?: string | null }>(
    'fn_lixeira_restaurar', { p_item_id: item.id },
  );
  if (error) {
    console.warn('[lixeira.service] restaurarItemLixeira error:', error.message);
    return { ok: false, error: mensagemRestaurarLixeira(error.message) };
  }
  return { ok: true, operadorNome: (data as { operador_nome?: string | null } | null)?.operador_nome ?? null };
}

/** Remove um item específico da lixeira (exclusão permanente) */
export async function deletarItemLixeira(id: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('lixeira_acordos')
    .delete()
    .eq('id', id);

  if (error) {
    console.warn('[lixeira.service] deletarItemLixeira error:', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Purga permanentemente todos os itens da lixeira cuja data de expiração
 * (expira_em) já passou. Retorna o número de itens deletados.
 *
 * O requisito de negócio: itens retidos por 3 dias devem ser excluídos
 * definitivamente ao final do prazo. Chame esta função na abertura da
 * página Lixeira (purga lazy) antes do fetch — garante que itens com
 * status "expirado" nunca apareçam para o usuário.
 *
 * Idealmente esta rotina deveria rodar como job pg_cron no Supabase
 * (server-side, sem dependência de cliente abrir a página); mantida
 * também client-side como garantia de funcionalidade imediata.
 *
 * @param empresaId Se informado, limita a purga à empresa; caso omitido,
 *                  purga globalmente (uso administrativo).
 * @returns         { ok, deletedCount, error? }
 */
export async function purgarExpirados(
  empresaId?: string,
): Promise<{ ok: boolean; deletedCount: number; error?: string }> {
  const agoraISO = new Date().toISOString();
  let query = supabase
    .from('lixeira_acordos')
    .delete()
    .lt('expira_em', agoraISO)
    .select('id');

  if (empresaId) {
    query = query.eq('empresa_id', empresaId);
  }

  const { data, error } = await query;

  if (error) {
    console.warn('[lixeira.service] purgarExpirados error:', error.message);
    return { ok: false, deletedCount: 0, error: error.message };
  }
  return { ok: true, deletedCount: (data ?? []).length };
}

// Alias para compatibilidade
export type EnviarParaLixeiraParams = EnviarLixeiraParams;