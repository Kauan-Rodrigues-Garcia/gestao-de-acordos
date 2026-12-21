/**
 * PalcoBatalha.tsx — a batalha inteira numa peça só, no palco de 1920×1080.
 *
 * A mesma na TV, no computador de quem joga e na prévia do líder: muda só quem
 * pode clicar. Cada acontecimento vira uma cena com hora marcada pelo relógio do
 * banco (`roteiro.ts`), então todas as telas mostram a mesma coisa juntas. O que
 * aparece ANDA ATRÁS do real: o número de acertos só sobe quando o foguete cai.
 *
 * Quem liga a tela no meio da partida vê como está, sem reprise.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { logger } from '@/lib/logger';
import { desenharBarco, desenharMina, NOME_DO_TESOURO, NOMES_DOS_BARCOS } from './arte/navios';
import { desenharOnda, LUZ_DO_FAROL } from './arte/cenario';
import { Motor } from './motor';
import {
  acharamTesouro, afundadosPorTamanho, casaEm, centro, comoFoi, geometria, nomeCurto, nomeDaCasa, primeiroNome, soNaTv,
} from './regras';
import { aquiQuando, ate, horaDoBanco } from './relogio';
import { noTempo, programa, ROLETA_MS, type Item, type TiroNoAr } from './roteiro';
import { prepararSons, tocar, type Som } from './som';
import type { EstadoBatalha, Gente, NaFila, NaVez, Premio, ResultadoTiro, RespostaTiro, VezFeita } from './tipos';
import './batalha.css';

export interface PropsDoPalco {
  estado: EstadoBatalha;
  /** `tv`: qualquer um clica por quem está na vez. `jogador`: só na vez dela. `espiar`: só olha. */
  modo: 'tv' | 'jogador' | 'espiar';
  meuId?: string;
  bandeiras: 'sempre' | 'nunca' | 'as-vezes';
  som: boolean;
  /** A mira de quem está jogando de outro computador. */
  miraDeFora?: { casa: number; chave: number } | null;
  /** O tiro que o aviso já contou e a leitura ainda não trouxe. */
  noAr?: TiroNoAr | null;
  /** Ligado, o clique põe bandeirinha mesmo sendo a vez da pessoa. */
  marcando?: boolean;
  aoAtirar?: (vezId: string, casa: number) => Promise<RespostaTiro>;
  aoMirar?: (casa: number) => void;
  aoBandeira?: (casa: number) => Promise<{ ok: boolean; motivo?: string }>;
  style?: CSSProperties;
}

type Cena =
  | { tipo: 'grito'; r: ResultadoTiro; tesouro: boolean; casa: number; chave: number; dura: number }
  | { tipo: 'resultado'; feita: VezFeita; premios: Premio[]; sorteio: boolean; decorrido: number }
  | { tipo: 'vez'; vez: NaVez; minha: boolean; naTv: boolean }
  | { tipo: 'mar' }
  | { tipo: 'limpo' };

const GRITO: Record<ResultadoTiro, { texto: string; cor: string; som: Som }> = {
  agua: { texto: 'ÁGUA!', cor: '#9be8ff', som: 'agua' },
  acerto: { texto: 'ACERTOU!', cor: '#ffd23e', som: 'acerto' },
  afundou: { texto: 'AFUNDOU!', cor: '#ff7a3c', som: 'afundou' },
  bomba: { texto: 'BOMBA!', cor: '#ff5a6a', som: 'bomba' },
};
/** Cena que só teria este resto: quem chegou tarde vê direto como ficou. */
const QUASE_NADA_MS = 500;
/** Chamada que chegou atrasada ainda aparece, por este tempo: ninguém joga sem a TV ter anunciado. */
const CHAMADA_ATRASADA_MS = 1800;

export const PalcoBatalha = memo(function PalcoBatalha(props: PropsDoPalco) {
  const { estado, modo, meuId, bandeiras, marcando, aoAtirar, aoMirar, aoBandeira, miraDeFora, noAr = null, style } = props;
  const geo = useMemo(() => geometria(estado.partida.linhas, estado.partida.colunas), [estado.partida.linhas, estado.partida.colunas]);

  const caixaRef = useRef<HTMLDivElement>(null);
  const tremeRef = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLCanvasElement>(null), ceu = useRef<HTMLCanvasElement>(null);
  const mesa = useRef<HTMLCanvasElement>(null), vivoRef = useRef<HTMLCanvasElement>(null);
  const motor = useRef<Motor | null>(null);
  const [escala, setEscala] = useState(0);

  // ── O que a tela mostra (atrás do real) ──
  const [mostrado, setMostrado] = useState(() => noTempo(estado, horaDoBanco()).visto);
  const mostradoRef = useRef(mostrado);
  const [cena, setCena] = useState<Cena | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [alvo, setAlvo] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  /** A casa travada na mira: do clique (ou do aviso) até o foguete cair. */
  const [noAlvo, setNoAlvo] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const somRef = useRef(props.som);
  somRef.current = props.som;
  const meuIdRef = useRef(meuId);
  meuIdRef.current = meuId;

  // ── As camadas ──
  useLayoutEffect(() => {
    const el = caixaRef.current!;
    const m = new Motor({ fundo: fundo.current!, ceu: ceu.current!, mesa: mesa.current!, vivo: vivoRef.current! }, geo,
      (x, y) => { if (tremeRef.current) tremeRef.current.style.transform = x || y ? `translate3d(${x}px, ${y}px, 0)` : ''; });
    motor.current = m;
    m.pintar(mostradoRef.current.tiros, mostradoRef.current.afundados);
    let antes = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const medir = () => {
      const k = Math.min(el.clientWidth / 1920, el.clientHeight / 1080);
      if (!k) return;
      setEscala(k);
      // Redesenhar o cenário custa: durante o arrasto da janela, só o CSS acompanha.
      clearTimeout(timer);
      const aplicar = () => { antes = k; m.redimensionar(k * Math.min(window.devicePixelRatio || 1, 1.5)); };
      if (!antes) aplicar(); else if (Math.abs(k - antes) > 0.01) timer = setTimeout(aplicar, 180);
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    let ligado = true;
    void Promise.all([document.fonts.load('30px "Lilita One"'), document.fonts.load('700 30px "Baloo 2"')]).then(() => { if (ligado) m.repintar(); }, () => {});
    return () => { ligado = false; clearTimeout(timer); obs.disconnect(); m.destruir(); motor.current = null; };
  }, [geo]);

  useEffect(() => { if (props.som) prepararSons(); }, [props.som]);

  // ── O roteiro: uma cena de cada vez, na hora marcada (`roteiro.ts`) ──
  const estadoRef = useRef(estado), noArRef = useRef(noAr);
  estadoRef.current = estado; noArRef.current = noAr;
  const passados = useRef(new Set<string>());
  const correndo = useRef(false);
  const rodada = useRef(0);
  const chegou = useRef<(() => void) | null>(null);
  const primeira = useRef(true);

  /** Põe na tela o que todo mundo está vendo a esta hora. */
  const mostrar = useCallback((hora = horaDoBanco()) => {
    const e = estadoRef.current, { visto } = noTempo(e, hora);
    if (visto !== e && visto.tiros.length < e.tiros.length) {
      // A bandeirinha só sai quando o foguete cai em cima dela.
      const voando = new Set(e.tiros.slice(visto.tiros.length).map(t => t.casa));
      const ficam = mostradoRef.current.bandeiras.filter(b => voando.has(b.casa));
      if (ficam.length) visto.bandeiras = [...visto.bandeiras, ...ficam];
    }
    mostradoRef.current = visto;
    motor.current?.pintar(visto.tiros, visto.afundados);
    setMostrado(visto);
  }, []);

  const correr = useCallback(async () => {
    if (correndo.current) return;
    correndo.current = true;
    const esta = rodada.current, parou = () => rodada.current !== esta;
    const som = (s: Som, marcada: number) => { if (somRef.current && horaDoBanco() - marcada < 500) tocar(s); };
    // Quem liga a tela no meio da partida vê como está, sem reprise.
    if (primeira.current) for (const i of programa(estadoRef.current)) if (i.fim <= horaDoBanco()) passados.current.add(i.chave);
    primeira.current = false;
    const atirou = (vezId: string) => {
      const { tiros, partida } = estadoRef.current, voando = noArRef.current;
      return tiros.some(t => t.vez === vezId) || (!!voando && voando.mar === partida.mar && voando.n > (tiros[tiros.length - 1]?.n ?? 0));
    };
    /** A chamada de quem AINDA está na vez e não atirou vale mesmo atrasada. */
    const aindaVale = (i: Item) => i.tipo === 'vez' && estadoRef.current.vez?.id === i.vez.id && !atirou(i.vez.id);
    const proximo = () => programa(estadoRef.current, noArRef.current).find(i => {
      if (passados.current.has(i.chave)) return false;
      if (i.fim > horaDoBanco() + QUASE_NADA_MS || aindaVale(i)) return true;
      passados.current.add(i.chave);
      return false;
    });
    const encenar = async (i: Item): Promise<void> => {
      const { chave } = i;
      setOcupado(true);
      if (i.tipo === 'tiro') setNoAlvo(i.casa);
      await ate(i.inicio);
      if (parou()) return;
      // A aba dormiu com a cena marcada: mostra direto como ficou.
      const atrasada = i.fim - horaDoBanco() < CHAMADA_ATRASADA_MS && aindaVale(i);
      if (i.fim - horaDoBanco() < QUASE_NADA_MS && i.tipo !== 'tiro' && !atrasada) { mostrar(); return; }
      const decorrido = Math.max(0, horaDoBanco() - i.inicio);
      if (i.tipo === 'tiro') {
        const { casa, impacto } = i;
        if (horaDoBanco() < impacto - 150) {
          som('foguete', i.inicio);
          motor.current?.foguete({ x: 1640, y: 250 }, casa, aquiQuando(i.inicio), aquiQuando(impacto));
        }
        await ate(impacto);
        // O foguete saiu pelo aviso; se a leitura ainda não trouxe o resultado, espera por ela.
        let certo: Item | undefined;
        for (let k = 0; k < 8 && !parou(); k++) {
          certo = programa(estadoRef.current).find(x => x.chave === chave);
          if (certo) break;
          await Promise.race([new Promise<void>(r => { chegou.current = r; }), new Promise<void>(r => { setTimeout(r, 500); })]);
        }
        if (parou()) return;
        setNoAlvo(null);
        if (certo?.tipo === 'tiro' && certo.tiro) {
          const { tiro, revela, fim } = certo, g = GRITO[tiro.r];
          if (fim - horaDoBanco() > QUASE_NADA_MS) {
            const afundado = estadoRef.current.afundados.find(a => a.n === tiro.n);
            motor.current?.impacto(casa, tiro.r, afundado);
            som(g.som, impacto);
            await ate(revela);
            if (parou()) return;
            mostrar(Math.max(revela, horaDoBanco()));
            setCena({ tipo: 'grito', r: tiro.r, tesouro: !!afundado?.especial, casa, chave: tiro.n, dura: fim - revela });
            await ate(fim);
          }
        }
      } else if (i.tipo === 'resultado') {
        setCena({ tipo: 'resultado', feita: i.feita, premios: estadoRef.current.premios, sorteio: i.sorteio, decorrido });
        if (i.sorteio) { som('tambor', i.inicio); await ate(i.revela); }
        if (parou()) return;
        mostrar(Math.max(i.revela, horaDoBanco()));
        if (i.feita.acertos > 0) { som('premio', i.revela); motor.current?.chuvaDePapel(i.feita.especial ? 130 : 70); }
        await ate(i.fim);
      } else {
        mostrar(Math.max(i.revela, horaDoBanco()));
        if (i.tipo === 'vez') {
          som('vez', atrasada ? horaDoBanco() : i.inicio);
          setCena({ tipo: 'vez', vez: i.vez, minha: i.vez.perfil_id === meuIdRef.current, naTv: soNaTv(estadoRef.current.partida) });
          if (atrasada) {
            // Se a pessoa atirar no meio, o letreiro sai da frente do foguete.
            const acaba = horaDoBanco() + CHAMADA_ATRASADA_MS;
            while (horaDoBanco() < acaba && !atirou(i.vez.id) && !parou()) {
              await Promise.race([ate(acaba), new Promise<void>(r => { chegou.current = r; })]);
            }
            return;
          }
        } else if (i.tipo === 'mar') {
          setCena({ tipo: 'mar' });
          motor.current?.show(6);
        } else {
          setCena({ tipo: 'limpo' });
          som('premio', i.inicio);
          motor.current?.chuvaDePapel(110);
        }
        await ate(i.fim);
      }
    };
    for (let i = proximo(); i; i = proximo()) {
      // Uma cena que falhe não pode calar as próximas.
      try { await encenar(i); } catch (erro) { logger.warn('[batalha] cena falhou', i.tipo, erro); setNoAlvo(null); }
      if (parou()) return;
      setCena(null);
      passados.current.add(i.chave);
    }
    correndo.current = false;
    setOcupado(false);
    mostrar();
  }, [mostrar]);

  useEffect(() => () => { rodada.current++; correndo.current = false; }, []);
  useEffect(() => {
    mostrar();
    chegou.current?.();
    void correr();
  }, [estado, noAr, mostrar, correr]);

  const telaCheia = cena != null && cena.tipo !== 'grito' && cena.tipo !== 'vez';
  useEffect(() => { motor.current?.festa(telaCheia); }, [telaCheia]);

  // ── Clicar ──
  const vez = mostrado.vez;
  const pausada = mostrado.partida.pausada;
  const minhaVez = !!vez && !pausada && (modo === 'tv' || (modo === 'jogador' && vez.perfil_id === meuId));
  const atira = minhaVez && !marcando && !ocupado && !enviando && noAlvo == null;
  const marca = modo === 'jogador' && !atira && !!aoBandeira && !enviando && (!minhaVez || !!marcando);

  // Perdeu a vez (o líder adiou, a chance acabou): a mira some junto.
  const vezId = vez?.id ?? null;
  useEffect(() => { setAlvo(null); }, [vezId, atira]);

  // A mira de quem joga de outro computador: some no tiro e na troca de vez.
  const [vista, setVista] = useState<number | null>(null);
  useEffect(() => { if (miraDeFora && !correndo.current) setVista(miraDeFora.casa); }, [miraDeFora]);
  useEffect(() => { if (ocupado) setVista(null); }, [ocupado, vezId]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3200);
    return () => clearTimeout(t);
  }, [aviso]);

  const fogo = async (casa: number) => {
    if (!vez || !aoAtirar || enviando) return;
    setEnviando(true);
    setNoAlvo(casa);
    try {
      const r = await aoAtirar(vez.id, casa);
      if (!r.ok) { setAviso(r.motivo ?? 'Não deu para atirar.'); setNoAlvo(null); }
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Sem conexão. Tente de novo.');
      setNoAlvo(null);
    } finally {
      setEnviando(false);
    }
  };

  const casaDoMouse = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = geo.largura / r.width;
    return casaEm(geo, geo.x + (e.clientX - r.left) * k, geo.y + (e.clientY - r.top) * k);
  };
  const clicar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const casa = casaDoMouse(e);
    if (casa == null || mostrado.tiros.some(t => t.casa === casa)) return;
    if (marca) { void aoBandeira!(casa).then(r => { if (!r.ok) setAviso(r.motivo ?? 'Não deu para marcar.'); }, () => setAviso('Sem conexão. Tente de novo.')); return; }
    if (!atira) return;
    if (alvo === casa) { void fogo(casa); return; }
    setAlvo(casa);
    aoMirar?.(casa);
  };

  // ── Bandeirinhas: na TV, só de vez em quando ──
  const [piscaBandeira, setPiscaBandeira] = useState(false);
  useEffect(() => {
    if (bandeiras !== 'as-vezes') return;
    let t: ReturnType<typeof setTimeout>;
    const ciclo = (mostra: boolean) => { setPiscaBandeira(mostra); t = setTimeout(() => ciclo(!mostra), mostra ? 10_000 : 35_000); };
    t = setTimeout(() => ciclo(true), 8_000);
    return () => clearTimeout(t);
  }, [bandeiras]);
  const comBandeira = mostrado.bandeiras.length > 0 && (bandeiras === 'sempre' || (bandeiras === 'as-vezes' && piscaBandeira && !ocupado));

  // ── O mouse da TV some quando ninguém mexe ──
  const [mouse, setMouse] = useState(false);
  const timerMouse = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timerMouse.current), []);
  const mexeu = () => {
    if (modo !== 'tv') return;
    setMouse(true);
    clearTimeout(timerMouse.current);
    timerMouse.current = setTimeout(() => setMouse(false), 5000);
  };

  const mira = atira && alvo != null ? centro(geo, alvo) : null;
  const naMira = noAlvo != null ? noAlvo : atira && alvo != null ? alvo : !ocupado && vez && !mostrado.tiros.some(t => t.casa === vista) ? vista : null;
  const cheio = { width: 1920, height: 1080 } as const;

  return (
    <div ref={caixaRef} className={`naval-palco${modo === 'tv' && !mouse ? ' naval-sem-mouse' : ''}`} style={style} data-anima-sempre data-nao-pausa onPointerMove={mexeu}>
      <div className="naval-mesa" style={{ transform: `translate(-50%, -50%) scale(${escala})`, visibility: escala ? 'visible' : 'hidden' }}>
        <div ref={tremeRef} className="naval-treme">
          <canvas ref={fundo} style={cheio} />
          <canvas ref={ceu} style={{ width: 1920, height: 330 }} />
          <span className="naval-facho" style={{ left: LUZ_DO_FAROL.x, top: LUZ_DO_FAROL.y - 75 }} />
          <Onda y={246} altura={44} periodo={120} segundos={13} cor="rgba(31,90,166,.75)" crista="rgba(190,228,255,.5)" />
          <Onda y={1012} altura={84} periodo={240} segundos={9} cor="rgba(13,60,122,.9)" crista="rgba(150,214,255,.55)" />
          <canvas ref={mesa} style={cheio} />

          <div className="naval-titulo">
            <div className="naval-letra">Batalha <span>Naval</span></div>
          </div>

          {comBandeira && mostrado.bandeiras.map(b => (
            <Bandeirinha key={b.casa} pessoas={b.pessoas} minha={!!meuId && b.pessoas.some(p => p.id === meuId)} casa={geo.casa} {...centro(geo, b.casa)} />
          ))}

          <div className="naval-placas">
            <PlacaDaVez vez={vez} pausada={pausada} limpo={mostrado.partida.mar_limpo} meuId={meuId} atira={atira} />
            <PlacaDaFila fila={mostrado.fila} meuId={meuId} />
            <PlacaDasJogadas estado={mostrado} meuId={meuId} />
            <PlacaDaFrota estado={mostrado} />
          </div>

          <div
            className="naval-campo" data-atira={atira || undefined} data-parado={(!atira && !marca) || undefined}
            role="application" aria-label="Tabuleiro da Batalha Naval"
            style={{ left: geo.x, top: geo.y, width: geo.largura, height: geo.altura }}
            onPointerDown={clicar}
            onPointerMove={e => motor.current?.passar(atira || marca ? casaDoMouse(e) : null)}
            onPointerLeave={() => motor.current?.passar(null)}
          />
          {naMira != null && <Mira {...centro(geo, naMira)} casa={geo.casa} travada={noAlvo != null} />}
          <canvas ref={vivoRef} style={{ ...cheio, zIndex: telaCheia ? 6 : undefined }} />

          {mira && alvo != null && (
            <button type="button" className="naval-fogo" disabled={enviando} onClick={() => void fogo(alvo)}
              style={{ left: Math.min(Math.max(mira.x, geo.x + 110), geo.x + geo.largura - 110), top: mira.y + (alvo < geo.colunas * 2 ? 1 : -1) * (geo.casa * 0.5 + 62) }}>
              Fogo em {nomeDaCasa(alvo, geo.colunas)}!
            </button>
          )}
          {aviso ? <div className="naval-dica naval-aviso" role="alert">{aviso}</div>
            : comBandeira && bandeiras === 'as-vezes' ? <div className="naval-palpites">Os palpites da galera!</div>
              : null}

          {pausada && !cena && <div className="naval-pausa">Pausa no mar<small>A liderança já volta com a batalha</small></div>}
          {cena && <CenaNaTela cena={cena} geo={geo} regra={mostrado.partida.premio_modo} />}
        </div>
      </div>
    </div>
  );
});

// ── As placas ────────────────────────────────────────────────────────────────

export function Foto({ pessoa, tamanho }: { pessoa: { nome: string; foto: string | null }; tamanho: number }) {
  const [falhou, setFalhou] = useState(false);
  const iniciais = pessoa.nome.trim().split(/\s+/).filter((_, i, a) => i === 0 || i === a.length - 1).map(p => p[0]).join('').toUpperCase();
  return (
    <span className="naval-foto" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.4, borderWidth: Math.max(2, tamanho * 0.035) }}>
      {pessoa.foto && !falhou ? <img src={pessoa.foto} alt="" decoding="async" draggable={false} onError={() => setFalhou(true)} /> : iniciais}
    </span>
  );
}

function PlacaDaVez({ vez, pausada, limpo, meuId, atira }: { vez: NaVez | null; pausada: boolean; limpo: boolean; meuId?: string; atira: boolean }) {
  if (!vez) {
    return (
      <div className="naval-placa naval-da-vez" data-vazia>
        <div className="naval-faixa">Mar calmo</div>
        <IconeBarco tamanho={1} largura={128} />
        <div className="naval-quem">
          <div className="naval-nome">{limpo ? 'Frota afundada!' : 'Quem é o próximo?'}</div>
          <div className="naval-motivo">{limpo ? 'Esperando a liderança esconder os barcos de novo.' : 'A liderança chama quem ganhar uma chance.'}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="naval-placa naval-da-vez">
      <div className="naval-faixa">{pausada ? 'Pausado' : vez.perfil_id === meuId ? 'É a sua vez!' : 'Jogando agora'}</div>
      <div className="naval-boia" style={{ width: 148, height: 148 }}><Foto key={vez.perfil_id} pessoa={vez} tamanho={106} /></div>
      <div className="naval-quem">
        <div className="naval-nome">{nomeCurto(vez.nome)}</div>
        {vez.motivo && <div className="naval-motivo">{vez.motivo}</div>}
        {vez.acertos > 0 && (
          <div className="naval-pontos">
            {Array.from({ length: Math.min(vez.acertos, 4) }, (_, i) => <span key={i} className="naval-ponto" />)} {vez.acertos} {vez.acertos === 1 ? 'acerto' : 'acertos'}
          </div>
        )}
      </div>
      {atira && <div className="naval-como">Um clique mira, outro atira!</div>}
    </div>
  );
}

const PlacaDaFila = memo(function PlacaDaFila({ fila, meuId }: { fila: NaFila[]; meuId?: string }) {
  const cabem = 3, linhas = fila.slice(0, fila.length > cabem ? cabem - 1 : cabem);
  return (
    <div className="naval-placa naval-lista" style={{ height: 244 }}>
      <div className="naval-faixa" style={{ background: '#1483bd' }}>Próximos</div>
      {linhas.map((f, i) => (
        <div key={f.id} className="naval-linha" style={{ animationDelay: `${i * 60}ms` }}>
          <span className="naval-num">{i + 1}</span>
          <Foto pessoa={f} tamanho={44} />
          <div className="naval-texto"><b>{f.perfil_id === meuId ? 'Você' : nomeCurto(f.nome)}</b>{f.motivo && <small>{f.motivo}</small>}</div>
        </div>
      ))}
      {fila.length > cabem && <div className="naval-linha" style={{ justifyContent: 'center', color: '#6a5a7d' }}>e mais {fila.length - linhas.length} na fila</div>}
      {!fila.length && <div className="naval-motivo" style={{ textAlign: 'center', marginTop: 44 }}>Ninguém na fila ainda.</div>}
    </div>
  );
});

/** As últimas chances: quem acertou, quem errou, onde atirou e o que ganhou. */
const PlacaDasJogadas = memo(function PlacaDasJogadas({ estado, meuId }: { estado: EstadoBatalha; meuId?: string }) {
  return (
    <div className="naval-placa naval-lista" style={{ flex: 1, minHeight: 0 }}>
      <div className="naval-faixa" style={{ background: '#7a4bc9' }}>Últimas jogadas</div>
      {estado.feitas.slice(0, 4).map(f => {
        const { texto, tom } = comoFoi(f);
        const casas = estado.tiros.filter(t => t.vez === f.id).map(t => nomeDaCasa(t.casa, estado.partida.colunas));
        return (
          <div key={f.id} className="naval-linha">
            <Foto pessoa={f} tamanho={44} />
            <div className="naval-texto">
              <b>{f.perfil_id === meuId ? 'Você' : nomeCurto(f.nome)}</b>
              {f.premio ? <small>Ganhou {f.premio}</small> : casas.length > 0 && <small>Atirou em {casas.join(', ')}</small>}
            </div>
            <span className="naval-selo" data-tom={tom}>{texto}</span>
          </div>
        );
      })}
      {!estado.feitas.length && <div className="naval-motivo" style={{ textAlign: 'center', marginTop: 62 }}>Ninguém atirou ainda.</div>}
    </div>
  );
});

function PlacaDaFrota({ estado }: { estado: EstadoBatalha }) {
  const foram = afundadosPorTamanho(estado), bombas = estado.tiros.filter(t => t.r === 'bomba').length, achado = acharamTesouro(estado);
  return (
    <div className="naval-placa naval-frota">
      <div className="naval-faixa" style={{ background: '#1d9a66' }}>Ainda escondidos</div>
      {estado.partida.frota.map((q, i) => q > 0 && (
        <div key={i} className="naval-frota-item" data-acabou={foram[i] >= q || undefined} title={NOMES_DOS_BARCOS[i]}>
          <IconeBarco tamanho={i + 1} largura={[40, 62, 84, 108][i]} /><span>{q - foram[i]}</span>
        </div>
      ))}
      {estado.partida.bombas > 0 && (
        <div className="naval-frota-item" data-acabou={bombas >= estado.partida.bombas || undefined} title="Bombas">
          <IconeBarco tamanho={0} largura={40} /><span>{estado.partida.bombas - bombas}</span>
        </div>
      )}
      {estado.partida.tesouro && (
        <div className="naval-frota-item" data-tesouro data-acabou={achado || undefined} title={NOME_DO_TESOURO}>
          <IconeBarco tamanho={1} especial largura={46} /><span>{achado ? 0 : 1}</span>
        </div>
      )}
    </div>
  );
}

/** Um barco da frota em miniatura (0 = a mina). */
export function IconeBarco({ tamanho, largura, especial = false }: { tamanho: number; largura: number; especial?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const casas = Math.max(1, tamanho), altura = Math.round((largura / casas) * 1.12);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, k = 2;
    c.width = largura * k; c.height = altura * k;
    g.setTransform(k, 0, 0, k, 0, 0);
    if (tamanho === 0) desenharMina(g, largura / 2, altura / 2, largura * 0.3);
    else desenharBarco(g, tamanho, largura / 2, altura / 2, (largura / casas) * 0.98, false, 0, especial);
  }, [tamanho, largura, altura, casas, especial]);
  return <canvas ref={ref} style={{ position: 'static', width: largura, height: altura, flex: 'none' }} />;
}

function Bandeirinha({ pessoas, minha, casa, x, y }: { pessoas: Gente[]; minha: boolean; casa: number; x: number; y: number }) {
  const l = casa * 0.82, p = pessoas[pessoas.length - 1];
  return (
    <div className="naval-bandeira" data-minha={minha || undefined} title={pessoas.map(q => q.nome).join(', ')}
      style={{ left: x - l / 2, top: y - l * 0.56, width: l, height: l, animationDelay: `${(Math.round(x) % 7) * 50}ms` }}>
      <i />
      <b style={{ fontSize: casa * 0.32, color: minha ? '#fff' : undefined }}>{p.foto ? <img src={p.foto} alt="" draggable={false} /> : primeiroNome(p.nome)[0]}</b>
      {pessoas.length > 1 && <em>{pessoas.length}</em>}
    </div>
  );
}

/** Em CSS de propósito: a pessoa pode pensar um minuto com a mira na tela, e assim ela não custa quadro de canvas. */
function Mira({ x, y, casa, travada }: { x: number; y: number; casa: number; travada: boolean }) {
  const l = casa * 1.5;
  return (
    <div className="naval-mira" data-travada={travada || undefined} style={{ width: l, height: l, transform: `translate3d(${x - l / 2}px, ${y - l / 2}px, 0)` }}>
      <svg viewBox="-50 -50 100 100" width={l} height={l}>
        {[['#1a1430', 11], ['#ff4d5e', 5.5]].map(([cor, w]) => (
          <g key={cor} stroke={cor as string} strokeWidth={w} strokeLinecap="round" fill="none">
            <circle r="34" pathLength="4" strokeDasharray=".72 .28" />
            <path d="M0-40V-16M0 16V40M-40 0H-16M16 0H40" />
          </g>
        ))}
        <circle r="5" fill="#ffd23e" stroke="#1a1430" strokeWidth="3" />
      </svg>
    </div>
  );
}

function Onda({ y, altura, periodo, segundos, cor, crista }: { y: number; altura: number; periodo: number; segundos: number; cor: string; crista: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = 2160; c.height = altura;
    desenharOnda(c.getContext('2d')!, 2160, altura, periodo, cor, crista);
    return () => { c.width = 0; };
  }, [altura, periodo, cor, crista]);
  return <canvas ref={ref} className="naval-onda" style={{ top: y, left: -240, width: 2160, height: altura, animationDuration: `${segundos}s` }} />;
}

// ── As cenas ─────────────────────────────────────────────────────────────────

function CenaNaTela({ cena, geo, regra }: { cena: Cena; geo: ReturnType<typeof geometria>; regra: 'manual' | 'sorteio' }) {
  if (cena.tipo === 'grito') {
    const { x, y } = centro(geo, cena.casa), g = cena.tesouro ? { texto: 'TESOURO!', cor: '#ffd23e' } : GRITO[cena.r];
    return (
      <div key={cena.chave} className="naval-grito" style={{ left: Math.min(Math.max(x, 470), 1230), top: y > 560 ? y - 190 : y + 190 }}>
        <span className="naval-letra" style={{ color: g.cor, animationDuration: `${cena.dura}ms` }}>{g.texto}</span>
      </div>
    );
  }
  if (cena.tipo === 'vez') {
    return (
      <div className="naval-vez"><div>
        <div className="naval-boia" style={{ width: 270, height: 270 }}><Foto pessoa={cena.vez} tamanho={198} /></div>
        <div className="naval-letra"><small>{cena.minha ? 'É a sua vez!' : cena.naTv ? 'Venha jogar aqui na TV!' : 'Agora é a vez de'}</small>{nomeCurto(cena.vez.nome)}</div>
      </div></div>
    );
  }
  if (cena.tipo === 'mar' || cena.tipo === 'limpo') {
    return (
      <div className="naval-cena"><div className="naval-veu" /><div className="naval-raios" />
        <div className="naval-cartaz">
          <IconeBarco tamanho={4} largura={560} />
          <div className="naval-letra" style={{ marginTop: 20 }}>{cena.tipo === 'mar' ? 'Novo mar!' : 'Frota afundada!'}</div>
          <p>{cena.tipo === 'mar' ? 'Os barcos trocaram de lugar. Ninguém sabe onde estão.' : 'Vocês acharam todos os barcos. Que tripulação!'}</p>
        </div>
      </div>
    );
  }
  return <CenaResultado key={cena.feita.id} feita={cena.feita} premios={cena.premios} sorteio={cena.sorteio} decorrido={cena.decorrido} manual={regra === 'manual'} />;
}

function CenaResultado({ feita, premios, sorteio, decorrido, manual }: { feita: VezFeita; premios: Premio[]; sorteio: boolean; decorrido: number; manual: boolean }) {
  const [girou, setGirou] = useState(!sorteio);
  useEffect(() => {
    if (!sorteio) return;
    const t = setTimeout(() => setGirou(true), Math.max(0, ROLETA_MS - decorrido));
    return () => clearTimeout(t);
  }, [sorteio, decorrido]);
  const nome = primeiroNome(feita.nome), ganhou = feita.acertos > 0;

  if (!ganhou) {
    return (
      <div className="naval-cena"><div className="naval-veu" />
        <div className="naval-cartaz">
          <div className="naval-boia" style={{ width: 250, height: 250, marginBottom: 26 }}><Foto pessoa={feita} tamanho={182} /></div>
          <div className="naval-letra">Não foi dessa vez, {nome}!</div>
          <p>{feita.fim === 'bomba' ? 'Tinha uma bomba no caminho.' : 'Só água. A próxima chance vem aí.'}</p>
        </div>
      </div>
    );
  }
  if (feita.especial) {
    return (
      <div className="naval-cena" data-tesouro><div className="naval-veu" /><div className="naval-raios" />
        <div className="naval-cartaz">
          <div className="naval-do-tesouro"><div className="naval-boia" style={{ width: 230, height: 230 }}><Foto pessoa={feita} tamanho={168} /></div><IconeBarco tamanho={1} especial largura={300} /></div>
          <div className="naval-letra">{nome} achou o tesouro!</div>
          {feita.premio ? <><p>O prêmio maior desta batalha:</p><div className="naval-premio">{feita.premio}</div></> : <p>O prêmio maior é seu. Fale com a liderança para receber.</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="naval-cena"><div className="naval-veu" />{girou && <div className="naval-raios" />}
      <div className="naval-cartaz">
        <div className="naval-boia" style={{ width: 230, height: 230, marginBottom: 20 }}><Foto pessoa={feita} tamanho={168} /></div>
        <div className="naval-letra">{girou ? `${nome} ganhou!` : `${nome} acertou ${feita.acertos}!`}</div>
        {sorteio && !girou && <Roleta decorrido={decorrido} premio={feita.premio!} nivel={feita.nivel} premios={premios} />}
        {girou && feita.premio && <div className="naval-premio">{feita.premio}</div>}
        {girou && !feita.premio && <p>{feita.acertos === 1 ? 'Um acerto' : `${feita.acertos} acertos`} na mesma chance. {manual ? 'Escolha o seu prêmio com a liderança.' : 'Fale com a liderança para receber o seu prêmio.'}</p>}
      </div>
    </div>
  );
}

const CORES_DA_ROLETA = ['#ffd23e', '#7fdcff', '#ff9db0', '#a8ecb4', '#d9b8ff'];

/** O banco já escolheu; a fita só corre até parar no prêmio certo. */
function Roleta({ decorrido, premio, nivel, premios }: { decorrido: number; premio: string; nivel: number | null; premios: Premio[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const PARA = 24;
  const itens = useMemo(() => {
    const doNivel = premios.filter(p => p.nivel === nivel).map(p => p.nome), todos = premios.map(p => p.nome);
    const base = doNivel.length > 1 ? doNivel : todos.length ? todos : [premio];
    return Array.from({ length: PARA + 4 }, (_, i) => (i === PARA ? premio : base[(i * 7 + 3) % base.length]));
  }, [premio, nivel, premios]);
  useEffect(() => {
    const passo = 444, fim = -(PARA * passo + passo / 2 - 743);
    const a = ref.current?.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${fim - 30}px)`, offset: 0.93 }, { transform: `translateX(${fim}px)` }],
      { duration: ROLETA_MS - 500, easing: 'cubic-bezier(.12,.72,.18,1)', fill: 'forwards' });
    // Quem chegou no meio pega a fita onde ela está nas outras telas.
    if (a) a.currentTime = decorrido;
  }, [decorrido]);
  return (
    <div className="naval-roleta"><div ref={ref}>
      {itens.map((p, i) => <span key={i} style={{ background: CORES_DA_ROLETA[i % 5] }}>{p}</span>)}
    </div></div>
  );
}
