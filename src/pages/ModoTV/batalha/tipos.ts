/** tipos.ts — a Batalha Naval como o banco a conta (migration 20261217160000). */

export type ResultadoTiro = 'agua' | 'acerto' | 'afundou' | 'bomba';
export type RegraTiro = 'um' | 'ate_afundar' | 'enquanto_acertar';
export type BombaEfeito = 'vez' | 'acertos';
export type PremioModo = 'manual' | 'sorteio';
export type ValorModo = 'acumulado' | 'pagamento';

export interface PartidaBatalha {
  id: string;
  painel_id: string;
  nome: string;
  linhas: number;
  colunas: number;
  /** Quantos barcos de 1, 2, 3 e 4 lugares. */
  frota: number[];
  bombas: number;
  bomba_efeito: BombaEfeito;
  regra_tiro: RegraTiro;
  premio_modo: PremioModo;
  valor_minimo: number | null;
  valor_modo: ValorModo;
  valor_desde: string;
  som_na_tv: boolean;
  na_tv: boolean;
  pausada: boolean;
  mar: number;
  mar_em: string;
  estado: 'aberta' | 'encerrada';
  criada_em: string;
  mar_limpo: boolean;
  participantes: number;
}

export interface Tiro { n: number; casa: number; r: ResultadoTiro; vez: string | null; em: string }
export interface Afundado { n: number; casas: number[] }
export interface Gente { id: string; nome: string; foto: string | null }
export interface Bandeira { casa: number; pessoas: Gente[] }
export interface Premio { nivel: number; nome: string; restam: number | null }

export interface NaFila { id: string; perfil_id: string; nome: string; foto: string | null; motivo: string | null }
/** `em`: quando foi chamada (na vez feita, quando terminou). */
export interface NaVez extends NaFila { tiros: number; acertos: number; em: string }
export interface VezFeita extends NaVez {
  fim: ResultadoTiro | 'lider';
  premio: string | null;
  nivel: number | null;
  chamada: string | null;
}

/** O que todo mundo pode ver. Barco só aparece em `afundados`. */
export interface EstadoBatalha {
  partida: PartidaBatalha;
  tiros: Tiro[];
  afundados: Afundado[];
  vez: NaVez | null;
  fila: NaFila[];
  /** As últimas 12, da mais nova para a mais antiga. */
  feitas: VezFeita[];
  bandeiras: Bandeira[];
  premios: Premio[];
  agora: string;
}

export interface PessoaNaBatalha extends Gente { setor: string | null; chances: number }
export interface ControleBatalha extends EstadoBatalha { pessoas: PessoaNaBatalha[] }

export interface RespostaTiro { ok: boolean; motivo?: string; resultado?: ResultadoTiro; fim?: boolean; estado?: EstadoBatalha }

export interface CandidatoBatalha extends Gente { cargo: string; equipe: string | null; setores: string[] }
export interface Recomendado extends Gente { recebido: number; maior: number; direito: number; dadas: number }

export interface ConfigBatalha {
  nome: string;
  linhas: number;
  colunas: number;
  frota: number[];
  bombas: number;
  bomba_efeito: BombaEfeito;
  regra_tiro: RegraTiro;
  premio_modo: PremioModo;
  premios: { nivel: number; nome: string; quantidade: number | null }[];
  valor_minimo: number | null;
  valor_modo: ValorModo;
  valor_desde: string;
  som_na_tv: boolean;
}
