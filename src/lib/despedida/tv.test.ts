import { describe, expect, it } from 'vitest';
import { ehTvDePareamento, enderecoNovoDaTv, origemParaTv, tokenDaTvValido } from './tv';

const TOKEN = 'a'.repeat(32) + '0123456789abcdef0123456789abcdef';

describe('TV na virada', () => {
  it('reconhece só o /tv de verdade, não as demonstrações nem outras rotas', () => {
    expect(ehTvDePareamento('#/tv')).toBe(true);
    expect(ehTvDePareamento('#/tv/')).toBe(true);
    expect(ehTvDePareamento('#/tv?x=1')).toBe(true);
    expect(ehTvDePareamento('#/tv?demo=1&tema=oceano')).toBe(false);
    expect(ehTvDePareamento('#/tvs')).toBe(false);
    expect(ehTvDePareamento('#/modo-tv')).toBe(false);
    expect(ehTvDePareamento('')).toBe(false);
  });

  it('leva o token válido para o /tv do link novo', () => {
    expect(enderecoNovoDaTv(TOKEN, 'https://novo.exemplo/')).toBe(`https://novo.exemplo/#/tv?entrar=${TOKEN}`);
  });

  it('sem token, ou com lixo no lugar, vai só para o /tv', () => {
    expect(enderecoNovoDaTv(null, 'https://novo.exemplo')).toBe('https://novo.exemplo/#/tv');
    expect(enderecoNovoDaTv('abc"><script>', 'https://novo.exemplo')).toBe('https://novo.exemplo/#/tv');
    expect(tokenDaTvValido(TOKEN.toUpperCase())).toBe(false);
  });

  it('o atalho e o editor nunca apontam para o link antigo', () => {
    expect(origemParaTv('bookplay.gestaodeacordos.com.br', 'https://bookplay.gestaodeacordos.com.br'))
      .toBe('https://gestaodeacordos.bookplay.com.br');
    expect(origemParaTv('algo.vercel.app', 'https://algo.vercel.app')).toBe('https://gestaodeacordos.bookplay.com.br');
    expect(origemParaTv('gestaodeacordos.bookplay.com.br', 'https://gestaodeacordos.bookplay.com.br/'))
      .toBe('https://gestaodeacordos.bookplay.com.br');
    expect(origemParaTv('localhost', 'http://localhost:5173')).toBe('http://localhost:5173');
  });
});
