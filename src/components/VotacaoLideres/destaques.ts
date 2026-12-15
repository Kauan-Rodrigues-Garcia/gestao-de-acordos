/**
 * destaques.ts — quem entra nos Destaques do Ano (15/12/2026, pedido do Play 5).
 *
 * Um SETOR vota entre si: operação e liderança juntas, todo mundo concorre e
 * todo mundo vota. «Quem é do setor» é cadastro + clones (regra de 30/11/2026:
 * olhar só `perfis.setor_id` deixa de fora quem trabalha no setor como clone).
 *
 * Quem organiza marca o(s) setor(es); vêm todos os cargos. Contas que não
 * parecem pessoa («Suporte Play 5») ficam fora até alguém colocar de volta;
 * dá para tirar uma pessoa (férias, saiu) e incluir outra à mão.
 *
 * Sem banco: tudo aqui é conta sobre o que `lerParticipantes` já leu.
 */
import type { Produto } from '@/lib/produto';
import {
  PERGUNTAS_PADRAO_DESTAQUES, VERSAO_PERGUNTAS_DESTAQUES, type Pergunta,
} from './cedula';
import { motivoDeConta, type GrupoDaVotacao, type Participante } from './participantes';

export interface RascunhoDestaques {
  titulo: string;
  /** Setores que votam (normalmente um só). */
  setores: string[];
  /** Tirados à mão (férias, saiu). */
  fora: string[];
  /** Contas tiradas pelo nome que quem organiza colocou de volta. */
  voltaram: string[];
  /** Incluídos à mão, de qualquer setor. */
  incluidos: string[];
  perguntas: Pergunta[];
  versaoPerguntas: number;
}

export const rascunhoDestaquesPadrao = (): RascunhoDestaques => ({
  titulo: `Destaques de ${new Date().getFullYear()}`,
  setores: [], fora: [], voltaram: [], incluidos: [],
  perguntas: PERGUNTAS_PADRAO_DESTAQUES.map(p => ({ ...p })),
  versaoPerguntas: VERSAO_PERGUNTAS_DESTAQUES,
});

/** Por onde a pessoa entrou: o setor do cadastro, um clone, ou à mão. */
export type OrigemNoDestaque = 'cadastro' | 'clone' | 'mao';

export interface MontagemDestaques {
  /** Setores marcados que existem. */
  marcados: Set<string>;
  /** A operação da votação: a dos setores marcados (nula se misturar ou se nada marcado). */
  produto: Produto | null;
  /** Os setores marcados são de operações diferentes. */
  misturaOperacao: boolean;
  /** Todos do setor (cadastro + clones), antes de tirar ninguém, por nome. */
  doSetor: Participante[];
  /** As contas pelo nome, com o motivo. */
  contas: Array<{ p: Participante; motivo: string }>;
  /** Quem participa de fato, por nome. */
  participantes: Participante[];
  origem: Map<string, OrigemNoDestaque>;
  /** Quantas pessoas cada setor tem (cadastro + clones), para os botões. */
  porSetor: Map<string, number>;
}

const porNome = (a: Participante, b: Participante) => a.nome.localeCompare(b.nome, 'pt-BR');

/** A pessoa trabalha neste setor: pelo cadastro ou como clone. */
export function estaNoSetor(p: Participante, setorId: string): 'cadastro' | 'clone' | null {
  if (p.setorId === setorId) return 'cadastro';
  return p.setoresClone?.includes(setorId) ? 'clone' : null;
}

export function montarDestaques(
  dados: { pessoas: readonly Participante[]; grupos: readonly GrupoDaVotacao[] },
  r: Pick<RascunhoDestaques, 'setores' | 'fora' | 'voltaram' | 'incluidos'>,
): MontagemDestaques {
  const setores = new Map(dados.grupos.flatMap(g => g.setores.map(s => [s.id, s] as const)));
  const marcados = new Set(r.setores.filter(id => setores.has(id)));
  const produtos = new Set([...marcados].map(id => setores.get(id)?.produto ?? null));
  const misturaOperacao = produtos.size > 1;
  const produto = produtos.size === 1 ? [...produtos][0] : null;

  const porSetor = new Map<string, number>();
  for (const p of dados.pessoas) {
    for (const s of new Set([p.setorId, ...(p.setoresClone ?? [])])) {
      if (s) porSetor.set(s, (porSetor.get(s) ?? 0) + 1);
    }
  }

  const origem = new Map<string, OrigemNoDestaque>();
  const doSetor: Participante[] = [];
  for (const p of dados.pessoas) {
    let como: 'cadastro' | 'clone' | null = null;
    for (const s of marcados) {
      const aqui = estaNoSetor(p, s);
      if (aqui === 'cadastro') { como = 'cadastro'; break; }
      if (aqui === 'clone') como = 'clone';
    }
    if (!como) continue;
    doSetor.push(p);
    origem.set(p.id, como);
  }
  doSetor.sort(porNome);

  const contas = doSetor
    .map(p => ({ p, motivo: motivoDeConta(p.nome) }))
    .filter((c): c is { p: Participante; motivo: string } => c.motivo !== null);
  const ehConta = new Set(contas.filter(c => !r.voltaram.includes(c.p.id)).map(c => c.p.id));
  const fora = new Set(r.fora);

  const dentro = doSetor.filter(p => !ehConta.has(p.id) && !fora.has(p.id));
  const ja = new Set(dentro.map(p => p.id));
  const amao = r.incluidos
    .map(id => dados.pessoas.find(p => p.id === id))
    .filter((p): p is Participante => !!p && !ja.has(p.id));
  for (const p of amao) origem.set(p.id, 'mao');

  return {
    marcados, produto, misturaOperacao, doSetor, contas,
    participantes: [...dentro, ...amao].sort(porNome),
    origem, porSetor,
  };
}

/** Cargos da liderança, para separar na tela (o resto é operação). */
const LIDERANCA = new Set(['lider', 'elite', 'gerencia', 'supervisor', 'supervisao', 'coordenacao', 'diretoria']);
export const ehDaLideranca = (p: Pick<Participante, 'perfil'>) => LIDERANCA.has(p.perfil);
