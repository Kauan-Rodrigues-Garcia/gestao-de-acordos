import { describe, expect, it } from 'vitest';
import { chaveDaMusica, juntarMusicas, linkDeMusica, mesmaMusica, musicaDaBusca, musicasDoBanco, recebeOCard, situacaoDaResposta, textoValido, type Musica } from './musicas';

const m = (titulo: string): Musica => ({
  titulo, artista: 'Artista', capa: null, link: `https://www.youtube.com/watch?v=${titulo}`, origem: 'busca',
});

describe('situacaoDaResposta', () => {
  it('pede 3 músicas; a animada é só aviso', () => {
    expect(situacaoDaResposta([]).frase).toBe('Faltam 3 músicas');
    expect(situacaoDaResposta([m('a'), m('b')]).frase).toBe('Falta 1 música');
    expect(situacaoDaResposta([m('a'), m('b'), m('c')]).ok).toBe(true);
  });
  it('repetida não conta duas vezes', () => {
    expect(situacaoDaResposta([m('Evidências'), m('evidencias'), m('c')]).ok).toBe(false);
  });
  it('mais de 5 não passa', () => {
    expect(situacaoDaResposta(['a', 'b', 'c', 'd', 'e', 'f'].map(m)).ok).toBe(false);
  });
});

describe('quem recebe', () => {
  it('líder e gerência', () => {
    expect(['lider', 'gerencia'].every(recebeOCard)).toBe(true);
    expect(['operador', 'elite', 'diretoria', 'super_admin', null].some(recebeOCard)).toBe(false);
  });
});

describe('linkDeMusica', () => {
  it('aceita uma música do YouTube ou do Spotify', () => {
    expect(linkDeMusica('https://youtu.be/dQw4w9WgXcQ?si=x')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(linkDeMusica('https://open.spotify.com/intl-pt/track/4uLU6hMCjMI75M1A2tKUQC?si=1')).toBe('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  });
  it('playlist, outro site e texto solto não valem', () => {
    for (const t of ['https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS', 'https://exemplo.com/x', 'evidências', '']) expect(linkDeMusica(t)).toBeNull();
  });
});

describe('textoValido', () => {
  it('recusa vazio, pontuação e letra repetida', () => {
    for (const t of ['', '  ', '...', 'aaaa', 'x']) expect(textoValido(t)).toBe(false);
    for (const t of ['Evidências', 'U2', '방탄소년단']) expect(textoValido(t)).toBe(true);
  });
});

describe('o que vem de fora', () => {
  it('o resultado da busca do player vira música', () => {
    const r = musicaDaBusca({ video: 'dQw4w9WgXcQ', titulo: 'Happy', canal: '', capa: 'https://i.ytimg.com/vi/x/mqdefault.jpg' });
    expect(r).toEqual({ titulo: 'Happy', artista: 'YouTube', capa: 'https://i.ytimg.com/vi/x/mqdefault.jpg', link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', origem: 'busca' });
    expect(mesmaMusica(r, { ...r, titulo: 'Outro nome' })).toBe(true);
  });
  it('do banco só passam endereços conhecidos', () => {
    const [x] = musicasDoBanco([{ titulo: 'A', artista: 'B', link: 'javascript:1', capa: 'http://x' }]);
    expect(x).toMatchObject({ link: '', capa: null });
    expect(musicasDoBanco([{ titulo: 'A' }])).toEqual([]);
  });
});

describe('juntarMusicas', () => {
  it('soma pedidos da mesma música, as mais pedidas primeiro', () => {
    const r = juntarMusicas([{ nome: 'Ana', musicas: [m('Amor'), m('Happy')] }, { nome: 'Bia', musicas: [m('HAPPY')] }]);
    expect(r.map(x => [chaveDaMusica(x), x.por])).toEqual([['happy|artista', ['Ana', 'Bia']], ['amor|artista', ['Ana']]]);
  });
});
