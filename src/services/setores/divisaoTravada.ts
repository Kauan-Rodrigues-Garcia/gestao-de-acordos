/**
 * divisaoTravada.ts — quem só enxerga a PRÓPRIA divisão do setor.
 *
 * ## O pedido (02/12/2026)
 *
 * As divisões nasceram como recorte visual (05/11/2026, `divisoes.ts`): o
 * Receptivo continua UM setor, e qualquer um escolhia «0800» ou «A Vencer» no
 * filtro. Agora a separação vale para quem trabalha dentro dela:
 *
 *   «para líderes e operadores, menos a gerente, a separação seja feita: o 0800
 *    só poderá ver 0800 — ranking só com pessoas do 0800, Pix Automático só do
 *    0800, mesma coisa com Elite e Líder; o A Vencer a mesma coisa».
 *
 * Então: operador, elite e líder de um setor COM divisão ficam presos à
 * divisão deles em toda tela que lista gente do setor. Gerência, diretoria e
 * administração seguem vendo o setor inteiro, com a escolha da divisão no
 * filtro, como antes. O 59, o carimbo e os totais do setor não mudam.
 *
 * ## Quem está em cada divisão
 *
 * A MESMA regra de `divisaoDePessoa` (cada pessoa numa divisão só: equipe do
 * cadastro > login de recebedor > clone), mas montada de `equipe_membros`, e
 * não de `perfis`: o operador só lê o próprio perfil, e é ele quem mais precisa
 * do recorte (o ranking dele). `equipe_membros` é legível pela empresa inteira.
 *
 * ## Quem fica de fora
 *
 * Pessoa de setor com divisão que não está em divisão nenhuma («Sem divisão»)
 * não é travada: não há uma divisão «dela» para mostrar, e esconder o setor
 * inteiro a deixaria sem tela. Ela segue como antes.
 */
import {
  PERFIS_QUE_CONTAM_NO_RECEBIMENTO, PERFIS_QUE_SO_LIDERAM, PERFIS_QUE_SUPERVISIONAM_SETOR,
} from '@/lib/index';
import type { VinculoDeEquipe } from '@/services/equipes/equipeMembros';
import type { FontesDeEscopo } from '@/services/analitico/analitico.service';
import {
  divisaoDePessoa, divisoesDoSetor, normalizarUsuario, type DivisaoDoSetor,
} from './divisoes';

/** A divisão de quem olha, com tudo o que uma tela precisa para recortar. */
export interface DivisaoTravada {
  id: string;
  nome: string;
  setorId: string;
  /** Equipes da divisão. */
  equipes: ReadonlySet<string>;
  /** Pessoas (perfis) que somam nela — cada pessoa em uma divisão só. */
  pessoas: ReadonlySet<string>;
  /** Logins de recebedor da divisão (minúsculos), para linhas sem cadastro. */
  usuarios: ReadonlySet<string>;
}

/**
 * Este cargo fica preso à própria divisão?
 *
 * Operador e elite (recebem) e líder (lidera equipe). A gerência fica de fora
 * por pedido explícito — «menos a gerente» —, e quem está acima dela também.
 */
export function cargoVeSoADivisao(cargo: string | null | undefined): boolean {
  const c = String(cargo ?? '').toLowerCase().trim();
  if (!c) return false;
  if ((PERFIS_QUE_SUPERVISIONAM_SETOR as readonly string[]).includes(c)) return false;
  return (PERFIS_QUE_CONTAM_NO_RECEBIMENTO as readonly string[]).includes(c)
    || (PERFIS_QUE_SO_LIDERAM as readonly string[]).includes(c);
}

type FontesDaEquipe = Pick<FontesDeEscopo, 'operadorEquipeMap' | 'equipesExtrasPorOperador'>;

/**
 * Os vínculos de `equipe_membros` na forma que `divisaoDePessoa` lê.
 *
 * A equipe «do cadastro» é a de membro; sem ela, a primeira liderança (os
 * vínculos chegam na ordem de criação, como em `buscarComposicaoAoVivo`). As
 * outras lideranças e os clones que contam no recebimento são as extras.
 */
export function fontesDosVinculos(vinculos: readonly VinculoDeEquipe[]): FontesDaEquipe {
  const principal = new Map<string, string>();
  for (const v of vinculos) if (v.papel === 'membro') principal.set(v.pessoa_id, v.equipe_id);
  for (const v of vinculos) {
    if (v.papel === 'lider' && !principal.has(v.pessoa_id)) principal.set(v.pessoa_id, v.equipe_id);
  }

  const operadorEquipeMap: FontesDaEquipe['operadorEquipeMap'] = {};
  for (const [id, equipe] of principal) {
    operadorEquipeMap[id] = { equipe_id: equipe, equipe_nome: '', setor_id: null };
  }

  const equipesExtrasPorOperador: Record<string, string[]> = {};
  for (const v of vinculos) {
    const extra = (v.papel === 'lider' && principal.get(v.pessoa_id) !== v.equipe_id)
      || (v.papel === 'clone' && v.conta_recebimento !== false);
    if (!extra) continue;
    // Clone sem equipe própria entra no mapa sem equipe, para ser achado pelo clone.
    if (!operadorEquipeMap[v.pessoa_id]) {
      operadorEquipeMap[v.pessoa_id] = { equipe_id: null, equipe_nome: '', setor_id: null };
    }
    const lista = equipesExtrasPorOperador[v.pessoa_id] ?? [];
    if (!lista.includes(v.equipe_id)) lista.push(v.equipe_id);
    equipesExtrasPorOperador[v.pessoa_id] = lista;
  }
  return { operadorEquipeMap, equipesExtrasPorOperador };
}

export interface EntradaDivisaoTravada {
  cargo: string | null | undefined;
  perfilId: string | null | undefined;
  /** `perfis.usuario` de quem olha — para o recebedor sem equipe. */
  usuario?: string | null;
  /** Setor do cadastro de quem olha. */
  setorId: string | null | undefined;
  /** Todas as divisões da empresa (`useDivisoes`). */
  divisoes: readonly DivisaoDoSetor[];
  vinculos: readonly VinculoDeEquipe[];
  /** login → perfil, dos recebedores com cadastro (`useDivisoes`). */
  perfilPorUsuario: Readonly<Record<string, string>>;
}

/**
 * A divisão em que quem olha fica preso, ou `null` quando ele vê como antes:
 * cargo de fora da regra, setor sem divisão, ou pessoa em «Sem divisão».
 */
export function resolverDivisaoTravada(e: EntradaDivisaoTravada): DivisaoTravada | null {
  if (!e.perfilId || !e.setorId || !cargoVeSoADivisao(e.cargo)) return null;
  const doSetor = divisoesDoSetor(e.divisoes, e.setorId);
  if (doSetor.length === 0) return null;

  // O próprio login entra no mapa: quem recebe pelo login (sem equipe) acha a divisão dele.
  const perfilPorUsuario = { ...e.perfilPorUsuario };
  const meuLogin = e.usuario ? normalizarUsuario(e.usuario) : '';
  if (meuLogin && !perfilPorUsuario[meuLogin]) perfilPorUsuario[meuLogin] = e.perfilId;

  const mapa = divisaoDePessoa(doSetor, fontesDosVinculos(e.vinculos), perfilPorUsuario);
  const minhaId = mapa.get(e.perfilId);
  const minha = minhaId ? doSetor.find(d => d.id === minhaId) : undefined;
  if (!minha) return null;

  const pessoas = new Set<string>();
  for (const [id, d] of mapa) if (d === minha.id) pessoas.add(id);
  return {
    id: minha.id,
    nome: minha.nome,
    setorId: minha.setorId,
    equipes: new Set(minha.equipes),
    pessoas,
    usuarios: new Set(minha.recebedores.map(normalizarUsuario)),
  };
}

/**
 * A pessoa (ou a linha do relatório) é da divisão?
 *
 * Pelo perfil quando há; pelo login quando a linha não tem cadastro (o
 * recebedor pagueplay_play1, por exemplo).
 */
export function estaNaDivisao(
  d: DivisaoTravada,
  pessoaId: string | null | undefined,
  usuario?: string | null,
): boolean {
  if (pessoaId && d.pessoas.has(pessoaId)) return true;
  return !!usuario && d.usuarios.has(normalizarUsuario(usuario));
}

/** O rótulo do recorte: «Receptivo · 0800». */
export function rotuloDaDivisao(d: DivisaoTravada, nomeDoSetor?: string | null): string {
  return nomeDoSetor ? `${nomeDoSetor} · ${d.nome}` : d.nome;
}
