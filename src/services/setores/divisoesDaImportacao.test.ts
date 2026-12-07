/**
 * De qual divisão é cada linha do 58 — mesma ordem da trava de divisão:
 * equipe do cadastro > login de recebedor > clone; linha sem cadastro pelo login.
 */
import { describe, expect, it } from 'vitest';
import { montarDivisaoDaLinha } from './divisoesDaImportacao';
import type { DivisaoDoSetor } from './divisoes';
import type { VinculoDeEquipe } from '@/services/equipes/equipeMembros';

const div = (id: string, ordem: number, equipes: string[], recebedores: string[] = []): DivisaoDoSetor => ({
  id, setorId: 'receptivo', nome: id, ordem, ativo: true, equipes, recebedores,
});
const v = (pessoa_id: string, equipe_id: string, papel: VinculoDeEquipe['papel'] = 'membro'): VinculoDeEquipe => ({
  pessoa_id, equipe_id, papel, conta_recebimento: true, criado_em: null,
});

const divisoes = [
  div('0800', 1, ['eq-karolaine', 'eq-luciana'], ['pagueplay_play1']),
  div('a-vencer', 2, ['eq-luan']),
];
const vinculos = [
  v('p_layra', 'eq-karolaine'),
  v('p_heloisa', 'eq-luan'),
  v('p_luan', 'eq-luan', 'lider'),
  // Membro do 0800 e clone na A Vencer: fica no 0800 (equipe do cadastro).
  v('p_dupla', 'eq-luciana'),
  v('p_dupla', 'eq-luan', 'clone'),
];

describe('montarDivisaoDaLinha', () => {
  const divisaoDaLinha = montarDivisaoDaLinha(divisoes, vinculos, {});

  it('pela equipe da pessoa', () => {
    expect(divisaoDaLinha('p_layra', 'LAYRA_CARINI')).toBe('0800');
    expect(divisaoDaLinha('p_heloisa', 'heloisa_lima')).toBe('a-vencer');
    expect(divisaoDaLinha('p_luan', 'LUAN_BARRETO')).toBe('a-vencer');
  });

  it('uma divisão só por pessoa: a equipe do cadastro ganha do clone', () => {
    expect(divisaoDaLinha('p_dupla', 'dupla')).toBe('0800');
  });

  it('linha sem cadastro pelo login de recebedor, sem olhar maiúscula', () => {
    expect(divisaoDaLinha(null, 'Pagueplay_Play1')).toBe('0800');
  });

  it('quem não cabe em nenhuma é «Sem divisão»', () => {
    expect(divisaoDaLinha(null, 'LUIZ_F_SANTOS')).toBeNull();
    expect(divisaoDaLinha('p_desconhecido', 'x')).toBeNull();
  });
});
