/**
 * Despedida do link antigo — as regras, sem tela nem banco.
 *
 * Na virada para o servidor da empresa (dez/2026) o banco antigo (Cloud) para
 * de receber gravação. Quem ainda abre o link antigo (sites da Vercel) não
 * pode continuar trabalhando nele: tudo o que gravasse ali se perderia. Então
 * o link antigo vira uma despedida: um aviso por cima do sistema travado, um
 * feed com o post da equipe de desenvolvimento e uma contagem de 5 minutos
 * até ir sozinho para o link novo.
 *
 * Quem liga é o banco antigo (`despedida_config.estado`), não o deploy: o
 * código pode estar no ar dias antes, desligado, e a virada liga com uma linha
 * de SQL na hora certa. E só vale nos endereços antigos — o banco novo nasce de
 * uma cópia do antigo, com a mesma linha, e o link novo não pode se despedir
 * de si mesmo.
 */
import { enderecoLegado } from '@/lib/tenant';

export type EstadoDespedida = 'desligada' | 'mudando' | 'ativa';

export const LINK_NOVO_PADRAO = 'https://gestaodeacordos.bookplay.com.br';
export const POST_PARCERIA = 'parceria-2026-12';
export const DURACAO_SEGUNDOS = 5 * 60;

const CHAVE_INICIO = 'despedida:inicio';
const CHAVE_ENCERRADA = 'despedida:encerrada';
const CHAVE_APARELHO = 'despedida:aparelho';

/** `?despedida=teste` no localhost: mostra a despedida sem banco, para ver como fica. */
export function modoTeste(host: string, busca: string): boolean {
  const local = host === 'localhost' || host === '127.0.0.1';
  return local && new URLSearchParams(busca).get('despedida') === 'teste';
}

/** Este endereço pode se despedir? Só os sites antigos (e o teste local). */
export function despedidaNesteEndereco(host: string, busca: string): boolean {
  return enderecoLegado(host) || modoTeste(host, busca);
}

export function normalizarEstado(valor: unknown): EstadoDespedida {
  return valor === 'ativa' || valor === 'mudando' ? valor : 'desligada';
}

type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const naMemoria = new Map<string, string>();
const armazemNaMemoria: Armazem = {
  getItem: (chave) => naMemoria.get(chave) ?? null,
  setItem: (chave, valor) => { naMemoria.set(chave, valor); },
  removeItem: (chave) => { naMemoria.delete(chave); },
};

/**
 * O `localStorage`, ou a memória da aba quando o navegador não deixa usar.
 *
 * Safari com armazenamento bloqueado devolve `window.localStorage === null`
 * (Sentry GESTAO-DE-ACORDOS-24, 14/12/2026: «null is not an object (evaluating
 * 'e.getItem')» em `encerrada`); outros navegadores lançam SecurityError.
 * A despedida não pode quebrar por isso: sem armazenamento, a contagem só não
 * sobrevive ao F5.
 */
export function armazemDoNavegador(janela: { localStorage?: Storage | null } = window): Armazem {
  let local: Storage | null | undefined = null;
  try { local = janela.localStorage; } catch { /* bloqueado */ }
  if (!local) return armazemNaMemoria;
  const disco = local;
  return {
    getItem: (chave) => { try { return disco.getItem(chave); } catch { return armazemNaMemoria.getItem(chave); } },
    setItem: (chave, valor) => { try { disco.setItem(chave, valor); } catch { armazemNaMemoria.setItem(chave, valor); } },
    removeItem: (chave) => { try { disco.removeItem(chave); } catch { armazemNaMemoria.removeItem(chave); } },
  };
}

/** Quando esta pessoa abriu o feed pela primeira vez (ms). Grava agora se ainda não abriu. */
export function inicioDaContagem(armazem: Armazem, agora: number): number {
  const salvo = Number(armazem.getItem(CHAVE_INICIO));
  if (Number.isFinite(salvo) && salvo > 0 && salvo <= agora) return salvo;
  armazem.setItem(CHAVE_INICIO, String(agora));
  return agora;
}

export function segundosRestantes(inicio: number, agora: number, duracao = DURACAO_SEGUNDOS): number {
  return Math.max(0, Math.ceil(duracao - (agora - inicio) / 1000));
}

export function encerrada(armazem: Armazem): boolean {
  return armazem.getItem(CHAVE_ENCERRADA) === '1';
}

export function marcarEncerrada(armazem: Armazem): void {
  armazem.setItem(CHAVE_ENCERRADA, '1');
}

/** Uma identidade por navegador, para a curtida contar uma vez só por aparelho. */
export function idDoAparelho(armazem: Armazem, novoId: () => string = () => crypto.randomUUID()): string {
  const salvo = armazem.getItem(CHAVE_APARELHO);
  if (salvo && /^[0-9a-f-]{36}$/i.test(salvo)) return salvo;
  const id = novoId();
  armazem.setItem(CHAVE_APARELHO, id);
  return id;
}

/** Para o teste local poder começar do zero. */
export function zerar(armazem: Armazem): void {
  armazem.removeItem(CHAVE_INICIO);
  armazem.removeItem(CHAVE_ENCERRADA);
}

export function formatarRelogio(segundos: number): string {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** «1 curtida», «147 curtidas», «1.234 curtidas». */
export function textoCurtidas(n: number): string {
  if (n <= 0) return 'Seja o primeiro a curtir';
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'curtida' : 'curtidas'}`;
}
