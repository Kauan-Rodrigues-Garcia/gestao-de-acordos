import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { pedirFotoDoPerfil } from '@/lib/fotoDoPerfil';
import { relogioNatal, adiantarRelogioNatalParaTeste } from '../musica';
import { horaDe, useAgendaDoTrem } from '../trem/agenda';
import { SemFotoDePerfil, useInscricao } from '../trem/passageiros';
import { CABINES, VOLTA_MS, chaveDaVolta, rodaAberta, segundosAtePlataforma, viagemDaCabine } from './roda/giro';
import { rodaEsperando, useCabines } from './roda/cabines';
import { Foto, RodaGigante } from './roda/RodaGigante';
import { CartaoDoTicket } from './roda/CartaoDoTicket';
import { abrirLivro } from './foto/abrirLivro';
import { setorDaDupla } from './setorDaDupla';
import { ALTURA_RODA, ALT_DIR, ALT_ESQ, ERGUE_DIR, LARGURA_RODA, LARG_DIR, LARG_ESQ, centroLivre, type Caixa } from './roda/lugar';
import './roda/roda.css';

/*
 * A roda-gigante no Analítico, na virada (Cleber, 30/11/2026).
 *
 * Quarta arrumação (01/12/2026, print do Cleber: «encaixa a roda nesse
 * quadrado, para não ficar um cabeçalho muito grande»): o pé da roda vai na
 * LINHA DAS ABAS (`data-roda-abas`), no vão entre o título e o alternador de
 * visão — a roda ocupa o cabeçalho em vez de abrir uma faixa só para ela. O
 * bilhete sobe para passar por cima do alternador quando precisa. Sem vão
 * ali, tenta a linha do recorte (`data-roda-chao`), e por último a ponta.
 *
 * Terceira arrumação (01/12/2026, Cleber: «deixa a roda mais centralizada no
 * meio da aba; o card da próxima cabine, do outro lado»): a RODA fica no
 * centro da aba, com o pé na linha do recorte; a bilheteria à esquerda dela e
 * o bilhete do embarque (`BilheteDoEmbarque`, painel de LED + ingresso) à
 * direita. Se o centro bate no título, nas abas ou nos filtros, o grupo anda
 * para o lado até achar vão (`roda/lugar.ts`); sem vão nenhum (tela
 * estreita), vai para a ponta da faixa. O letreiro «FELIZ 2027» saiu (o
 * Cleber vai pôr outra coisa ali).
 *
 * A fila é PRÓPRIA da roda (02/12/2026, migration 20261202110000): começa
 * vazia e só gira quem inserir o ticket aqui; a do trenzinho não conta.
 */

const LARGURA_GRUPO = LARG_ESQ + LARGURA_RODA + LARG_DIR;
/** A faixa do alto: só o que falta para a roda caber (nada, se o cabeçalho já dá); na ponta, a roda inteira. */
const FAIXA_MINIMA = 0;
const FAIXA_NA_PONTA = ALTURA_RODA + 10;
/** De quanto em quanto tempo uma cabine passa pela plataforma (s). */
const INTERVALO_S = VOLTA_MS / 1000 / CABINES;

/** «às 08:00» (horário de Brasília). */
const abreAs = (min: number) => `às ${horaDe(min)}`;
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

function useTique(ms: number) {
  const [agora, setAgora] = useState(relogioNatal);
  useEffect(() => {
    const id = window.setInterval(() => setAgora(relogioNatal()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return agora;
}

/** O painel de pontos de LED: o texto corre (ou fica parado, no modo leve). */
function PainelDeLed({ texto, parado, verde }: { texto: string; parado?: boolean; verde?: boolean }) {
  return (
    <div className={cn('vr-led-painel', verde && 'verde')} aria-hidden="true">
      <div className={cn('vr-led-trilho', parado && 'parado')}>
        <span>{texto}</span>
        {!parado && <span>{texto}</span>}
      </div>
    </div>
  );
}

/*
 * O bilhete do embarque (refeito 02/12/2026, Cleber: «tá muito confuso, não sei
 * quando alguém vai sair, quando alguém vai entrar; mostra quem vai ser a
 * próxima dupla a embarcar na próxima cabine que está vindo, e quando a cabine
 * chegar embaixo, troca»).
 *
 * Sempre a PRÓXIMA cabine a chegar na plataforma: quem SOBE nela (o par da
 * volta seguinte), quem DESCE (quem está nela agora) e quanto falta. Quando
 * ela chega, por `EMBARCOU_S` segundos o bilhete mostra «Embarcaram agora» em
 * verde e depois passa para a cabine seguinte. (Antes, a janela de embarque
 * começava 7 s ANTES da chegada e mostrava como «embarcando» a dupla que ia
 * descer.)
 */
const EMBARCOU_S = 4;

function BilheteDoEmbarque({ leve }: { leve: boolean }) {
  const agora = useTique(1000);
  const agenda = useAgendaDoTrem();
  const aberta = rodaAberta(agora, agenda);
  // A próxima cabine a chegar e a que acabou de chegar (há menos de EMBARCOU_S).
  let i = 0, menor = Infinity, chegou = -1;
  for (let k = 0; k < CABINES; k++) {
    const falta = segundosAtePlataforma(agora, k);
    if (falta < menor) { menor = falta; i = k; }
    if (VOLTA_MS / 1000 - falta < EMBARCOU_S) chegou = k;
  }
  const embarcou = chegou >= 0;
  const cab = embarcou ? chegou : i;
  const viagem = viagemDaCabine(agora, cab);
  // Quem está na cabine agora (desce na chegada) e quem sobe nela na chegada.
  const chaveAgora = aberta ? chaveDaVolta(viagem) : null;
  const chaveSobe = aberta ? chaveDaVolta(viagem + 1) : null;
  // As voltas em que as cabines estão agora (as mesmas da roda): todas vazias = esperando a fila.
  const naRoda = aberta ? [...new Set(Array.from({ length: CABINES }, (_, k) => chaveDaVolta(viagemDaCabine(agora, k))))] : [];
  const pedir = [...new Set([...naRoda, ...(chaveAgora === null ? [] : [chaveAgora]), ...(chaveSobe === null ? [] : [chaveSobe])])];
  const cabines = useCabines(pedir);
  const ocupantes = chaveAgora === null ? [] : cabines.get(chaveAgora)?.[cab] ?? [];
  const sorteada = chaveSobe !== null && cabines.has(chaveSobe);
  const sobem = chaveSobe === null ? [] : cabines.get(chaveSobe)?.[cab] ?? [];
  // Embarcou: quem subiu é quem está nela agora. Vindo: quem sobe é o par da volta seguinte.
  const destaque = embarcou ? ocupantes : sobem;
  const esperando = aberta && rodaEsperando(cabines, naRoda) && !destaque.length && !sobem.length;

  if (!agenda) return null;
  if (!aberta) {
    return (
      <div className="vr-bil">
        <PainelDeLed parado={leve} texto={agenda.ativo ? `FECHADA POR HOJE ★ VOLTA ${abreAs(agenda.abreMin).toUpperCase()} ★ ` : 'EM MANUTENÇÃO ★ VOLTA LOGO ★ '} />
        <div className="vr-bil-corpo">
          <div className="vr-bil-num"><small>roda</small><b>💤</b></div>
          <div className="vr-bil-info">
            <p className="vr-bil-grande">{agenda.ativo ? 'Fechada por hoje' : 'Em manutenção'}</p>
            <span className="vr-bil-setor">{agenda.ativo ? `volta ${abreAs(agenda.abreMin)}` : 'volta logo'}</span>
          </div>
        </div>
        <div className="vr-bil-pe">As cabines estão descansando</div>
      </div>
    );
  }
  if (esperando) {
    // Sem par na fila: a roda espera parada (Cleber, 02/12/2026).
    return (
      <div className="vr-bil">
        <PainelDeLed parado={leve} texto="ESPERANDO A FILA ★ 2 PESSOAS DE QUALQUER SETOR GIRAM JUNTAS ★ INSIRA SEU TICKET ★ " />
        <div className="vr-bil-corpo">
          <div className="vr-bil-num"><small>roda</small><b>🎟️</b></div>
          <div className="vr-bil-info">
            <p className="vr-bil-grande">Esperando a fila</p>
            <span className="vr-bil-setor">2 de qualquer setor</span>
          </div>
        </div>
        <div className="vr-bil-pe">Insira seu ticket na bilheteria</div>
      </div>
    );
  }
  const progresso = embarcou ? 1 : Math.max(0, Math.min(1, 1 - menor / INTERVALO_S));
  const nomes = (ps: readonly { nome: string }[]) => ps.map(p => primeiroNome(p.nome)).join(' & ');
  return (
    <div className={cn('vr-bil', embarcou && 'agora')}>
      <PainelDeLed parado={leve} verde={embarcou}
        texto={embarcou ? `EMBARCOU ★ CABINE ${cab + 1} ★ BOA VIAGEM ★ ` : `PRÓXIMO EMBARQUE ★ CABINE ${cab + 1} ★ FELIZ 2027 ★ `} />
      <div key={`${chaveSobe}-${cab}-${embarcou ? 'e' : 'v'}`} className="vr-bil-corpo">
        <div className="vr-bil-num"><small>cabine</small><b>{cab + 1}</b></div>
        <div className="vr-bil-info">
          <span className="vr-bil-rotulo">{embarcou ? 'Embarcaram agora' : 'Vai embarcar'}</span>
          {destaque.length ? (
            <>
              <div className="vr-bil-par">{destaque.map(p => <Foto key={p.id} pessoa={p} eu={false} tamanho={26} />)}</div>
              <p className="vr-bil-nomes">{nomes(destaque)}</p>
              <span className="vr-bil-setor">{setorDaDupla(...destaque) ?? 'Sem setor'}</span>
            </>
          ) : (
            <p className="vr-bil-grande">{embarcou || sorteada ? 'Ninguém (cabine vazia)' : 'Sorteando a dupla…'}</p>
          )}
          {!embarcou && <p className="vr-bil-desce">{ocupantes.length ? <>Desce: <b>{nomes(ocupantes)}</b></> : 'Chega vazia'}</p>}
        </div>
      </div>
      <div className="vr-bil-pe">
        {embarcou ? <><i className="vr-bil-ponto" />cabine {cab + 1} subindo</> : <>chega em {menor}s</>}
        <span className="vr-bil-barra"><i style={{ transform: `scaleX(${progresso.toFixed(3)})` }} /></span>
      </div>
      {!leve && <i className="vr-bil-brilho" aria-hidden="true" />}
    </div>
  );
}

/** As lampadinhas em volta da placa TICKETS (três camadas que correm). */
const LUZES_DA_PLACA: [number, number][] = [
  ...Array.from({ length: 9 }, (_, k): [number, number] => [12 + k * 6, 5]),
  [66, 12],
  ...Array.from({ length: 9 }, (_, k): [number, number] => [60 - k * 6, 21]),
  [6, 12],
];

/** O quiosque da bilheteria, 72 × 88: placa de LED, toldo, guichê aceso. */
function DesenhoDaBilheteria() {
  return (
    <svg viewBox="0 0 72 88" width={72} height={88} aria-hidden="true">
      <defs>
        <linearGradient id="vr-bil-guiche" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF3C9" /><stop offset="1" stopColor="#FFC86B" />
        </linearGradient>
        <linearGradient id="vr-bil-casa" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A3768" /><stop offset="1" stopColor="#141B33" />
        </linearGradient>
      </defs>
      <ellipse cx={36} cy={85} rx={30} ry={3} fill="#000" opacity={0.18} />
      {/* a casinha, com o contorno de neon */}
      <rect x={10} y={36} width={52} height={48} rx={5} fill="url(#vr-bil-casa)" />
      <rect x={10} y={36} width={52} height={48} rx={5} fill="none" stroke="#FF6B9A" strokeWidth={1.3} opacity={0.9} />
      {/* o guichê aceso, com um ingresso saindo */}
      <rect x={17} y={44} width={38} height={22} rx={4} fill="url(#vr-bil-guiche)" />
      <path d="M17 52 H55" stroke="#C68A1E" strokeWidth={0.8} opacity={0.35} />
      <rect x={14} y={66} width={44} height={4} rx={2} fill="#F2C14E" />
      <g transform="translate(42 61) rotate(-12)">
        <rect x={0} y={0} width={14} height={8} rx={1.5} fill="#FF6B9A" />
        <path d="M4.5 0 V8" stroke="#FFFFFF" strokeWidth={0.8} strokeDasharray="1.2 1" />
      </g>
      {/* o toldo listrado, dourado e marinho */}
      <path d="M4 37 L10 25 H62 L68 37 Z" fill="#F2C14E" />
      {[0, 1, 2, 3].map(k => <path key={k} d={`M${16 + k * 12} 25 L${13 + k * 13} 37 H${19.5 + k * 13} L${22 + k * 12} 25 Z`} fill="#24305A" />)}
      <path d="M4 37 Q7.5 41 11 37 Q14.5 41 18 37 Q21.5 41 25 37 Q28.5 41 32 37 Q35.5 41 39 37 Q42.5 41 46 37 Q49.5 41 53 37 Q56.5 41 60 37 Q63.5 41 68 37" fill="#F2C14E" />
      {/* a placa de LED */}
      <rect x={4} y={3} width={64} height={20} rx={5} fill="#06081A" stroke="#F2C14E" strokeWidth={1} />
      <text x={36} y={16.6} textAnchor="middle" fontSize={9} fontWeight={900} letterSpacing={1.6} fill="#FFC54D" fontFamily="ui-monospace, Consolas, monospace">TICKETS</text>
      {LUZES_DA_PLACA.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={1.1} fill="#5B6890" />)}
    </svg>
  );
}

/** As lampadinhas acesas da placa, numa camada (`c`: 0, 1 ou 2). */
function LuzesDaPlaca({ c }: { c: 0 | 1 | 2 }) {
  return (
    <svg className={cn('vr-bilheteria-luzes', ['a', 'b', 'c'][c])} viewBox="0 0 72 88" width={72} height={88} aria-hidden="true">
      {LUZES_DA_PLACA.map(([x, y], k) => k % 3 === c && (
        <g key={k}>
          <circle cx={x} cy={y} r={2.6} fill="#FFE58A" opacity={0.3} />
          <circle cx={x} cy={y} r={1.1} fill="#FFF6D6" />
        </g>
      ))}
    </svg>
  );
}

/** A bilheteria: o ticket da roda (fila própria da roda). */
function Bilheteria({ leve }: { leve: boolean }) {
  const { inscricao, mudando, mudar, reler } = useInscricao('roda');
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const agenda = useAgendaDoTrem();
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);

  /** Entra (ou sai) da fila; devolve se deu certo (o cartão carimba o ingresso). */
  const trocar = async (entrar: boolean): Promise<boolean> => {
    try {
      await mudar(entrar);
      toast.success(entrar ? 'Ticket inserido! Você vai girar na roda-gigante. 🎡' : 'Você saiu da fila da roda-gigante.');
      return true;
    } catch (e) {
      if (e instanceof SemFotoDePerfil) toast.error('Coloque uma foto de perfil para inserir o ticket.');
      else toast.error('Não deu para mudar o ticket agora. Tente de novo.');
      return false;
    }
  };

  return (
    <div ref={raiz} className="relative">
      <button type="button" className="vr-bilheteria" onClick={() => { reler(); setAberto(v => !v); }}
        aria-label="Bilheteria da roda-gigante: inserir o ticket" title="Inserir o ticket">
        {inscricao && !inscricao.inscrito && <span className="vr-bilheteria-balao">Insira seu ticket!</span>}
        <DesenhoDaBilheteria />
        {!leve && <><LuzesDaPlaca c={0} /><LuzesDaPlaca c={1} /><LuzesDaPlaca c={2} /></>}
      </button>
      {aberto && (
        <div className="vr-ticket-novo" style={{ left: 0, top: 'calc(100% + 10px)' }}>
          <CartaoDoTicket inscricao={inscricao} agenda={agenda} mudando={mudando} leve={leve}
            aoInserir={() => trocar(true)} aoSair={() => void trocar(false)}
            aoPorFoto={() => { setAberto(false); window.setTimeout(pedirFotoDoPerfil, 120); }}
            aoAbrirLivro={() => { setAberto(false); abrirLivro('livro'); }} />
        </div>
      )}
    </div>
  );
}

/** Só no `npm run dev`: adianta o relógio até a próxima cabine na plataforma. */
function BotoesDoDev() {
  if (!import.meta.env.DEV) return null;
  return (
    <div className="vr-dev" style={{ left: 230 }}>
      <button type="button" onClick={() => {
        const agora = relogioNatal();
        const s = Math.min(...Array.from({ length: CABINES }, (_, i) => segundosAtePlataforma(agora, i)));
        adiantarRelogioNatalParaTeste(s * 1000 + 200);
      }}>Próximo embarque</button>
    </div>
  );
}

/** Onde o grupo fica: no meio (o centro da roda em `x`, no quadro da faixa), ou na ponta. */
type Lugar = { modo: 'meio'; x: number; y: number; faixa: number; ergue: number } | { modo: 'ponta' };

const visiveis = (el: Element | null | undefined) => (el ? Array.from(el.children).map(f => f.getBoundingClientRect()).filter(r => r.width > 0) : []);

function medir(faixa: HTMLElement): Lugar {
  const main = faixa.closest('main');
  const chao = main?.querySelector<HTMLElement>('[data-roda-chao]');
  if (!main || !chao) return { modo: 'ponta' };
  const cab = main.querySelector<HTMLElement>('[data-roda-cabecalho]');
  const abas = main.querySelector<HTMLElement>('[data-roda-abas]');
  const f = faixa.getBoundingClientRect(), m = main.getBoundingClientRect(), c = chao.getBoundingClientRect();
  // O que já está na página: o título, o alternador de visão, as abas e os dois lados da linha do recorte.
  const caixa = (r: DOMRect): Caixa => ({ l: r.left, r: r.right, t: r.top, b: r.bottom });
  const doCabecalho = [...(cab ? Array.from(cab.children).map(e => e.getBoundingClientRect()) : []), ...visiveis(abas)].filter(r => r.width > 0).map(caixa);
  const doRecorte = Array.from(chao.children).flatMap(e => visiveis(e)).map(caixa);
  const meio = (c.left + c.right) / 2, limites: [number, number] = [m.left + 8, m.right - 8];
  // 1º o pé na linha das abas (a roda no vão do cabeçalho); 2º na linha do recorte.
  const naAba = abas?.getBoundingClientRect();
  let pe = naAba && naAba.width > 0 ? naAba.bottom : c.bottom;
  let achou = naAba && naAba.width > 0 ? centroLivre(meio, pe, limites, doCabecalho, [0, ERGUE_DIR]) : null;
  if (!achou) {
    pe = c.bottom;
    achou = centroLivre(meio, pe, limites, [...doCabecalho, ...doRecorte], [0, ERGUE_DIR]);
  }
  if (!achou) return { modo: 'ponta' };
  const deslocamento = pe - f.bottom;
  return {
    modo: 'meio',
    x: Math.round(achou.cx - f.left),
    y: Math.round(deslocamento),
    faixa: Math.max(FAIXA_MINIMA, Math.ceil(ALTURA_RODA + 6 - deslocamento)),
    ergue: achou.ergue,
  };
}

/** A bilheteria, a roda e o bilhete do embarque, lado a lado. */
function Grupo({ meuId, leve, ergue = 0 }: { meuId: string | null; leve: boolean; ergue?: number }) {
  return (
    <div className="vr-grupo" style={{ width: LARGURA_GRUPO, height: ALTURA_RODA }}>
      <div className="vr-grupo-lado esq" style={{ width: LARG_ESQ, height: ALT_ESQ }}><Bilheteria leve={leve} /></div>
      <RodaGigante meuId={meuId} leve={leve} />
      <div className="vr-grupo-lado dir" style={{ width: LARG_DIR, height: ALT_DIR + ergue, paddingBottom: ergue + 2 }}><BilheteDoEmbarque leve={leve} /></div>
    </div>
  );
}

export function FaixaDaRoda({ meuId, leve }: { meuId: string | null; leve: boolean }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<Lugar | null>(null);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const atualizar = () => {
      const l = medir(el);
      setLugar(v => (JSON.stringify(v) === JSON.stringify(l) ? v : l));
    };
    atualizar();
    // A página muda sem mudar de tamanho (abas que aparecem, «carregando…»): remede de vez em quando.
    const id = window.setInterval(atualizar, 1200);
    const main = el.closest('main');
    const ro = new ResizeObserver(atualizar);
    if (main) ro.observe(main);
    window.addEventListener('resize', atualizar);
    return () => { window.clearInterval(id); ro.disconnect(); window.removeEventListener('resize', atualizar); };
  }, []);

  const altura = !lugar ? FAIXA_MINIMA : lugar.modo === 'meio' ? lugar.faixa : FAIXA_NA_PONTA;
  return (
    <div ref={raiz} className="vr-faixa" style={{ height: altura }}>
      {lugar?.modo === 'ponta' && <div className="vr-faixa-chao" />}
      <BotoesDoDev />
      {lugar?.modo === 'ponta' && (
        <div className="relative mx-auto h-full max-w-[1400px] px-6">
          <div className="absolute right-6" style={{ bottom: 0 }}><Grupo meuId={meuId} leve={leve} /></div>
        </div>
      )}
      {/* No meio: a roda no vão do cabeçalho, com o pé na linha das abas (ou na do recorte). */}
      {lugar?.modo === 'meio' && (
        <div className="vr-grupo-no-meio" style={{ left: lugar.x - LARG_ESQ - LARGURA_RODA / 2, top: altura + lugar.y - ALTURA_RODA }}>
          <Grupo meuId={meuId} leve={leve} ergue={lugar.ergue} />
        </div>
      )}
    </div>
  );
}
