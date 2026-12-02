import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ouvirVolta } from '@/lib/atencao';
import { useFotoResolvida } from '@/components/Chat/useFotoResolvida';
import { relogioNatal } from '../../musica';
import type { Sorteado } from '../../trem/passageiros';
import { useAgendaDoTrem } from '../../trem/agenda';
import {
  CABINES, VOLTA_MS, anguloDaRoda, chaveDaVolta, posicaoDaCabine, rodaAberta, viagemDaCabine, voltas,
} from './giro';
import { useFotoDaCabine, type FotoDaCabine } from '../foto/useFotoDaCabine';
import { BolhaDaCamera } from '../foto/BolhaDaCamera';
import { TelaDaFoto } from '../foto/TelaDaFoto';
import { abrirLivro } from '../foto/LivroDeRecordacoes';
import { rodaEsperando, useCabines } from './cabines';
import { ALTURA_RODA, CAB_A, CAB_L, CY, LARGURA_RODA, RAIO } from './lugar';
import { ANEIS, RAIOS_LED, camadasDosLeds, cssDosLeds, posicao, type Led } from './leds';
import './roda.css';

/*
 * A roda-gigante da virada (Cleber, 30/11/2026), no alto do Analítico, onde
 * ficava a pista do trem: oito cabines, cada uma com DUAS pessoas do mesmo
 * setor, sorteadas da fila do trenzinho (`cabines.ts`). A posição sai do
 * relógio (`giro.ts`): a roda está no mesmo ângulo para todo mundo.
 *
 * Segunda versão (01/12/2026, Cleber: «mais animada, umas LEDzinhas»): a roda
 * de LED — cada raio é uma fileira de LEDs que faz programas (`leds.ts`:
 * pulso do centro, estrela, catavento, arco-íris), o aro tem lâmpadas que
 * correm em volta, as pernas são de aço com fita de LED, e as cabines ganharam
 * casco em degradê e janela de vidro.
 *
 * Desempenho (os PCs da operação são fracos): o giro é UMA animação de CSS
 * (`rotate`) na caixa da roda, e cada cabine tem a contra-animação dela, na
 * mesma duração e no mesmo atraso — as duas se anulam e a cabine fica de pé.
 * Os LEDs são camadas paradas que só mudam de opacidade. Tudo na placa de
 * vídeo; o React só redesenha quando uma cabine troca de gente (a cada 30 s).
 * O atraso negativo sai do relógio do Natal, e é refeito na volta de quem
 * estava sem olhar (`atencao.ts` pausa o CSS).
 *
 * Modo leve: parada, com o arco-íris aceso e sem programa. Fechada: parada
 * com a cabine 0 no alto, vazia e com tudo apagado.
 */

/** A foto na janela da cabine e o centro da roda (as medidas moram em `lugar.ts`). */
const FOTO = 28;
const CX = LARGURA_RODA / 2;
/** O disco que gira (aro, raios e LEDs): o diâmetro e o centro dele. */
const DISCO = RAIO * 2 + 20;
const C = DISCO / 2;

/** As cores das cabines: topo do casco (claro), casco, sombra, telhado. */
const CORES: readonly (readonly [string, string, string, string])[] = [
  ['#FF7A7E', '#E0464B', '#9E2B30', '#F2C14E'],
  ['#6FB8F0', '#2F8FD8', '#1C5F99', '#F6EFE3'],
  ['#FFD27A', '#F2B544', '#B5801A', '#E0464B'],
  ['#B48BEA', '#8E5BD6', '#5E3699', '#F2C14E'],
  ['#62D3A1', '#2FAE78', '#1B7550', '#F6EFE3'],
  ['#F29BC9', '#E06AA8', '#A63F78', '#F2C14E'],
  ['#7F95EE', '#3F5BD8', '#283D9E', '#F2B544'],
  ['#FFA772', '#F07F3C', '#B45A20', '#F6EFE3'],
];

/** As lâmpadas do aro (entre os dois aros): três camadas que correm em roda. */
const LUZES_DO_ARO = 48;
const RAIO_DAS_LUZES = RAIO - 6;

const CAMADAS_LED = camadasDosLeds(RAIO, C);
const CSS_LEDS = cssDosLeds(CAMADAS_LED);

/** Os degradês das cabines e das peças, uma vez só na página. */
const DefsDaRoda = memo(function DefsDaRoda() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        {CORES.map(([claro, casco, sombra], i) => (
          <linearGradient key={i} id={`vr-casco-${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={claro} /><stop offset=".45" stopColor={casco} /><stop offset="1" stopColor={sombra} />
          </linearGradient>
        ))}
        <linearGradient id="vr-janela-acesa" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF9E8" /><stop offset="1" stopColor="#FFE2A3" />
        </linearGradient>
        <linearGradient id="vr-janela-apagada" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A4670" /><stop offset="1" stopColor="#1E2745" />
        </linearGradient>
        <linearGradient id="vr-aco" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E7DA6" /><stop offset=".5" stopColor="#9AA8CC" /><stop offset="1" stopColor="#4F5D86" />
        </linearGradient>
        <radialGradient id="vr-cubo" cx=".35" cy=".35" r=".8">
          <stop offset="0" stopColor="#FFF1C2" /><stop offset=".55" stopColor="#F2C14E" /><stop offset="1" stopColor="#A87A22" />
        </radialGradient>
        <radialGradient id="vr-chao-luz" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFD54F" stopOpacity=".45" /><stop offset="1" stopColor="#FFD54F" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
});

/** A armação parada: a aura atrás da roda, as pernas de aço, a luz no chão, a plataforma e a escadinha. */
const Armacao = memo(function Armacao() {
  const chao = ALTURA_RODA - 2;
  const perna = (lado: number, abre: number) => `M${CX} ${CY} L${CX + lado * abre} ${chao}`;
  return (
    <svg className="vr-roda-armacao" width={LARGURA_RODA} height={ALTURA_RODA} viewBox={`0 0 ${LARGURA_RODA} ${ALTURA_RODA}`} aria-hidden="true">
      {/* a luz que os LEDs jogam no chão */}
      <ellipse cx={CX} cy={chao - 4} rx={110} ry={14} fill="url(#vr-chao-luz)" />
      {/* as pernas de trás (mais finas), as da frente com a fita de LED, e as travessas */}
      {[-1, 1].map(lado => <path key={`t${lado}`} d={perna(lado, 50)} stroke="#56638A" strokeWidth={3.4} strokeLinecap="round" />)}
      {[-1, 1].map(lado => (
        <g key={lado}>
          <path d={perna(lado, 72)} stroke="url(#vr-aco)" strokeWidth={6.4} strokeLinecap="round" />
          {Array.from({ length: 9 }, (_, k) => {
            const t = 0.18 + k * 0.09;
            return <circle key={k} cx={CX + lado * 72 * t} cy={CY + (chao - CY) * t} r={1.15} fill="#FFE9A6" />;
          })}
          {[0.48, 0.74].map(t => (
            <path key={t} d={`M${CX + lado * 50 * t} ${CY + (chao - CY) * t} L${CX + lado * 72 * t} ${CY + (chao - CY) * t}`} stroke="#6E7DA6" strokeWidth={2} />
          ))}
        </g>
      ))}
      <path d={`M${CX - 72 * 0.6} ${CY + (chao - CY) * 0.6} L${CX + 72 * 0.6} ${CY + (chao - CY) * 0.6}`} stroke="#6E7DA6" strokeWidth={2.4} />
      {/* a plataforma de embarque, com as lampadinhas da beirada */}
      <rect x={CX - 56} y={chao - 10} width={112} height={10} rx={2.5} fill="#24305A" />
      <rect x={CX - 56} y={chao - 10} width={112} height={2.4} rx={1.2} fill="#F2C14E" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={CX - 50 + i * 9.1} cy={chao - 4.4} r={1.4} fill={i % 2 ? '#FF9AD0' : '#FFE58A'} />
      ))}
      {/* a escadinha */}
      {[0, 1, 2].map(i => <rect key={i} x={CX + 56 + i * 6} y={chao - 8 + i * 2.6} width={7} height={2.2} rx={0.6} fill="#3A4664" />)}
    </svg>
  );
});

/** O aro, os raios com os soquetes dos LEDs e os pinos: desenhados uma vez, giram com a caixa. */
const Aro = memo(function Aro() {
  return (
    <svg className="vr-roda-aro" width={DISCO} height={DISCO} viewBox={`0 0 ${DISCO} ${DISCO}`} aria-hidden="true">
      {Array.from({ length: RAIOS_LED }, (_, j) => {
        const a = (j / RAIOS_LED) * Math.PI * 2;
        return <path key={j} d={`M${C + Math.sin(a) * 16} ${C - Math.cos(a) * 16} L${C + Math.sin(a) * RAIO} ${C - Math.cos(a) * RAIO}`} stroke="#7D8BB3" strokeWidth={j % 2 ? 1.2 : 1.8} />;
      })}
      {/* a treliça entre os dois aros */}
      {Array.from({ length: CABINES * 4 }, (_, i) => {
        const a1 = (i / (CABINES * 4)) * Math.PI * 2, a2 = ((i + 1) / (CABINES * 4)) * Math.PI * 2;
        const r1 = i % 2 ? RAIO : RAIO - 12, r2 = i % 2 ? RAIO - 12 : RAIO;
        return <path key={i} d={`M${C + Math.sin(a1) * r1} ${C - Math.cos(a1) * r1} L${C + Math.sin(a2) * r2} ${C - Math.cos(a2) * r2}`} stroke="#9AA8CC" strokeWidth={1} />;
      })}
      <circle cx={C} cy={C} r={RAIO} fill="none" stroke="#C3CCE2" strokeWidth={3.2} />
      <circle cx={C} cy={C} r={RAIO - 12} fill="none" stroke="#A9B5D3" strokeWidth={2} />
      {/* os soquetes apagados: os LEDs dos raios e as lâmpadas do aro */}
      {Array.from({ length: RAIOS_LED }, (_, j) => ANEIS.map((_, k) => {
        const p = posicao(j, k, RAIO, C);
        return <circle key={`${j}-${k}`} cx={p.x} cy={p.y} r={1.6} fill="#46537A" />;
      }))}
      {Array.from({ length: LUZES_DO_ARO }, (_, i) => {
        const a = (i / LUZES_DO_ARO) * Math.PI * 2;
        return <circle key={i} cx={C + Math.sin(a) * RAIO_DAS_LUZES} cy={C - Math.cos(a) * RAIO_DAS_LUZES} r={1.5} fill="#5B6890" />;
      })}
      {/* os pinos das cabines */}
      {Array.from({ length: CABINES }, (_, i) => {
        const a = (i / CABINES) * Math.PI * 2;
        return <circle key={i} cx={C + Math.sin(a) * RAIO} cy={C - Math.cos(a) * RAIO} r={3.4} fill="#F2C14E" stroke="#8D6A1F" strokeWidth={0.8} />;
      })}
    </svg>
  );
});

/** Uma camada de LEDs dos raios (um desenho dos programas, `leds.ts`). */
const CamadaDeLeds = memo(function CamadaDeLeds({ id, leds }: { id: string; leds: readonly Led[] }) {
  return (
    <svg className={cn('vr-led', `vr-led-${id}`)} width={DISCO} height={DISCO} viewBox={`0 0 ${DISCO} ${DISCO}`} aria-hidden="true">
      {leds.map((l, i) => (
        <g key={i}>
          <circle cx={l.x} cy={l.y} r={4.6} fill={l.cor} opacity={0.32} />
          <circle cx={l.x} cy={l.y} r={2.1} fill={l.cor} stroke="#141B33" strokeOpacity={0.35} strokeWidth={0.6} />
        </g>
      ))}
    </svg>
  );
});

/** As lâmpadas do aro: três camadas que se revezam, e a luz parece correr em volta. */
const LuzesDoAro = memo(function LuzesDoAro({ camada }: { camada: 0 | 1 | 2 }) {
  return (
    <svg className={cn('vr-aro-luz', `c${camada}`)} width={DISCO} height={DISCO} viewBox={`0 0 ${DISCO} ${DISCO}`} aria-hidden="true">
      {Array.from({ length: LUZES_DO_ARO }, (_, i) => {
        if (i % 3 !== camada) return null;
        const a = (i / LUZES_DO_ARO) * Math.PI * 2;
        const x = C + Math.sin(a) * RAIO_DAS_LUZES, y = C - Math.cos(a) * RAIO_DAS_LUZES;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={4.2} fill="#FFB300" opacity={0.32} />
            <circle cx={x} cy={y} r={1.9} fill="#FFD23F" stroke="#141B33" strokeOpacity={0.3} strokeWidth={0.5} />
          </g>
        );
      })}
    </svg>
  );
});

/** O cubo da frente, parado: o anel dourado com o ano. */
const Cubo = memo(function Cubo() {
  return (
    <svg className="vr-roda-cubo" width={60} height={60} viewBox="0 0 60 60" style={{ left: CX - 30, top: CY - 30 }} aria-hidden="true">
      <circle cx={30} cy={30} r={22} fill="#0F1530" opacity={0.25} />
      <circle cx={30} cy={30} r={19} fill="url(#vr-cubo)" stroke="#8D6A1F" strokeWidth={1.2} />
      <circle cx={30} cy={30} r={15} fill="#141B33" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={30 + Math.sin(a) * 17} cy={30 - Math.cos(a) * 17} r={0.9} fill="#FFF6D6" />;
      })}
      <text x={30} y={34} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#F2C14E" fontFamily="system-ui, sans-serif" letterSpacing={0.3}>2027</text>
    </svg>
  );
});

const iniciaisDe = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** Quem está com o mouse em cima: a pessoa, o par da cabine e onde a foto está (no quadro da roda). */
interface Foco { pessoa: Sorteado; par: Sorteado | null; cabine: number; x: number; y: number; embaixo: boolean }
type AoFocar = (pessoa: Sorteado, par: Sorteado | null, cabine: number, el: HTMLElement) => void;

export function Foto({ pessoa, eu, tamanho = FOTO, onEnter, onLeave }: {
  pessoa: Sorteado; eu: boolean; tamanho?: number; onEnter?: (el: HTMLElement) => void; onLeave?: () => void;
}) {
  const src = useFotoResolvida(pessoa.foto);
  return (
    <span className={cn('vr-foto', eu && 'eu', onEnter && 'focavel')} style={{ width: tamanho, height: tamanho }}
      onMouseEnter={onEnter ? e => onEnter(e.currentTarget) : undefined} onMouseLeave={onLeave}>
      {src ? <img src={src} alt="" loading="lazy" draggable={false} /> : <span className="vr-foto-iniciais">{iniciaisDe(pessoa.nome)}</span>}
    </span>
  );
}

/** O cartão de quem está com o mouse em cima: um ingresso pequeno — a cabine no canhoto, a pessoa e o par. */
function CartaoDaPessoa({ foco, meuId }: { foco: Foco; meuId: string | null }) {
  const eu = foco.pessoa.id === meuId;
  return (
    <div className={cn('vr-cartao', foco.embaixo && 'embaixo')} style={{ left: foco.x, top: foco.y }}>
      <div className="vr-cartao-canhoto">
        <span>cabine</span>
        <b>{foco.cabine + 1}</b>
      </div>
      <div className="vr-cartao-corpo">
        <Foto pessoa={foco.pessoa} eu={eu} tamanho={42} />
        <div className="min-w-0">
          <p className="vr-cartao-nome">{eu ? 'Você!' : foco.pessoa.nome}</p>
          <p className="vr-cartao-setor">{foco.pessoa.setor ?? 'Sem setor'}</p>
          <p className="vr-cartao-linha">{foco.par ? <>girando com <b>{primeiroNome(foco.par.nome)}</b></> : 'girando sozinho'}</p>
        </div>
      </div>
    </div>
  );
}

/** Uma cabine: a haste, o telhado com a fita de luz, o casco em degradê e a janela de vidro com as fotos. */
const Cabine = memo(function Cabine({ i, pessoas, viagem, meuId, acesa, aoFocar, aoSair }: {
  i: number; pessoas: readonly Sorteado[]; viagem: number; meuId: string | null; acesa: boolean;
  aoFocar: AoFocar; aoSair: () => void;
}) {
  const cor = i % CORES.length;
  const [, casco, sombra, telhado] = CORES[cor];
  const souEu = !!meuId && pessoas.some(p => p.id === meuId);
  return (
    <div className={cn('vr-cabine', souEu && 'minha')}>
      <svg className="vr-cabine-desenho" width={CAB_L} height={CAB_A} viewBox={`0 0 ${CAB_L} ${CAB_A}`} aria-hidden="true">
        {/* a haste até o pino, com a braçadeira */}
        <path d={`M${CAB_L / 2} 0 V9`} stroke="#6E7DA6" strokeWidth={2.4} strokeLinecap="round" />
        <rect x={CAB_L / 2 - 3} y={1.6} width={6} height={2.6} rx={1.2} fill="#9AA8CC" />
        {/* o telhado em cúpula, com a fita de luz na beirada */}
        <path d={`M4 16 Q${CAB_L / 2} -2 ${CAB_L - 4} 16 Z`} fill={telhado} />
        <path d={`M4 16 Q${CAB_L / 2} 4 ${CAB_L - 4} 16`} fill="none" stroke="#000" strokeOpacity={0.12} strokeWidth={1.4} />
        <circle cx={CAB_L / 2} cy={7.4} r={2.4} fill={casco} />
        {[10, 19, 28, 38, 48, 57, 66].map((x, k) => <circle key={k} cx={x} cy={14.4} r={1} fill={acesa ? '#FFF3C4' : '#8A93AA'} />)}
        {/* o casco */}
        <rect x={2} y={15} width={CAB_L - 4} height={CAB_A - 17} rx={9} fill={`url(#vr-casco-${cor})`} />
        <rect x={2} y={CAB_A - 8} width={CAB_L - 4} height={6} rx={3} fill={sombra} />
        {/* a janela de vidro, onde aparecem as fotos */}
        <rect x={6.5} y={18.5} width={CAB_L - 13} height={FOTO + 3} rx={7} fill={acesa ? 'url(#vr-janela-acesa)' : 'url(#vr-janela-apagada)'} />
        <rect x={6.5} y={18.5} width={CAB_L - 13} height={FOTO + 3} rx={7} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1} />
        {/* o brilho do casco */}
        <path d="M5.5 22 Q4.5 31 6.5 40" stroke="#FFFFFF" strokeWidth={1.4} strokeOpacity={0.45} fill="none" strokeLinecap="round" />
      </svg>
      {/* `key` com a viagem: o par novo entra com o pulinho do embarque. */}
      <div key={viagem} className={cn('vr-cabine-fotos', pessoas.length === 1 && 'sozinho')}>
        {pessoas.map(p => (
          <Foto key={p.id} pessoa={p} eu={p.id === meuId} onLeave={aoSair}
            onEnter={el => aoFocar(p, pessoas.find(o => o.id !== p.id) ?? null, i, el)} />
        ))}
      </div>
      {/* o vidro por cima das fotos: um reflexo inclinado */}
      <span className="vr-cabine-reflexo" aria-hidden="true" />
    </div>
  );
});

/**
 * A câmera na minha cabine, sempre do lado de fora da roda: a cabine anda, e
 * o lado é conferido de 4 em 4 segundos (a roda dá 1,5° por segundo).
 */
function CameraNaCabine({ foto, cabine, nomePar, leve }: { foto: FotoDaCabine; cabine: number; nomePar: string; leve: boolean }) {
  const [lado, setLado] = useState<'esq' | 'dir'>(() => ladoDaCabine(cabine));
  useEffect(() => {
    const id = window.setInterval(() => setLado(ladoDaCabine(cabine)), 4000);
    return () => window.clearInterval(id);
  }, [cabine]);
  return <BolhaDaCamera foto={foto} nomePar={nomePar} lado={lado} leve={leve} />;
}

/** De que lado da roda a cabine está agora (a câmera fica do lado de fora). */
function ladoDaCabine(cabine: number): 'esq' | 'dir' {
  return Math.sin(posicaoDaCabine(relogioNatal(), cabine) * Math.PI * 2) >= 0 ? 'dir' : 'esq';
}

/** O livro de recordações no pé da roda: um livrinho vermelho e dourado que brilha. */
function LivroNoChao() {
  return (
    <button type="button" className="vr-livro-chao" onClick={() => abrirLivro('livro')} title="Livro de recordações: as fotos de quem girou na roda" aria-label="Abrir o livro de recordações">
      <svg viewBox="0 0 34 30" width={34} height={30} aria-hidden="true">
        <path d="M3 6 Q10 3 17 6 V27 Q10 24 3 27 Z" fill="#FFF6E2" stroke="#2A1015" strokeWidth={1.6} />
        <path d="M31 6 Q24 3 17 6 V27 Q24 24 31 27 Z" fill="#FFF6E2" stroke="#2A1015" strokeWidth={1.6} />
        <path d="M2 8 V28 Q10 25 17 28 Q24 25 32 28 V8" fill="none" stroke="#B3203A" strokeWidth={2.4} />
        <path d="M6 10 H14 M6 14 H13 M20 10 H28 M21 14 H28" stroke="#C9A24A" strokeWidth={1.2} />
        <circle cx={10} cy={20} r={2.4} fill="#D7263D" /><circle cx={24} cy={20} r={2.4} fill="#E6B422" />
      </svg>
      <span className="vr-livro-chao-brilho" />
    </button>
  );
}

/** O relógio da roda: o atraso da animação (em s) e as viagens de cada cabine, relidos quando muda alguma. */
function useGiro(parada: boolean) {
  const calcular = () => {
    const agora = relogioNatal();
    return { viagens: Array.from({ length: CABINES }, (_, i) => viagemDaCabine(agora, i)), agora };
  };
  const [estado, setEstado] = useState(calcular);
  // O atraso da animação: refeito na volta de quem não estava olhando (o CSS ficou pausado).
  const [sincronia, setSincronia] = useState(() => ({ chave: 0, atrasoS: atrasoAgora() }));
  useEffect(() => {
    const id = window.setInterval(() => {
      const novo = calcular();
      setEstado(v => (v.viagens.every((x, i) => x === novo.viagens[i]) && !parada ? v : novo));
    }, parada ? 5000 : 1000);
    const parar = ouvirVolta(() => setSincronia(s => ({ chave: s.chave + 1, atrasoS: atrasoAgora() })));
    const aoVoltar = () => { if (document.visibilityState === 'visible') setSincronia(s => ({ chave: s.chave + 1, atrasoS: atrasoAgora() })); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => { window.clearInterval(id); parar(); document.removeEventListener('visibilitychange', aoVoltar); };
  }, [parada]);
  return { ...estado, sincronia };
}

function atrasoAgora() {
  const v = voltas(relogioNatal());
  return -((v - Math.floor(v)) * VOLTA_MS) / 1000;
}

/** A partida, quando a fila ganha um par e a roda volta a girar. */
const PARTIDA_MS = 1800;

export function RodaGigante({ meuId, leve }: { meuId: string | null; leve: boolean }) {
  const agenda = useAgendaDoTrem();
  const aberta = rodaAberta(relogioNatal(), agenda);
  // As voltas à vista saem do relógio, mesmo com a roda parada esperando a fila
  // (o `useGiro` segue contando de 5 em 5 s): é assim que a volta nova é perguntada.
  const [esperandoAntes, setEsperandoAntes] = useState(false);
  const parada = leve || !aberta || esperandoAntes;
  const { viagens, agora, sincronia } = useGiro(parada);
  const chaves = useMemo(() => (aberta ? [...new Set(viagens.map(chaveDaVolta))] : []), [aberta, viagens]);
  const porChave = useCabines(chaves);
  /*
   * Sem par na fila, a roda ESPERA parada, com as luzes acesas (Cleber,
   * 02/12/2026). O ângulo fica onde ela parou; quando o par chega, ela dá a
   * partida: gira rápido do ângulo parado até onde o relógio manda e segue.
   */
  const esperando = aberta && rodaEsperando(porChave, chaves);
  useEffect(() => { setEsperandoAntes(esperando); }, [esperando]);
  const anguloParado = useRef<number | null>(null);
  if (esperando && anguloParado.current === null) anguloParado.current = anguloDaRoda(relogioNatal());
  const giroEl = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const de = anguloParado.current;
    if (esperandoAntes || de === null) return;
    anguloParado.current = null;
    const el = giroEl.current;
    if (leve || !el || typeof el.animate !== 'function') return;
    // Até onde o relógio manda no fim da partida, sempre girando para a frente (e pelo menos meia volta).
    let ate = anguloDaRoda(relogioNatal() + PARTIDA_MS);
    while (ate < de + 180) ate += 360;
    const opcoes: KeyframeAnimationOptions = { duration: PARTIDA_MS, easing: 'cubic-bezier(.5, 0, .3, 1)' };
    el.animate([{ transform: `rotate(${de}deg)` }, { transform: `rotate(${ate}deg)` }], opcoes);
    for (const c of el.querySelectorAll<HTMLElement>('.vr-cabine-contra')) {
      c.animate([{ transform: `rotate(${-de}deg)` }, { transform: `rotate(${-ate}deg)` }], opcoes);
    }
  }, [esperandoAntes, leve]);

  const cabines = viagens.map((n, i) => (aberta ? porChave.get(chaveDaVolta(n))?.[i] ?? [] : []));

  // O aviso para quem acabou de embarcar: só no embarque visto ao vivo (a viagem da
  // cabine mudou com a aba aberta), não para quem abriu a aba com a roda no meio.
  const embarques = useRef(new Set<string>());
  const avisados = useRef(new Set<string>());
  const anteriores = useRef<number[] | null>(null);
  useEffect(() => {
    const antes = anteriores.current;
    anteriores.current = viagens;
    if (antes) viagens.forEach((n, i) => { if (n !== antes[i]) embarques.current.add(`${n}-${i}`); });
  }, [viagens]);
  const minha = meuId ? cabines.findIndex(c => c.some(p => p.id === meuId)) : -1;
  // A foto da cabine: só com o par junto (cabine de um só não tem foto).
  const foto = useFotoDaCabine({
    meuId, pessoas: minha >= 0 ? cabines[minha] : [], chave: minha >= 0 && aberta ? chaveDaVolta(viagens[minha]) : null, cabine: Math.max(0, minha),
  });
  const nomePar = minha >= 0 ? cabines[minha].find(p => p.id !== meuId)?.nome ?? '' : '';
  const chaveMinha = minha >= 0 ? `${viagens[minha]}-${minha}` : null;
  const parDaMinha = minha >= 0 ? cabines[minha].find(p => p.id !== meuId)?.nome ?? null : null;
  useEffect(() => {
    if (!chaveMinha || avisados.current.has(chaveMinha) || !embarques.current.has(chaveMinha)) return;
    avisados.current.add(chaveMinha);
    toast.custom(() => (
      <div className="vr-aviso-embarque">
        <span className="text-2xl" aria-hidden="true">🎡</span>
        <div>
          <p className="font-bold">Você está na roda-gigante!</p>
          <p className="text-xs opacity-90">{parDaMinha ? <>Dividindo a cabine com <b>{parDaMinha}</b>. </> : null}Olha lá no alto do Analítico. Feliz 2027! ✨</p>
        </div>
      </div>
    ), { duration: 9000 });
  }, [chaveMinha, parDaMinha]);

  // O cartão de quem está com o mouse em cima (some ao sair, ou quando a cabine troca de gente).
  const raiz = useRef<HTMLDivElement>(null);
  const [foco, setFoco] = useState<Foco | null>(null);
  const aoFocar = useCallback<AoFocar>((pessoa, par, cabine, el) => {
    const r = raiz.current?.getBoundingClientRect(), f = el.getBoundingClientRect();
    if (!r) return;
    // Perto do alto da roda o cartão abre para baixo (em cima ele sairia da página).
    const embaixo = f.top - r.top < 110;
    setFoco({ pessoa, par, cabine, x: f.left + f.width / 2 - r.left, y: embaixo ? f.bottom - r.top : f.top - r.top, embaixo });
  }, []);
  const aoSair = useCallback(() => setFoco(null), []);
  const ocupantes = cabines.map(c => c.map(p => p.id).join()).join('|');
  useEffect(() => { setFoco(null); }, [ocupantes]);

  const angulo = parada ? (anguloParado.current ?? (aberta ? anguloDaRoda(agora) : 0)) : 0;
  const giroEstilo = parada
    ? { transform: `rotate(${angulo}deg)` }
    : { animationDuration: `${VOLTA_MS / 1000}s`, animationDelay: `${sincronia.atrasoS}s` };
  const contraEstilo = parada
    ? { transform: `rotate(${-angulo}deg)` }
    : { animationDuration: `${VOLTA_MS / 1000}s`, animationDelay: `${sincronia.atrasoS}s` };

  return (
    <div ref={raiz} className={cn('vr-roda', parada && 'parada', !aberta && 'fechada', esperandoAntes && 'esperando')} style={{ width: LARGURA_RODA, height: ALTURA_RODA }}>
      <style>{CSS_LEDS}</style>
      <DefsDaRoda />
      <Armacao />
      <div ref={giroEl} key={sincronia.chave} className="vr-roda-giro" style={{ left: CX - C, top: CY - C, width: DISCO, height: DISCO, ...giroEstilo }}>
        <Aro />
        {CAMADAS_LED.map(c => <CamadaDeLeds key={c.id} id={c.id} leds={c.leds} />)}
        <LuzesDoAro camada={0} />
        <LuzesDoAro camada={1} />
        <LuzesDoAro camada={2} />
        {viagens.map((n, i) => {
          const a = (i / CABINES) * Math.PI * 2;
          return (
            <div key={i} className="vr-cabine-pino" style={{ left: C + Math.sin(a) * RAIO, top: C - Math.cos(a) * RAIO }}>
              <div className="vr-cabine-contra" style={contraEstilo}>
                <div className="vr-cabine-balanco" style={{ animationDelay: `${-i * 0.7}s` }}>
                  <Cabine i={i} pessoas={cabines[i]} viagem={n} meuId={meuId} acesa={aberta} aoFocar={aoFocar} aoSair={aoSair} />
                  {i === minha && foto.ativo && <CameraNaCabine foto={foto} cabine={i} nomePar={nomePar} leve={leve} />}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Cubo />
      <LivroNoChao />
      {foco && <CartaoDaPessoa foco={foco} meuId={meuId} />}
      {foto.foto && meuId && (
        <TelaDaFoto dados={foto.foto} meuId={meuId} comDisparo parEnviouAoVivo={foto.parEnviou.has(foto.foto.semente)}
          aoEnviar={foto.avisarEnvio} aoFechar={foto.fechar} aoAbrirLivro={() => { foto.fechar(); abrirLivro('livro'); }} />
      )}
    </div>
  );
}
