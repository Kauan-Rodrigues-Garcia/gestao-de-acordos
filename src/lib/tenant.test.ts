/**
 * tenant.test.ts — o nome do sistema segue o PRODUTO da empresa.
 *
 * Pedido de 21/09/2026: no Comercial, o menu lateral mostrava «Gestão de
 * Acordos» em cima da aba Vendas. O vendedor entra pelo domínio da BookPlay,
 * então o slug do build não serve para decidir — a empresa dele serve.
 */
import { describe, it, expect } from 'vitest';
import type { Empresa } from '@/lib/supabase';
import { getTenantBranding, siteAceitaEmpresa, slugPeloEndereco } from './tenant';

const empresa = (slug: string, produto: string | null, nome: string) =>
  ({ id: slug, slug, produto, nome }) as unknown as Empresa;

describe('getTenantBranding', () => {
  it('Comercial se chama «Gestão Comercial», mesmo no domínio da BookPlay', () => {
    const b = getTenantBranding('bookplay', empresa('comercial', 'comercial', 'COMERCIAL'));
    expect(b.appName).toBe('Gestão Comercial');
    expect(b.loginTitle).toBe('Gestão Comercial');
  });

  it('a cobrança continua «Gestão de Acordos»', () => {
    expect(getTenantBranding('bookplay', empresa('bookplay', 'cobranca', 'BookPlay')).appName)
      .toBe('Gestão de Acordos');
    expect(getTenantBranding('pagueplay', empresa('pagueplay', 'cobranca', 'PaguePlay')).appName)
      .toBe('Gestão de Acordos');
  });

  it('sem a coluna `produto`, o slug da empresa decide', () => {
    expect(getTenantBranding('bookplay', empresa('comercial', null, 'COMERCIAL')).appName)
      .toBe('Gestão Comercial');
  });
});

describe('siteAceitaEmpresa — a cobrança é um produto só (06/10/2026)', () => {
  it('BookPlay e PaguePlay entram uma pelo site da outra', () => {
    expect(siteAceitaEmpresa('pagueplay', empresa('bookplay', 'cobranca', 'BookPlay'))).toBe(true);
    expect(siteAceitaEmpresa('bookplay', empresa('pagueplay', 'cobranca', 'PaguePlay'))).toBe(true);
  });

  it('sem a coluna produto, o slug conhecido decide', () => {
    expect(siteAceitaEmpresa('bookplay', empresa('pagueplay', null, 'PaguePlay'))).toBe(true);
  });

  it('o Comercial continua fora da cobrança, e a cobrança fora dele', () => {
    expect(siteAceitaEmpresa('bookplay', empresa('comercial', 'comercial', 'COMERCIAL'))).toBe(false);
    expect(siteAceitaEmpresa('comercial', empresa('bookplay', 'cobranca', 'BookPlay'))).toBe(false);
  });

  /*
   * 13/11/2026: o RH não tem site próprio e entra pelo da cobrança
   * (gestaodeacordos.com.br), ficando na empresa dele. Pelo Comercial, não.
   */
  it('o RH entra pelo site da cobrança, e não pelo do Comercial', () => {
    expect(siteAceitaEmpresa('bookplay', empresa('rh', 'rh', 'RH - Recursos Humanos'))).toBe(true);
    expect(siteAceitaEmpresa('pagueplay', empresa('rh', 'rh', 'RH'))).toBe(true);
    expect(siteAceitaEmpresa('comercial', empresa('rh', 'rh', 'RH'))).toBe(false);
  });

  it('empresa desconhecida não entra; site sem slug aceita todos', () => {
    expect(siteAceitaEmpresa('pagueplay', empresa('outra', null, 'Outra'))).toBe(false);
    expect(siteAceitaEmpresa('', empresa('outra', null, 'Outra'))).toBe(true);
  });
});

/*
 * Link único (14/12/2026): `gestaodeacordos.bookplay.com.br` serve todo mundo.
 * O «bookplay» do domínio não pode virar empresa — cada pessoa fica na dela.
 */
describe('slugPeloEndereco — palpite só nos domínios antigos da Vercel', () => {
  it('o link único não tem empresa', () => {
    expect(slugPeloEndereco('gestaodeacordos.bookplay.com.br')).toBe('');
    expect(slugPeloEndereco('GESTAODEACORDOS.BOOKPLAY.COM.BR')).toBe('');
  });

  it('domínio qualquer, IP e localhost também não', () => {
    expect(slugPeloEndereco('pagueplay.exemplo.com')).toBe('');
    expect(slugPeloEndereco('192.168.4.104')).toBe('');
    expect(slugPeloEndereco('localhost')).toBe('');
  });

  it('os domínios antigos continuam como antes', () => {
    expect(slugPeloEndereco('pagueplay.gestaodeacordos.com.br')).toBe('pagueplay');
    expect(slugPeloEndereco('bookplay.gestaodeacordos.com.br')).toBe('bookplay');
    expect(slugPeloEndereco('www.gestaodeacordos.com.br')).toBe('');
    expect(slugPeloEndereco('gestao-pagueplay.vercel.app')).toBe('pagueplay');
  });
});
