/**
 * useBatalha.ts — o estado vivo de uma batalha, para a TV, o jogador e o líder.
 *
 * O aviso do banco diz só «mudou» (nunca o que está escondido); quem ouve relê.
 * Avisos juntos viram uma leitura só, e a leitura que chega atrasada é jogada
 * fora (`maisNovo`). O aviso de tiro traz a casa e a hora: o foguete sai antes
 * de a leitura voltar com o resultado.
 */
import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { ouvirVolta } from '@/lib/atencao';
import { maisNovo } from './regras';
import type { TiroNoAr } from './roteiro';
import { afinarRelogio, type AvisoBatalha } from './servico';
import type { EstadoBatalha } from './tipos';

const semHora = (e: EstadoBatalha) => JSON.stringify({ ...e, agora: '' });

export interface Mira { casa: number; chave: number }

export function useBatalha<E extends EstadoBatalha>(ler: () => Promise<E | null>, opcoes: {
  inicial?: E | null;
  releituraMs: number;
  /** Com batalha aberta, relê mais vezes: aviso que se perde na rede não vira cena perdida. */
  jogandoMs?: number;
  /** Sorteia até isto de espera antes de reler: cem telas não perguntam no mesmo instante. */
  espalharMs?: number;
}) {
  const { inicial = null, releituraMs, jogandoMs = releituraMs, espalharMs = 0 } = opcoes;
  const [estado, setEstado] = useState<E | null>(inicial);
  const [mira, setMira] = useState<Mira | null>(null);
  const [noAr, setNoAr] = useState<TiroNoAr | null>(null);
  const atual = useRef(estado);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lerRef = useRef(ler);
  lerRef.current = ler;
  const pedido = useRef(0);

  const aplicar = useCallback((e: E | null) => {
    if (e && !maisNovo(atual.current, e)) return;
    const igual = !!e && !!atual.current && semHora(e) === semHora(atual.current);
    atual.current = e;
    // Releitura que não trouxe novidade (a maioria, na TV) não redesenha nada.
    if (igual) return;
    // Em transição: a leitura chega com o foguete voando, e a tela em volta espera a vez dela.
    startTransition(() => setEstado(e));
  }, []);

  const reler = useCallback(async () => {
    const este = ++pedido.current;
    const e = await lerRef.current();
    // «Não tem batalha» de uma pergunta velha não apaga a que acabou de abrir.
    if (e || este === pedido.current) aplicar(e);
  }, [aplicar]);

  const aoAviso = useCallback((a: AvisoBatalha) => {
    if (a.tipo === 'mira') { setMira({ casa: a.casa, chave: Date.now() }); return; }
    if (a.tipo === 'tiro' && a.tiro) setNoAr(a.tiro);
    if (timer.current) return;
    timer.current = setTimeout(() => { timer.current = null; reler().catch(() => {}); }, 60 + Math.random() * espalharMs);
  }, [reler, espalharMs]);

  const ligada = estado != null;
  useEffect(() => {
    const t = setInterval(() => { reler().catch(() => {}); }, ligada ? jogandoMs : releituraMs);
    return () => clearInterval(t);
  }, [reler, releituraMs, jogandoMs, ligada]);
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } }, []);

  // A aba que volta do fundo não espera a próxima releitura.
  useEffect(() => ouvirVolta(() => { reler().catch(() => {}); }), [reler]);

  useEffect(() => { if (ligada) afinarRelogio().catch(() => {}); }, [ligada]);

  return { estado, mira, noAr, aplicar, reler, aoAviso };
}
