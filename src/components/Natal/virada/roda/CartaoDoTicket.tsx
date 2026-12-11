import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DesenhoBoneco } from '../../BonecoDeNeve';
import { horaDe, type AgendaDoTrem } from '../../trem/agenda';
import type { Inscricao } from '../../trem/passageiros';
import { somDoCarimbo } from '../foto/som';
import './ticket.css';

/*
 * O cartão da bilheteria da roda-gigante (Cleber, 01/12/2026: «faz um
 * cardzinho bonitinho, bem feito, personalizado; está genérico, informativo;
 * final de ano: um cartunzinho, um desenho animado, uma cabinezinha, pipoca»).
 *
 * Em cima, a barraquinha da bilheteria à noite: o varal de lâmpadas piscando,
 * o toldo listrado, o boneco de neve do Dashboard vendendo os ingressos no
 * guichê (o mesmo desenho, `DesenhoBoneco`), o balde de pipoca estourando e o
 * algodão-doce. Embaixo, o INGRESSO de papel: o canhoto picotado com o número,
 * «vale 1 volta», como funciona, e o botão de inserir — que carimba o
 * ingresso («NA FILA!») com um «tum». Quem já está na fila vê o carimbo.
 */

const PIPOCAS = [[-9, 0], [-3, -3], [4, -1], [9, 1], [0, 2], [-6, 3], [6, 4]];

function Barraca({ leve }: { leve: boolean }) {
  return (
    <div className={cn('tk-cena', leve && 'quieta')} aria-hidden="true">
      <svg className="tk-cena-fundo" viewBox="0 0 300 132" preserveAspectRatio="none">
        <defs>
          <linearGradient id="tk-noite" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1B1F4B" /><stop offset="1" stopColor="#3B2A6E" />
          </linearGradient>
        </defs>
        <rect width={300} height={132} fill="url(#tk-noite)" />
        {[[20, 22], [60, 12], [250, 18], [282, 40], [140, 8], [210, 30], [36, 52]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.2} fill="#FFF6D6" opacity={0.8} />)}
        <path d="M0 122 H300 V132 H0 Z" fill="#2A2048" />
      </svg>
      {/* o varal de lâmpadas */}
      <svg className="tk-varal" viewBox="0 0 300 30" preserveAspectRatio="none">
        <path d="M0 4 Q150 30 300 4" stroke="#141026" strokeWidth={1.6} fill="none" />
      </svg>
      {Array.from({ length: 11 }, (_, i) => {
        const t = (i + 0.5) / 11, x = t * 300, y = 4 + 2 * (1 - t) * t * 26 * 2 / 2;
        return <i key={i} className={cn('tk-lampada', `c${i % 3}`)} style={{ left: x - 4, top: y + 1 }} />;
      })}
      {/* a barraquinha */}
      <svg className="tk-barraca" viewBox="0 0 150 112">
        <rect x={14} y={42} width={122} height={70} rx={6} fill="#24305A" stroke="#141026" strokeWidth={2.5} />
        <rect x={26} y={52} width={98} height={46} rx={6} fill="#FFE7A8" stroke="#141026" strokeWidth={2.5} />
        <rect x={20} y={96} width={110} height={8} rx={3} fill="#F2C14E" stroke="#141026" strokeWidth={2} />
        {/* o toldo listrado com a beirada em ondinha */}
        <path d="M4 44 L18 18 H132 L146 44 Z" fill="#FFFFFF" stroke="#141026" strokeWidth={2.5} strokeLinejoin="round" />
        {[0, 1, 2, 3, 4].map(k => <path key={k} d={`M${26 + k * 24} 18 L${20 + k * 26.5} 44 H${33 + k * 26.5} L${38 + k * 24} 18 Z`} fill="#E0464B" />)}
        <path d="M4 44 Q11 52 18 44 Q25 52 32 44 Q39 52 46 44 Q53 52 60 44 Q67 52 75 44 Q82 52 89 44 Q96 52 103 44 Q110 52 117 44 Q124 52 131 44 Q138 52 146 44" fill="#E0464B" stroke="#141026" strokeWidth={2} />
        {/* a placa */}
        <rect x={34} y={2} width={82} height={18} rx={5} fill="#141026" stroke="#F2C14E" strokeWidth={1.6} />
        <text x={75} y={15} textAnchor="middle" fontSize={10} fontWeight={900} letterSpacing={1.6} fill="#FFD23F" fontFamily="'Arial Black', sans-serif">TICKETS</text>
        {/* um ingresso saindo do guichê */}
        <g transform="translate(96 88) rotate(-14)">
          <rect width={22} height={12} rx={2} fill="#FF6B9A" stroke="#141026" strokeWidth={1.4} />
          <path d="M7 0 V12" stroke="#FFFFFF" strokeWidth={1} strokeDasharray="1.6 1.4" />
        </g>
      </svg>
      {/* o bilheteiro: o boneco de neve do Dashboard, no guichê */}
      <div className="tk-boneco"><DesenhoBoneco /></div>
      {/* o balde de pipoca, estourando */}
      <div className="tk-pipoca">
        <svg viewBox="-16 -14 32 40" width={40} height={50}>
          {PIPOCAS.map(([x, y], i) => <circle key={i} cx={x} cy={y - 2} r={4.6} fill="#FFF8E1" stroke="#E9C46A" strokeWidth={1} />)}
          <path d="M-13 2 H13 L10 25 H-10 Z" fill="#FFFFFF" stroke="#141026" strokeWidth={1.8} strokeLinejoin="round" />
          {[-8, 0, 8].map(x => <path key={x} d={`M${x - 2.6} 2 H${x + 2.6} L${x + 2} 25 H${x - 2} Z`} fill="#E0464B" />)}
          <rect x={-14} y={0} width={28} height={4} rx={1.5} fill="#E0464B" stroke="#141026" strokeWidth={1.4} />
        </svg>
        <i className="tk-milho a" /><i className="tk-milho b" /><i className="tk-milho c" />
      </div>
      {/* o algodão-doce */}
      <svg className="tk-algodao" viewBox="-14 -16 28 44" width={34} height={52}>
        <path d="M0 4 L0 27" stroke="#E9DCC0" strokeWidth={2.6} strokeLinecap="round" />
        {[[0, -6, 9], [-6, -2, 7], [6, -2, 7], [0, 2, 7.5], [-4, -10, 6], [5, -9, 6]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#FFB3D1' : '#FF8FC0'} />
        ))}
        <circle cx={-3} cy={-9} r={2} fill="#FFFFFF" opacity={0.6} />
      </svg>
    </div>
  );
}

export function CartaoDoTicket({ inscricao, agenda, mudando, leve, aoInserir, aoSair, aoPorFoto, aoAbrirLivro }: {
  inscricao: Inscricao | null; agenda: AgendaDoTrem | null; mudando: boolean; leve: boolean;
  aoInserir: () => Promise<boolean>; aoSair: () => void; aoPorFoto: () => void; aoAbrirLivro: () => void;
}) {
  const [carimbou, setCarimbou] = useState(0);
  const horario = agenda && agenda.fechaMin - agenda.abreMin < 24 * 60 ? `das ${horaDe(agenda.abreMin)} às ${horaDe(agenda.fechaMin)}` : null;
  const naFila = !!inscricao?.inscrito;
  const numero = inscricao?.total ? String(1000 + inscricao.total).slice(-4) : '2027';

  const inserir = async () => {
    if (await aoInserir()) { somDoCarimbo(); setCarimbou(c => c + 1); }
  };

  return (
    <div className="tk-cartao">
      <Barraca leve={leve} />
      <div className="tk-ingresso">
        <div className="tk-canhoto">
          <span>ENTRADA</span>
          <b>Nº {numero}</b>
          <span>1 VOLTA</span>
        </div>
        <div className="tk-corpo">
          <p className="tk-sobre">Roda-Gigante da Virada</p>
          <p className="tk-vale">Vale 1 volta ✨</p>
          <ul className="tk-regras">
            <li><span>🎡</span><span>Duas pessoas de <b>qualquer setor</b> por cabine, sorteadas da fila.</span></li>
            <li><span>⏱️</span><span>A cada 30 s uma cabine passa na plataforma e troca o par.</span></li>
            {horario && <li><span>🕗</span><span>Gira {horario}.</span></li>}
            <li><span>📸</span><span>Na cabine, tire uma <b>foto com a sua dupla</b> (os dois clicam).</span></li>
          </ul>
          <div className="tk-acao">
            {!inscricao ? (
              <span className="tk-conferindo"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Conferindo seu ingresso…</span>
            ) : !inscricao.temFoto && !naFila ? (
              <>
                <p className="tk-aviso">Para girar, precisa de uma foto de perfil (ela vai na janela da cabine).</p>
                <button type="button" className="tk-botao" onClick={aoPorFoto}>📷 Colocar minha foto</button>
              </>
            ) : naFila ? (
              <div className="tk-na-fila">
                <span key={carimbou} className={cn('tk-carimbo', carimbou > 0 && 'agora')}>NA FILA! ✓</span>
                <button type="button" className="tk-link" disabled={mudando} onClick={aoSair}>sair da fila</button>
              </div>
            ) : (
              <button type="button" className="tk-botao grande" disabled={mudando} onClick={() => void inserir()}>
                {mudando ? <Loader2 className="h-4 w-4 animate-spin" /> : '🎟️'} Inserir meu ticket
              </button>
            )}
          </div>
          <p className="tk-pe">Gira com alguém do seu setor{inscricao?.total ? ` · ${inscricao.total} ${inscricao.total === 1 ? 'pessoa' : 'pessoas'} na fila` : ''}</p>
        </div>
      </div>
      <button type="button" className="tk-livro" onClick={aoAbrirLivro}>
        <span aria-hidden="true">📖</span> Livro de recordações <small>as fotos de quem já girou</small>
      </button>
    </div>
  );
}
