/**
 * BatalhaTv.tsx — a batalha na parede. A TV não tem login: atira pelo token
 * dela, sempre por quem está na vez (o banco confere). Serve para quem preferir
 * jogar no mouse do PC da TV, com todo mundo olhando.
 */
import type { CSSProperties } from 'react';
import { PalcoBatalha } from './PalcoBatalha';
import type { TiroNoAr } from './roteiro';
import { atirarDaTv } from './servico';
import type { EstadoBatalha } from './tipos';
import type { Mira } from './useBatalha';

export default function BatalhaTv({ estado, token, mira, noAr, aplicar, style }: {
  estado: EstadoBatalha; token: string; mira: Mira | null; noAr: TiroNoAr | null; aplicar: (e: EstadoBatalha) => void; style?: CSSProperties;
}) {
  return (
    <PalcoBatalha
      key={estado.partida.id}
      estado={estado} modo="tv" bandeiras="as-vezes" som={estado.partida.som_na_tv} miraDeFora={mira} noAr={noAr} style={style}
      aoAtirar={async (vezId, casa) => {
        const r = await atirarDaTv(token, vezId, casa);
        if (r.estado) aplicar(r.estado);
        return r;
      }}
    />
  );
}
