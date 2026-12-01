/**
 * O trenó do Papai Noel com as três renas (o Rudolph na frente) — o desenho
 * do voo pelo céu (`RevoadaNatal` em `CenaNatal.tsx`). Saiu de lá para o
 * chalé da virada usar o MESMO trenó (`chale/TrenoNoChale.tsx`, Cleber
 * 30/11/2026: «reaproveitar na forma como ele é hoje»). As animações da
 * galopada estão em `natal.css` (`.nt-treno-svg`).
 *
 * `semNoel`: o banco vazio, só com o saco de presentes — na virada o Papai
 * Noel está na ceia.
 */
import { cn } from '@/lib/utils';

/** Uma pata: sai do quadril (0, 0) para baixo, gordinha, com o casco escuro. */
function Pata({ x, y, lado, longe }: { x: number; y: number; lado: 'frente' | 'tras'; longe?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={cn('pata', lado, longe && 'longe')}>
        <path d="M-2.4 -1 C-2.6 4 -2.4 7 -2.2 9.5 L2.2 9.5 C2.4 7 2.6 4 2.4 -1 Z" fill={longe ? '#6E4129' : '#8B5A3C'} />
        <rect x="-2.6" y="8.6" width="5.2" height="3.2" rx="1.4" fill="#3B2316" />
      </g>
    </g>
  );
}

/**
 * Rena fofinha, olhando para a esquerda (o trenó voa para lá): cabeça grande
 * e redonda, olhos brilhando, bochecha rosada, chifre macio e corpo gordinho.
 * Galopa no ar: o corpo sobe e inclina a cada passada, as patas da frente e de
 * trás vão em fases opostas, a cabeça acompanha e as orelhas, o rabo e o
 * sininho balançam. `ordem` atrasa a passada de cada uma, em onda.
 */
function Rena({ x, ordem, rudolph }: { x: number; ordem: number; rudolph?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className="rena" style={{ ['--d' as string]: `${-ordem * 0.16}s` }}>
        {/* Patas de lá, atrás do corpo */}
        <Pata x={18.5} y={33} lado="frente" longe />
        <Pata x={33} y={33} lado="tras" longe />
        {/* O rabinho */}
        <g transform="translate(37.5 27)">
          <g className="rabo">
            <ellipse cx="2.6" cy="-1" rx="3.4" ry="2.6" fill="#8B5A3C" />
            <ellipse cx="3.4" cy="0" rx="2.4" ry="1.8" fill="#FBEBD6" />
          </g>
        </g>
        {/* Patas de cá */}
        <Pata x={16} y={34} lado="frente" />
        <Pata x={31} y={34} lado="tras" />
        {/* O corpo gordinho, a barriga e a coleira com o sininho */}
        <ellipse cx="25" cy="30" rx="13.5" ry="8.6" fill="url(#nt-rena-pelo)" />
        <ellipse cx="23" cy="34" rx="9" ry="4.4" fill="#F3DCC2" />
        <path d="M26 22.5 C29 21.8 33 22.6 35.5 25" fill="none" stroke="#FFFFFF" strokeOpacity=".25" strokeWidth="1.6" strokeLinecap="round" />
        {/* A cabeça, presa no pescoço: acompanha a passada */}
        <g transform="translate(15 25)">
          <g className="cabeca">
            <path d="M1 1.5 C0 -2.5 -2 -6 -4.5 -9" fill="none" stroke="#8E5C3B" strokeWidth="9.5" strokeLinecap="round" />
            <path d="M-4.5 1.5 C-6.5 -2 -7.5 -5 -7.5 -8" fill="none" stroke="#F3DCC2" strokeOpacity=".55" strokeWidth="2.2" strokeLinecap="round" />
            {/* A coleira, na base do pescoço */}
            <path d="M-4.6 -1.2 C-2.4 1.6 2.2 2.6 5.8 0.6" fill="none" stroke="#D62828" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M-4 -1.6 C-2 0.6 2 1.6 5.2 0" fill="none" stroke="#FF6B6B" strokeOpacity=".6" strokeWidth=".7" strokeLinecap="round" />
            {/* O sininho, pendurado na coleira */}
            <g transform="translate(0.4 2.4)">
              <g className="sino">
                <path d="M-2.4 2.8 C-2.4 0 -1.4 -0.6 0 -0.6 C1.4 -0.6 2.4 0 2.4 2.8 Z" fill="#F4C542" stroke="#B8860B" strokeWidth=".5" />
                <circle cx="0" cy="3" r=".8" fill="#8A5A00" />
              </g>
            </g>
            {/* Chifres macios (o de lá mais escuro) */}
            <path d="M-2 -18.5 C-1 -22 0 -24 2.5 -25.5 M0 -22.3 C2 -22.4 3.4 -21.6 4.4 -20.4" fill="none" stroke="#A8784A" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M-6.5 -19.5 C-7.5 -23 -7.2 -25.5 -5.5 -27.5 M-7.1 -23.4 C-9.2 -24.2 -10.4 -25.6 -10.8 -27.2" fill="none" stroke="#C9935F" strokeWidth="2.1" strokeLinecap="round" />
            {/* Orelha de lá */}
            <g transform="translate(-1 -18)"><g className="orelha longe">
              <ellipse cx="3.6" cy="-0.8" rx="3.8" ry="1.9" transform="rotate(-25 3.6 -0.8)" fill="#6E4129" />
            </g></g>
            <circle cx="-6" cy="-13" r="8" fill="url(#nt-rena-pelo)" />
            {/* Topete */}
            <path d="M-8.5 -20.5 C-7 -22.5 -5 -22.6 -4 -20.6 C-3.4 -22 -1.6 -22 -1 -20.2" fill="#7E4A2C" />
            {/* Orelha de cá */}
            <g transform="translate(-2 -16.5)"><g className="orelha">
              <ellipse cx="4.2" cy="-0.6" rx="4.4" ry="2.2" transform="rotate(-18 4.2 -0.6)" fill="#8B5A3C" />
              <ellipse cx="4.4" cy="-0.6" rx="2.6" ry="1.1" transform="rotate(-18 4.4 -0.6)" fill="#F2A8B4" />
            </g></g>
            {/* Focinho, bochecha, olho e sorriso */}
            <ellipse cx="-12.2" cy="-10.6" rx="5" ry="3.9" fill="#F3DCC2" />
            <ellipse cx="-5.2" cy="-9.6" rx="2.1" ry="1.3" fill="#FF8FA3" opacity=".75" />
            <g className="olho">
              <ellipse cx="-8.4" cy="-14.6" rx="2" ry="2.5" fill="#1D120B" />
              <circle cx="-9" cy="-15.6" r=".85" fill="#FFFFFF" />
              <circle cx="-7.8" cy="-13.6" r=".4" fill="#FFFFFF" />
            </g>
            <path d="M-13.6 -8.2 C-12.6 -7.1 -11 -7.1 -10.2 -8.1" fill="none" stroke="#5A3420" strokeWidth=".8" strokeLinecap="round" />
            {rudolph && <circle cx="-16.4" cy="-11.6" r="5" fill="#FF3B3B" opacity=".22" className="nariz-halo" />}
            <circle cx="-16.4" cy="-11.6" r={rudolph ? 2.9 : 2.2} fill={rudolph ? '#FF2B2B' : '#3B2316'} className={rudolph ? 'nariz' : undefined} />
            <circle cx="-17.1" cy="-12.4" r=".8" fill="#FFFFFF" opacity=".7" />
          </g>
        </g>
      </g>
    </g>
  );
}

export function Treno({ semNoel = false }: { semNoel?: boolean }) {
  return (
    <svg viewBox="0 0 270 64" className="nt-treno-svg">
      <defs>
        <radialGradient id="nt-rena-pelo" cx=".38" cy=".32" r=".75">
          <stop offset="0" stopColor="#C38653" />
          <stop offset=".55" stopColor="#94603D" />
          <stop offset="1" stopColor="#6E4129" />
        </radialGradient>
      </defs>
      {/* As rédeas, com folga, de uma coleira à outra e da última ao trenó */}
      <path d="M33 26 Q47 33 61 26 M81 26 Q95 33 109 26 M129 26 Q156 36 182 30" className="arreio" />
      <Rena x={0} ordem={0} rudolph />
      <Rena x={48} ordem={1} />
      <Rena x={96} ordem={2} />
      <g transform="translate(166 0)">
        <path d="M30 12 C26 8 34 4 40 7 C46 3 54 6 52 12 C58 14 56 24 50 24 L28 24 C22 22 24 14 30 12 Z" fill="#8C6239" />
        <rect x="30" y="7" width="7" height="7" rx="1" fill="#2E7FD6" /><path d="M33.5 7 V14" stroke="#FFD23F" strokeWidth="1.2" />
        <rect x="42" y="4" width="8" height="8" rx="1" fill="#21995A" /><path d="M46 4 V12" stroke="#FF5A5A" strokeWidth="1.2" />
        {!semNoel && (
          <>
            <circle cx="68" cy="14" r="5.2" fill="#F5D0B5" />
            <path d="M63 12 C64 4 72 3 76 7 C80 9 84 13 86 18 L81 17 C78 13 74 11 72 12 Z" fill="#D62828" />
            <circle cx="86.5" cy="18.5" r="2.4" fill="#FFFFFF" />
            <rect x="61.5" y="10.4" width="13" height="3" rx="1.5" fill="#FFFFFF" />
            <path d="M62 16 C61 24 67 27 71 24 C74 22 74 18 73 16 Z" fill="#FFFFFF" />
            <path d="M58 22 C58 18 62 17 70 17 C78 18 80 22 80 28 L58 28 Z" fill="#D62828" />
          </>
        )}
        <path d="M14 22 L92 22 C94 22 95 24 94 27 L88 38 C86 41 83 42 80 42 L24 42 C18 42 14 38 14 32 Z" fill="#B71C1C" />
        <path d="M14 22 L92 22 C94 22 95 24 94 26 L16 26 Z" fill="#E53935" />
        <path d="M22 33 C34 30 48 36 62 32 C72 29 80 33 86 31" fill="none" stroke="#FFD23F" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M8 48 L92 48 C100 48 104 42 100 38" fill="none" stroke="#D9B24A" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M8 48 C2 48 0 42 5 40" fill="none" stroke="#D9B24A" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M28 42 L26 48 M74 42 L76 48" stroke="#D9B24A" strokeWidth="2" />
      </g>
    </svg>
  );
}
