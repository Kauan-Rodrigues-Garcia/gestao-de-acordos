import { describe, expect, it } from 'vitest';
import type { FotoDoLivro } from './livro';
import { contarNoLivro, folhaDaPagina, fotosDoLivro, montarPaginas, procurarNoLivro, setoresDoLivro } from './paginas';

/*
 * As páginas do livro (02/12/2026, tarde): a contagem, o filtro de
 * setor, a ordem e a busca que leva direto para a folha certa.
 */
const pessoa = (id: string, nome: string, setor: string | null) => ({ id, nome, foto: null, setor });
let n = 0;
function foto(a: ReturnType<typeof pessoa>, b: ReturnType<typeof pessoa>, extra: Partial<FotoDoLivro> = {}): FotoDoLivro {
  n += 1;
  return { semente: n, cabine: 0, chave: n, quando: n * 1000, pessoas: [a, b], publicadaEm: n * 1000, envieiEu: false, enviouPar: false, curtidas: [], ...extra };
}

const ana = pessoa('a', 'Ana Paula', 'Play 2'), bruno = pessoa('b', 'Bruno Lima', 'Play 2');
const carla = pessoa('c', 'Carla Mendes', 'Play 5'), diego = pessoa('d', 'Diego Álvares', 'Play 5');

describe('as páginas do livro', () => {
  it('conta fotos e pessoas (só as publicadas; quem está em duas fotos conta uma vez)', () => {
    const fotos = [foto(ana, bruno), foto(carla, diego), foto(ana, carla), foto(bruno, diego, { publicadaEm: null })];
    expect(contarNoLivro(fotos)).toEqual({ fotos: 3, pessoas: 4 });
  });

  it('filtra por setor e ordena por mais novas e mais curtidas', () => {
    const f1 = foto(ana, bruno), f2 = foto(carla, diego, { curtidas: [{ id: 'x', nome: 'X' }, { id: 'y', nome: 'Y' }] }), f3 = foto(ana, bruno, { curtidas: [{ id: 'x', nome: 'X' }] });
    const fotos = [f1, f2, f3];
    expect(fotosDoLivro(fotos, 'livro', null)).toEqual([f1, f2, f3]);
    expect(fotosDoLivro(fotos, 'novas', null)).toEqual([f3, f2, f1]);
    expect(fotosDoLivro(fotos, 'curtidas', null)).toEqual([f2, f3, f1]);
    expect(fotosDoLivro(fotos, 'livro', 'Play 5')).toEqual([f2]);
    expect(setoresDoLivro(fotos)).toEqual(['Play 2', 'Play 5']);
  });

  it('a minha que falta o par vai sempre no fim', () => {
    const minha = foto(ana, carla, { publicadaEm: null, quando: 1 });
    const outra = foto(ana, bruno);
    expect(fotosDoLivro([minha, outra], 'novas', null)).toEqual([outra, minha]);
  });

  it('a busca acha pelo nome (sem acento) ou setor e diz a folha certa', () => {
    const lista = Array.from({ length: 9 }, (_, i) => (i === 6 ? foto(carla, diego) : foto(ana, bruno)));
    const paginas = montarPaginas(lista);
    const [achado] = procurarNoLivro(lista, 'diego alvares');
    expect(achado.foto).toBe(lista[6]);
    // a página da busca é a mesma que o livro monta, e a folha mostra essa página
    const conteudo = paginas[achado.pagina];
    expect(conteudo.tipo === 'fotos' && conteudo.fotos.includes(lista[6])).toBe(true);
    const s = achado.folha;
    expect([2 * s - 1, 2 * s]).toContain(achado.pagina);
    expect(procurarNoLivro(lista, 'play 5')).toHaveLength(1);
    expect(procurarNoLivro(lista, 'a')).toEqual([]); // uma letra só não procura
  });

  it('o fim cai sempre na página da direita', () => {
    for (let k = 0; k < 9; k++) {
      const ps = montarPaginas(Array.from({ length: k }, () => foto(ana, bruno)));
      expect(ps.at(-1)?.tipo).toBe('fim');
      expect((ps.length - 1) % 2).toBe(0);
    }
    expect([0, 1, 2, 3, 4].map(folhaDaPagina)).toEqual([0, 1, 1, 2, 2]);
  });
});
