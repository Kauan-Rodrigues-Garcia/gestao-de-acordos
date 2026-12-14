/**
 * O menu da Cantina (14/12/2026): a aba de pedir passa pela trava de liberação
 * e a empresa Cantina vê só o painel e a configuração.
 */
import { describe, expect, it } from 'vitest';
import { abasDoMenu, type ContextoMenu } from './menuLateral';
import { ROUTE_PATHS } from './index';
import { CANTINA_LIBERADA } from './cantinaLiberacao';

function ctx(over: Partial<ContextoMenu> = {}): ContextoMenu {
  return {
    cargo: 'operador', produto: 'cobranca', isPaguePlay: false, isBookplay: true,
    temPermissao: () => true, acessoTickets: true, ...over,
  };
}
const rotas = (c: ContextoMenu) => abasDoMenu(c).map(i => i.to);

describe('menu da Cantina', () => {
  it('antes de liberar, só o super_admin vê a aba de pedir', () => {
    if (CANTINA_LIBERADA) return; // depois de liberada, vale a chave ver_cantina
    expect(rotas(ctx({ cargo: 'operador' }))).not.toContain(ROUTE_PATHS.CANTINA);
    expect(rotas(ctx({ cargo: 'administrador' }))).not.toContain(ROUTE_PATHS.CANTINA);
    expect(rotas(ctx({ cargo: 'super_admin' }))).toContain(ROUTE_PATHS.CANTINA);
  });

  it('a empresa Cantina vê o painel e a configuração, e nada da cobrança', () => {
    const cantina = rotas(ctx({
      cargo: 'cantina', produto: 'cantina', isBookplay: false,
      temPermissao: k => k === 'cantina_painel',
    }));
    expect(cantina).toEqual([ROUTE_PATHS.CANTINA_PAINEL, ROUTE_PATHS.CANTINA_CONFIGURAR]);
  });

  it('o administrador, mesmo com toda chave, não vê painel nem configuração', () => {
    const r = rotas(ctx({ cargo: 'administrador', produto: 'cantina', isBookplay: false, temPermissao: () => true }));
    expect(r).not.toContain(ROUTE_PATHS.CANTINA_PAINEL);
    expect(r).not.toContain(ROUTE_PATHS.CANTINA_CONFIGURAR);
    expect(rotas(ctx({ cargo: 'super_admin', produto: 'cantina', isBookplay: false })))
      .toEqual(expect.arrayContaining([ROUTE_PATHS.CANTINA_PAINEL, ROUTE_PATHS.CANTINA_CONFIGURAR]));
  });

  it('sem a chave cantina_painel, nem painel nem configuração', () => {
    const r = rotas(ctx({ cargo: 'cantina', produto: 'cantina', isBookplay: false, temPermissao: () => false }));
    expect(r).not.toContain(ROUTE_PATHS.CANTINA_PAINEL);
    expect(r).not.toContain(ROUTE_PATHS.CANTINA_CONFIGURAR);
  });
});
