/**
 * O combinado da foto da cabine (Cleber, 01/12/2026): a foto só sai quando as
 * DUAS pessoas da cabine clicam na câmera. Cada clique vira um «quero» com a
 * hora; quando cada lado conhece os dois «quero», os dois disparam a mesma
 * foto — a semente sai das duas horas e dos dois ids, a mesma conta dos dois
 * lados, sem ninguém precisar mandar a foto para o outro.
 *
 * O mesmo vale para mandar a foto para o livro de recordações: cada lado
 * manda o seu «enviei», e ela só entra no livro com os dois.
 *
 * Tudo aqui é puro (para os testes); quem fala com o outro navegador é o
 * `canal.ts`, e quem junta tudo é o `useFotoDaCabine.ts`.
 */

export type Mensagem =
  /** Cheguei no canal (ou respondo a quem chegou): conta se eu já quero a foto. */
  | { tipo: 'oi'; de: string; quero: number | null; resposta?: boolean }
  | { tipo: 'quero'; de: string; em: number }
  | { tipo: 'desisto'; de: string }
  /** Mandei a foto `semente` para o livro. */
  | { tipo: 'enviei'; de: string; semente: number }
  | { tipo: 'tchau'; de: string };

export interface Estado {
  /** Quando eu cliquei na câmera (`null`: não cliquei). */
  eu: number | null;
  /** Quando o par clicou (`null`: não clicou, ou desistiu). */
  par: number | null;
  /** O par está com a roda aberta na tela agora (respondeu o «oi»). */
  parAqui: boolean;
}

export const ESTADO_INICIAL: Estado = { eu: null, par: null, parAqui: false };

/** Um «quero» que ninguém respondeu vence nesse tempo. */
export const QUERO_VALE_MS = 90_000;

export type Evento =
  | { t: 'cliquei'; em: number }
  | { t: 'desisti' }
  | { t: 'recebi'; m: Mensagem }
  | { t: 'venceu'; agora: number };

export interface Passo {
  estado: Estado;
  /** O que mandar para o par (se for o caso). */
  mandar?: Mensagem;
  /** Os dois querem: a foto sai com essa semente. */
  foto?: number;
  /** O par acabou de pedir a foto (para avisar quem ainda não clicou). */
  parPediu?: boolean;
}

/** Um número de 31 bits que embaralha bem o texto (FNV-1a). */
function espalhar(texto: string): number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h & 0x7fffffff;
}

/** A semente da foto: a mesma dos dois lados (não importa quem é «eu»). */
export function sementeDaDupla(a: { id: string; em: number }, b: { id: string; em: number }): number {
  const [x, y] = a.id < b.id ? [a, b] : [b, a];
  return espalhar(`${x.id}:${x.em}|${y.id}:${y.em}`) || 1;
}

/** Os dois querem: dispara e zera (a próxima foto começa do zero). */
function disparar(estado: Estado, meuId: string, parId: string, eu: number, par: number): Passo {
  return { estado: { ...estado, eu: null, par: null }, foto: sementeDaDupla({ id: meuId, em: eu }, { id: parId, em: par }) };
}

/**
 * O próximo passo do combinado. `meuId` e `parId` dizem quem é quem; mensagem
 * de outra pessoa (não do par) é ignorada.
 */
export function avancar(estado: Estado, evento: Evento, meuId: string, parId: string): Passo {
  switch (evento.t) {
    case 'cliquei': {
      if (estado.eu !== null) return { estado };
      const mandar: Mensagem = { tipo: 'quero', de: meuId, em: evento.em };
      // O par já estava esperando: a foto sai agora (e o meu «quero» faz sair do lado dele também).
      if (estado.par !== null) return { ...disparar(estado, meuId, parId, evento.em, estado.par), mandar };
      return { estado: { ...estado, eu: evento.em }, mandar };
    }
    case 'desisti':
      if (estado.eu === null) return { estado };
      return { estado: { ...estado, eu: null }, mandar: { tipo: 'desisto', de: meuId } };
    case 'venceu': {
      const eu = estado.eu !== null && evento.agora - estado.eu > QUERO_VALE_MS ? null : estado.eu;
      const par = estado.par !== null && evento.agora - estado.par > QUERO_VALE_MS ? null : estado.par;
      return eu === estado.eu && par === estado.par ? { estado } : { estado: { ...estado, eu, par } };
    }
    case 'recebi': {
      const { m } = evento;
      if (m.de !== parId) return { estado };
      if (m.tipo === 'oi') {
        const novo: Estado = { ...estado, parAqui: true, par: m.quero ?? estado.par };
        // Respondo o «oi» de quem chegou (contando se eu já quero), mas não a resposta (senão vira pingue-pongue).
        const mandar: Mensagem | undefined = m.resposta ? undefined : { tipo: 'oi', de: meuId, quero: estado.eu, resposta: true };
        if (novo.eu !== null && novo.par !== null) return { ...disparar(novo, meuId, parId, novo.eu, novo.par), mandar };
        return { estado: novo, mandar, parPediu: m.quero !== null && estado.par === null };
      }
      if (m.tipo === 'quero') {
        const novo: Estado = { ...estado, parAqui: true, par: m.em };
        if (novo.eu !== null) return disparar(novo, meuId, parId, novo.eu, m.em);
        return { estado: novo, parPediu: estado.par === null };
      }
      if (m.tipo === 'desisto') return { estado: { ...estado, par: null } };
      if (m.tipo === 'tchau') return { estado: { ...estado, parAqui: false, par: null } };
      return { estado };
    }
  }
}
