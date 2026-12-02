/**
 * useDivisaoTravada — a divisão do setor em que quem olha fica preso
 * (operador, elite e líder; ver `services/setores/divisaoTravada.ts`).
 *
 * `travada` nulo = vê como antes (gerência para cima, setor sem divisão, ou
 * pessoa sem divisão). `pendente` = ainda lendo: quem recorta uma lista de
 * gente deve segurar a tela, senão o setor inteiro aparece por meio segundo.
 *
 * Os vínculos de equipe vêm de `equipe_membros` num cache curto compartilhado
 * por todas as telas — o mesmo dado que o Dashboard já lê.
 */
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useDivisoes } from '@/hooks/useDivisoes';
import { lerComCache } from '@/lib/cacheCurto';
import { buscarEquipeMembros, type VinculoDeEquipe } from '@/services/equipes/equipeMembros';
import {
  cargoVeSoADivisao, resolverDivisaoTravada, type DivisaoTravada,
} from '@/services/setores/divisaoTravada';
import { divisoesDoSetor } from '@/services/setores/divisoes';

const VALIDADE_MS = 5 * 60 * 1000;

export interface ResultadoDivisaoTravada {
  travada: DivisaoTravada | null;
  pendente: boolean;
}

export function useDivisaoTravada(): ResultadoDivisaoTravada {
  const { perfil } = useAuth();
  const { empresa } = useEmpresa();
  const { divisoes, perfilPorUsuario, carregando } = useDivisoes();
  const empresaId = empresa?.id ?? null;
  const cargo = perfil?.perfil ?? null;
  const setorId = perfil?.setor_id ?? null;

  // Só lê os vínculos quando pode haver trava: cargo da regra e setor com divisão.
  const precisa = !!empresaId && cargoVeSoADivisao(cargo)
    && divisoesDoSetor(divisoes, setorId).length > 0;

  const [vinculos, setVinculos] = useState<{ empresa: string; lista: VinculoDeEquipe[] } | null>(null);
  useEffect(() => {
    if (!precisa || !empresaId) return;
    let vivo = true;
    void lerComCache(
      `divisao-travada:vinculos:${empresaId}`, VALIDADE_MS,
      () => buscarEquipeMembros({ empresaId }),
      { guardarSe: l => l.length > 0 },
    ).then(lista => { if (vivo) setVinculos({ empresa: empresaId, lista }); })
      .catch(() => { if (vivo) setVinculos({ empresa: empresaId, lista: [] }); });
    return () => { vivo = false; };
  }, [precisa, empresaId]);

  const lista = vinculos?.empresa === empresaId ? vinculos.lista : null;
  const usuario = perfil?.usuario ?? null;

  const travada = useMemo(() => {
    if (!precisa || !lista) return null;
    return resolverDivisaoTravada({
      cargo, perfilId: perfil?.id, usuario, setorId, divisoes, vinculos: lista, perfilPorUsuario,
    });
  }, [precisa, lista, cargo, perfil?.id, usuario, setorId, divisoes, perfilPorUsuario]);

  return {
    travada,
    pendente: (!!empresaId && cargoVeSoADivisao(cargo) && carregando) || (precisa && !lista),
  };
}
