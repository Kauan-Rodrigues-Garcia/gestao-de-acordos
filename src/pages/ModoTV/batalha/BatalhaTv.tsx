/**
 * BatalhaTv.tsx — a batalha na parede. A TV não tem login: atira pelo token
 * dela, sempre por quem está na vez (o banco confere). Serve para quem preferir
 * jogar no mouse do PC da TV, com todo mundo olhando.
 */
import { memo, useCallback, type CSSProperties } from 'react';
import { PalcoBatalha } from './PalcoBatalha';
import type { TiroNoAr } from './roteiro';
import { atirarDaTv } from './servico';
import type { EstadoBatalha } from './tipos';
import type { Mira } from './useBatalha';

const CHEIA: CSSProperties = { position: 'absolute', inset: 0 };

/** `memo`: a TV relê números e painel o tempo todo, e isso não pode redesenhar o jogo. */
export default memo(function BatalhaTv({ estado, token, mira, noAr, aplicar }: {
  estado: EstadoBatalha; token: string; mira: Mira | null; noAr: TiroNoAr | null; aplicar: (e: EstadoBatalha) => void;
}) {
  const atirar = useCallback(async (vezId: string, casa: number) => {
    const r = await atirarDaTv(token, vezId, casa);
    if (r.estado) aplicar(r.estado);
    return r;
  }, [token, aplicar]);
  return (
    <PalcoBatalha
      key={estado.partida.id}
      estado={estado} modo="tv" bandeiras="as-vezes" som={estado.partida.som_na_tv} miraDeFora={mira} noAr={noAr} style={CHEIA}
      aoAtirar={atirar}
    />
  );
});
