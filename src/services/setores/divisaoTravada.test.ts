/**
 * Divisão travada (02/12/2026): operador, elite e líder de um setor com
 * divisão só enxergam a própria divisão; a gerência para cima, o setor todo.
 */
import { describe, expect, it } from 'vitest';
import type { VinculoDeEquipe } from '@/services/equipes/equipeMembros';
import type { DivisaoDoSetor } from './divisoes';
import {
  cargoVeSoADivisao, estaNaDivisao, fontesDosVinculos, resolverDivisaoTravada, rotuloDaDivisao,
} from './divisaoTravada';

const RECEPTIVO = 'setor-receptivo';

const v = (
  pessoa: string, equipe: string, papel: VinculoDeEquipe['papel'], conta = true,
): VinculoDeEquipe => ({ pessoa_id: pessoa, equipe_id: equipe, papel, conta_recebimento: conta, criado_em: null });

const vinculos: VinculoDeEquipe[] = [
  v('ana', 'eq-karolaine', 'membro'),
  v('bia', 'eq-luciana', 'membro'),
  v('caio', 'eq-luan', 'membro'),
  v('karolaine', 'eq-karolaine', 'lider'),
  v('luan', 'eq-luan', 'lider'),
  v('dani', 'eq-sem', 'membro'),            // equipe do Receptivo fora de divisão
  // A Ana também está clonada no A Vencer: continua só na 0800 (equipe própria manda).
  v('ana', 'eq-luan', 'clone'),
  // O Edu é do Play 1 e está clonado no A Vencer, contando no recebimento.
  v('edu', 'eq-p1', 'membro'),
  v('edu', 'eq-luan', 'clone'),
  // Clone que NÃO conta no recebimento não entra.
  v('fabi', 'eq-luan', 'clone', false),
];

const div0800: DivisaoDoSetor = {
  id: 'd-0800', setorId: RECEPTIVO, nome: '0800', ordem: 1, ativo: true,
  equipes: ['eq-karolaine', 'eq-luciana'], recebedores: ['pagueplay_play1'],
};
const divVencer: DivisaoDoSetor = {
  id: 'd-vencer', setorId: RECEPTIVO, nome: 'A Vencer', ordem: 2, ativo: true,
  equipes: ['eq-luan'], recebedores: [],
};
const divisoes = [div0800, divVencer];

const base = {
  setorId: RECEPTIVO, divisoes, vinculos, perfilPorUsuario: {} as Record<string, string>,
};

describe('cargoVeSoADivisao', () => {
  it('operador, elite e líder ficam presos; gerência para cima não', () => {
    expect(cargoVeSoADivisao('operador')).toBe(true);
    expect(cargoVeSoADivisao('elite')).toBe(true);
    expect(cargoVeSoADivisao('lider')).toBe(true);
    expect(cargoVeSoADivisao('gerencia')).toBe(false);
    expect(cargoVeSoADivisao('diretoria')).toBe(false);
    expect(cargoVeSoADivisao('administrador')).toBe(false);
    expect(cargoVeSoADivisao('super_admin')).toBe(false);
    expect(cargoVeSoADivisao(null)).toBe(false);
  });
});

describe('fontesDosVinculos', () => {
  it('membro é a equipe do cadastro; liderança na falta dele; clone que conta é extra', () => {
    const f = fontesDosVinculos(vinculos);
    expect(f.operadorEquipeMap.ana.equipe_id).toBe('eq-karolaine');
    expect(f.operadorEquipeMap.karolaine.equipe_id).toBe('eq-karolaine');
    expect(f.equipesExtrasPorOperador.ana).toEqual(['eq-luan']);
    expect(f.equipesExtrasPorOperador.fabi).toBeUndefined();
  });
});

describe('resolverDivisaoTravada', () => {
  it('operador da 0800 fica na 0800, com as pessoas e o recebedor dela', () => {
    const d = resolverDivisaoTravada({ ...base, cargo: 'operador', perfilId: 'ana' });
    expect(d?.nome).toBe('0800');
    expect([...d!.pessoas].sort()).toEqual(['ana', 'bia', 'karolaine']);
    expect(estaNaDivisao(d!, null, 'Pagueplay_Play1')).toBe(true);
    expect(estaNaDivisao(d!, 'caio')).toBe(false);
  });

  it('líder do A Vencer fica no A Vencer, com o clone de outro setor que conta', () => {
    const d = resolverDivisaoTravada({ ...base, cargo: 'lider', perfilId: 'luan' });
    expect(d?.nome).toBe('A Vencer');
    expect([...d!.pessoas].sort()).toEqual(['caio', 'edu', 'luan']);
    // A Ana é da 0800 pela equipe dela: não aparece duas vezes.
    expect(d!.pessoas.has('ana')).toBe(false);
  });

  it('gerência não trava: vê o setor inteiro', () => {
    expect(resolverDivisaoTravada({ ...base, cargo: 'gerencia', perfilId: 'ana' })).toBeNull();
  });

  it('pessoa em «Sem divisão» não trava', () => {
    expect(resolverDivisaoTravada({ ...base, cargo: 'operador', perfilId: 'dani' })).toBeNull();
  });

  it('setor sem divisão não trava', () => {
    expect(resolverDivisaoTravada({ ...base, setorId: 'setor-play1', cargo: 'operador', perfilId: 'edu' })).toBeNull();
  });

  it('recebedor sem equipe acha a divisão pelo próprio login', () => {
    const d = resolverDivisaoTravada({
      ...base, cargo: 'operador', perfilId: 'conta-play1', usuario: 'pagueplay_play1',
    });
    expect(d?.nome).toBe('0800');
    expect(d!.pessoas.has('conta-play1')).toBe(true);
  });

  it('o rótulo diz o setor e a divisão', () => {
    const d = resolverDivisaoTravada({ ...base, cargo: 'operador', perfilId: 'caio' })!;
    expect(rotuloDaDivisao(d, 'Receptivo')).toBe('Receptivo · A Vencer');
  });
});
