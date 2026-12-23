// @vitest-environment node
/**
 * batalha.sql.test.ts — as migrations da Batalha Naval (20261217160000, 20261221120000 e 20261223110000) num
 * Postgres de verdade (PGlite, em memória; não é o banco).
 *
 * O que mais importa provar: a posição dos barcos NÃO sai do banco. Depois, as
 * regras do tiro, da fila, do prêmio e da recomendação.
 */
import type { PGlite } from '@electric-sql/pglite';
import { resolve } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MIGRATIONS, PAINEL, TOKEN_TV, chamar, criarBancoDaBatalha, pessoa } from '../../../../vite-plugins/lab-batalha-banco';
import { CHANCES, frotaParaChance, TABULEIROS } from './regras';
import type { EstadoBatalha, RespostaTiro } from './tipos';

const LIDER = pessoa(0), CAIO = pessoa(1), BIANCA = pessoa(4), SOFIA = pessoa(8), FORA = pessoa(19), OUTRO_LIDER = pessoa(6);
const TODOS = [LIDER, CAIO, BIANCA, SOFIA];
const CONFIG = { linhas: 10, colunas: 16, frota: [5, 4, 3, 2], bombas: 6, regra_tiro: 'enquanto_acertar', bomba_efeito: 'vez', premio_modo: 'manual' };

let db: PGlite;
const rpc = <T>(uid: string | null, nome: string, args: Record<string, unknown> = {}) => chamar<T>(db, uid, nome, args);
const criar = (cfg: Record<string, unknown> = {}, gente = TODOS) =>
  rpc<string>(LIDER, 'fn_batalha_criar', { p_painel: PAINEL, p_config: { ...CONFIG, ...cfg }, p_participantes: gente });
const ver = (id: string, uid = CAIO) => rpc<EstadoBatalha>(uid, 'fn_batalha_ver', { p_partida: id });
const chance = (id: string, gente: string[], porValor = false) =>
  rpc<number>(LIDER, 'fn_batalha_dar_chance', { p_partida: id, p_pessoas: gente, p_motivo: 'teste', p_por_valor: porValor });
/** Só o teste lê o segredo, e pela tabela, como dono do banco. */
const segredo = async () => (await db.query<{ tipo: string; casas: number[] }>('select tipo, casas from public.batalha_segredo order by item')).rows;
async function atirar(id: string, uid: string, casa: number) {
  const e = await ver(id);
  return rpc<RespostaTiro>(uid, 'fn_batalha_atirar', { p_partida: id, p_vez: e.vez!.id, p_casa: casa });
}

beforeAll(async () => { db = await criarBancoDaBatalha(resolve(__dirname, '../../../..')); }, 60_000);
beforeEach(async () => { await db.exec('truncate public.batalha_partidas cascade; truncate realtime.enviados;'); });

describe('o segredo', () => {
  it('a tabela não abre para ninguém logado nem para a TV', async () => {
    await criar();
    for (const papel of ['authenticated', 'anon']) {
      await db.exec(`set role ${papel}`);
      await expect(db.query('select * from public.batalha_segredo')).rejects.toThrow(/permission denied/);
      await expect(db.query('select item from public.batalha_tiros')).rejects.toThrow(/permission denied/);
      await db.exec('reset role');
    }
  });

  it('as peças internas também não podem ser chamadas pela tela', async () => {
    const id = await criar();
    for (const [f, a] of [['fn_batalha_estado', { p_partida: id }], ['fn_batalha_esconder', { p_partida: id }],
      ['fn_batalha_atirar_interno', { p_partida: id, p_vez: id, p_casa: 0 }], ['fn_batalha_sorteio', { p_n: 3 }]] as const) {
      await expect(rpc(LIDER, f, a)).rejects.toThrow(/permission denied/);
    }
  });

  it('nada que chega na tela muda com o lugar dos barcos', async () => {
    // Mesma partida, dois mares diferentes: se a resposta é igual, ela não conta nada.
    const id = await criar();
    const limpo = (x: unknown) => JSON.stringify(x, (k, v) => (['agora', 'em'].includes(k) ? undefined : v));
    const fotos = async () => [
      limpo(await ver(id)), limpo(await rpc(LIDER, 'fn_batalha_controle', { p_partida: id })),
      limpo(await rpc(null, 'fn_tv_batalha', { p_token: TOKEN_TV })), limpo(await rpc(CAIO, 'fn_batalha_minhas')),
    ];
    const antes = await fotos();
    const lugares = JSON.stringify(await segredo());
    await db.query('select public.fn_batalha_esconder($1)', [id]);
    expect(JSON.stringify(await segredo())).not.toBe(lugares);
    expect(await fotos()).toEqual(antes);
  });

  it('o acerto não diz o tamanho; o barco só aparece inteiro quando afunda', async () => {
    const id = await criar();
    await chance(id, [CAIO]);
    const grande = (await segredo()).find(s => s.casas.length === 4)!.casas;
    for (const c of grande.slice(0, 3)) {
      const r = await atirar(id, CAIO, c);
      expect(r).toMatchObject({ ok: true, resultado: 'acerto', fim: false });
      expect(r.estado!.afundados).toEqual([]);
      expect(Object.keys(r.estado!.tiros[0]).sort()).toEqual(['casa', 'em', 'n', 'r', 'vez']);
    }
    const r = await atirar(id, CAIO, grande[3]);
    expect(r.resultado).toBe('afundou');
    expect(r.estado!.afundados.map(a => a.casas)).toEqual([grande]);
  });

  it('os avisos do tempo real só levam a casa já atirada: nada escondido, nem resultado', async () => {
    const id = await criar();
    await chance(id, [CAIO]);
    await atirar(id, CAIO, 0);
    const { rows } = await db.query<{ payload: Record<string, unknown> }>('select payload from realtime.enviados');
    expect(rows.length).toBeGreaterThan(3);
    for (const r of rows) {
      const pode = r.payload.tipo === 'tiro' ? ['tipo', 'partida', 'mar', 'n', 'casa', 'em'] : ['tipo', 'partida'];
      expect(Object.keys(r.payload).filter(k => !pode.includes(k))).toEqual([]);
    }
  });
});

describe('o mar', () => {
  it('põe a frota certa, sem encostar, dentro do tabuleiro e sem bomba em cima de barco', async () => {
    const id = await criar();
    const vistos = new Set<string>();
    for (let rodada = 0; rodada < 25; rodada++) {
      await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id });
      const s = await segredo();
      const barcos = s.filter(x => x.tipo === 'barco');
      expect([1, 2, 3, 4].map(t => barcos.filter(b => b.casas.length === t).length)).toEqual(CONFIG.frota);
      expect(s.filter(x => x.tipo === 'bomba')).toHaveLength(6);
      const dono = new Map<number, number>();
      s.forEach((x, i) => x.casas.forEach(c => { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThan(160); expect(dono.has(c)).toBe(false); dono.set(c, i); }));
      barcos.forEach((b, i) => {
        const passos = b.casas.slice(1).map((c, k) => c - b.casas[k]);
        expect(passos.every(p => p === passos[0] && (p === 1 || p === 16))).toBe(true);
        if (passos[0] === 1) expect(new Set(b.casas.map(c => Math.floor(c / 16))).size).toBe(1);
        barcos.forEach((o, j) => {
          if (i !== j) for (const x of b.casas) for (const y of o.casas) {
            expect(Math.max(Math.abs((x % 16) - (y % 16)), Math.abs(Math.floor(x / 16) - Math.floor(y / 16)))).toBeGreaterThan(1);
          }
        });
      });
      vistos.add(JSON.stringify(s));
    }
    expect(vistos.size).toBe(25);
  }, 30_000);

  it('embaralhar limpa tiros e bandeiras, e guarda a fila', async () => {
    const id = await criar();
    await chance(id, [CAIO, BIANCA]);
    const agua = [...Array(160).keys()].filter(c => c);
    const ocupadas = new Set((await segredo()).flatMap(s => s.casas));
    await atirar(id, CAIO, agua.find(c => !ocupadas.has(c))!);
    await rpc(SOFIA, 'fn_batalha_bandeira', { p_partida: id, p_casa: agua.findLast(c => !ocupadas.has(c))! });
    expect((await ver(id)).bandeiras).toHaveLength(1);
    await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id });
    const e = await ver(id);
    expect(e.partida.mar).toBe(2);
    expect([e.tiros, e.bandeiras, e.afundados]).toEqual([[], [], []]);
    expect(e.vez?.perfil_id).toBe(BIANCA);
    expect(e.feitas).toHaveLength(1);
  });

  it('recusa frota que não cabe', async () => {
    await expect(criar({ frota: [0, 0, 0, 30], bombas: 41 })).rejects.toThrow(/Não cabe/);
    await expect(criar({ frota: [0, 0, 0, 41], bombas: 0 })).rejects.toThrow(/Não cabe/);
    await expect(criar({ frota: [241, 0, 0, 0] })).rejects.toThrow(/Frota inválida/);
  });

  it.each(TABULEIROS.flatMap(t => CHANCES.map(c => [t.nome, c, t] as const)))('mar %s com chance %d: cabe tudo, sem um barco em cima do outro', async (_n, c, t) => {
    const frota = frotaParaChance(t, c, true), total = t.linhas * t.colunas;
    const id = await criar({ linhas: t.linhas, colunas: t.colunas, frota, bombas: t.bombas, especial: true });
    let pior = 0;
    for (let rodada = 0; rodada < 6; rodada++) {
      const s = await segredo(), barcos = s.filter(x => x.tipo === 'barco'), casas = s.flatMap(x => x.casas);
      expect([1, 2, 3, 4].map(n => barcos.filter(b => b.casas.length === n).length)).toEqual(frota.map((q, i) => (i ? q : q + 1)));
      expect(new Set(casas).size).toBe(casas.length);
      expect(casas.every(x => x >= 0 && x < total)).toBe(true);
      expect(s.filter(x => x.tipo === 'bomba')).toHaveLength(t.bombas);
      for (const { casas: b } of barcos) {
        const passos = b.slice(1).map((x, k) => x - b[k]);
        expect(passos.every(p => p === passos[0] && (p === 1 || p === t.colunas))).toBe(true);
        if (passos[0] === 1) expect(new Set(b.map(x => Math.floor(x / t.colunas))).size).toBe(1);
      }
      const t0 = performance.now();
      await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id });
      pior = Math.max(pior, performance.now() - t0);
    }
    expect(pior).toBeLessThan(4000);
  }, 60_000);

  it('só barco grande até a borda: enche o mar inteiro', async () => {
    await criar({ linhas: 8, colunas: 12, frota: [0, 0, 0, 24], bombas: 0 });
    expect(new Set((await segredo()).flatMap(s => s.casas)).size).toBe(96);
  });
});

describe('a vez', () => {
  it('só quem está na vez atira, e só uma vez em cada quadradinho', async () => {
    const id = await criar();
    await chance(id, [CAIO, BIANCA]);
    const e = await ver(id);
    expect(e.vez?.perfil_id).toBe(CAIO);
    expect(e.fila.map(f => f.perfil_id)).toEqual([BIANCA]);
    expect(await rpc(BIANCA, 'fn_batalha_atirar', { p_partida: id, p_vez: e.vez!.id, p_casa: 1 })).toMatchObject({ ok: false });
    const barco = (await segredo())[0].casas[0];
    expect(await atirar(id, CAIO, barco)).toMatchObject({ ok: true, resultado: 'acerto' });
    expect(await atirar(id, CAIO, barco)).toMatchObject({ ok: false, motivo: expect.stringContaining('já foi') });
    expect(await atirar(id, CAIO, 160)).toMatchObject({ ok: false });
  });

  it('errou, passa para a próxima pessoa; a TV pareada atira por quem está na vez', async () => {
    const id = await criar();
    await chance(id, [CAIO, BIANCA]);
    const ocupadas = new Set((await segredo()).flatMap(s => s.casas));
    const livres = [...Array(160).keys()].filter(c => !ocupadas.has(c));
    const e = await ver(id);
    expect(await rpc(null, 'fn_tv_batalha_atirar', { p_token: 'b'.repeat(64), p_vez: e.vez!.id, p_casa: livres[0] })).toMatchObject({ ok: false });
    const r = await rpc<RespostaTiro>(null, 'fn_tv_batalha_atirar', { p_token: TOKEN_TV, p_vez: e.vez!.id, p_casa: livres[0] });
    expect(r).toMatchObject({ ok: true, resultado: 'agua', fim: true });
    expect(r.estado!.vez?.perfil_id).toBe(BIANCA);
    // Clique atrasado, com a vez antiga: não gasta a chance da Bianca.
    expect(await rpc(null, 'fn_tv_batalha_atirar', { p_token: TOKEN_TV, p_vez: e.vez!.id, p_casa: livres[1] })).toMatchObject({ ok: false });
  });

  it.each([['um', 1], ['ate_afundar', 2], ['enquanto_acertar', 3]])('regra %s: encerra depois de %i acertos', async (regra, esperado) => {
    const id = await criar({ regra_tiro: regra });
    await chance(id, [CAIO]);
    const s = await segredo();
    const dois = s.find(x => x.casas.length === 2)!.casas, um = s.find(x => x.tipo === 'barco' && x.casas.length === 1)!.casas;
    let n = 0;
    for (const c of [...dois, ...um]) { const r = await atirar(id, CAIO, c); n++; if (r.fim) break; }
    expect(n).toBe(esperado);
    const e = await ver(id);
    if (regra === 'enquanto_acertar') expect(e.vez?.acertos).toBe(3);
    else expect(e.feitas[0]).toMatchObject({ acertos: esperado, perfil_id: CAIO });
  });

  it.each([['vez', 1], ['acertos', 0]])('bomba com efeito «%s» deixa %i acerto', async (efeito, sobra) => {
    const id = await criar({ bomba_efeito: efeito });
    await chance(id, [CAIO]);
    const s = await segredo();
    await atirar(id, CAIO, s[0].casas[0]);
    const r = await atirar(id, CAIO, s.find(x => x.tipo === 'bomba')!.casas[0]);
    expect(r).toMatchObject({ resultado: 'bomba', fim: true });
    expect(r.estado!.feitas[0]).toMatchObject({ acertos: sobra, fim: 'bomba' });
  });

  it('afundou tudo: para a fila até embaralhar', async () => {
    const id = await criar({ frota: [1, 1, 0, 0], bombas: 0 });
    await chance(id, [CAIO, BIANCA]);
    for (const c of (await segredo()).flatMap(x => x.casas)) await atirar(id, CAIO, c);
    let e = await ver(id);
    expect(e.partida.mar_limpo).toBe(true);
    expect(e.vez).toBeNull();
    expect(e.fila).toHaveLength(1);
    await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id });
    e = await ver(id);
    expect(e.vez?.perfil_id).toBe(BIANCA);
  });

  it('pausada, ninguém atira', async () => {
    const id = await criar();
    await chance(id, [CAIO]);
    await rpc(LIDER, 'fn_batalha_ajustar', { p_partida: id, p_pausada: true, p_na_tv: null, p_som: null });
    expect(await atirar(id, CAIO, 3)).toMatchObject({ ok: false, motivo: expect.stringContaining('pausou') });
  });
});

describe('o prêmio', () => {
  it('sorteia do melhor nível aberto, desconta do estoque e cai de nível quando acaba', async () => {
    const id = await criar({
      premio_modo: 'sorteio', premios: [{ nivel: 1, nome: 'Bombom', quantidade: null }, { nivel: 2, nome: 'Folga', quantidade: 1 }],
    });
    const s = await segredo();
    const trios = s.filter(x => x.casas.length === 3), bombas = s.filter(x => x.tipo === 'bomba');
    for (const i of [0, 1]) {
      await chance(id, [CAIO]);
      await atirar(id, CAIO, trios[i].casas[0]);
      await atirar(id, CAIO, trios[i].casas[1]);
      await atirar(id, CAIO, bombas[i].casas[0]);
    }
    const e = await ver(id);
    expect(e.feitas.map(f => f.premio)).toEqual(['Bombom', 'Folga']);
    expect(e.premios.find(p => p.nome === 'Folga')?.restam).toBe(0);
  });

  it('manual: sem prêmio sorteado, o líder anota; sorteio exige prêmio cadastrado', async () => {
    await expect(criar({ premio_modo: 'sorteio' })).rejects.toThrow(/pelo menos um prêmio/);
    const id = await criar({ regra_tiro: 'um' });
    await chance(id, [CAIO]);
    await atirar(id, CAIO, (await segredo())[0].casas[0]);
    const f = (await ver(id)).feitas[0];
    expect(f).toMatchObject({ acertos: 1, premio: null });
    await expect(rpc(CAIO, 'fn_batalha_anotar_premio', { p_vez: f.id, p_premio: 'Carro' })).rejects.toThrow(/Sem acesso/);
    await rpc(LIDER, 'fn_batalha_anotar_premio', { p_vez: f.id, p_premio: 'Sair mais cedo' });
    expect((await ver(id)).feitas[0].premio).toBe('Sair mais cedo');
  });
});

describe('o comando', () => {
  it('só o líder do painel cria e mexe; de outro setor, não', async () => {
    const id = await criar();
    for (const quem of [CAIO, OUTRO_LIDER]) {
      await expect(rpc(quem, 'fn_batalha_embaralhar', { p_partida: id })).rejects.toThrow(/Sem acesso/);
      await expect(rpc(quem, 'fn_batalha_candidatos', { p_painel: PAINEL })).rejects.toThrow(/Sem acesso/);
      await expect(rpc(quem, 'fn_batalha_controle', { p_partida: id })).rejects.toThrow(/Sem acesso/);
    }
    expect(await ver(id, FORA)).toBeNull();
    const c = await rpc<{ setores: string[] }[]>(LIDER, 'fn_batalha_candidatos', { p_painel: PAINEL });
    expect(new Set(c.flatMap(x => x.setores)).size).toBe(11);
  });

  it('cada acontecimento tem hora, em ordem, e o aviso do tiro leva a hora e a casa, nunca o resultado', async () => {
    const id = await criar({ regra_tiro: 'um' });
    await chance(id, [CAIO, BIANCA]);
    await atirar(id, CAIO, 7);
    const e = await ver(id), f = e.feitas[0];
    const horas = [f.chamada!, e.tiros[0].em, f.em, e.vez!.em, e.agora].map(h => Date.parse(h));
    expect(horas.every(Number.isFinite)).toBe(true);
    expect(horas).toEqual([...horas].sort((a, b) => a - b));
    const { rows } = await db.query<{ payload: Record<string, unknown> }>(`select payload from realtime.enviados where payload->>'tipo' = 'tiro'`);
    expect(rows).toHaveLength(2);
    for (const { payload } of rows) {
      expect(payload).toEqual({ tipo: 'tiro', mar: 1, n: 1, casa: 7, em: payload.em, partida: id });
      expect(Date.parse(String(payload.em))).toBe(Date.parse(e.tiros[0].em));
    }
    for (const uid of [null, CAIO]) expect(Number.isFinite(Date.parse(await rpc<string>(uid, 'fn_batalha_hora')))).toBe(true);
  });

  it('só a cobrança joga: Comercial e RH não aparecem nem entram', async () => {
    const vendas = '00000000-0000-4000-8000-00000000c0e1', vendedor = '00000000-0000-4000-8000-00000000c0e2';
    await db.query(`insert into public.empresas values ($1, 'Comercial', 'comercial')`, [vendas]);
    await db.query(`insert into public.perfis (id, empresa_id, nome, perfil) values ($1, $2, 'Vendas', 'operador')`, [vendedor, vendas]);
    const c = await rpc<{ id: string }[]>(LIDER, 'fn_batalha_candidatos', { p_painel: PAINEL });
    expect(c.map(x => x.id)).not.toContain(vendedor);
    const id = await criar();
    await rpc(LIDER, 'fn_batalha_incluir', { p_partida: id, p_pessoas: [vendedor] });
    expect(await ver(id, vendedor)).toBeNull();
  });

  it('a fila obedece: subir, primeiro, adiar, remover', async () => {
    const id = await criar();
    await chance(id, [CAIO, BIANCA, SOFIA, LIDER]);
    const nomes = async () => { const e = await ver(id); return [e.vez!, ...e.fila].map(v => v.perfil_id); };
    const acao = async (quem: string, a: string) => {
      const e = await ver(id);
      await rpc(LIDER, 'fn_batalha_fila', { p_vez: [e.vez!, ...e.fila].find(v => v.perfil_id === quem)!.id, p_acao: a });
    };
    await acao(SOFIA, 'subir');
    expect(await nomes()).toEqual([CAIO, SOFIA, BIANCA, LIDER]);
    await acao(LIDER, 'primeiro');
    expect(await nomes()).toEqual([CAIO, LIDER, SOFIA, BIANCA]);
    await acao(CAIO, 'adiar');
    expect(await nomes()).toEqual([LIDER, SOFIA, BIANCA, CAIO]);
    await acao(SOFIA, 'remover');
    await acao(LIDER, 'encerrar');
    expect(await nomes()).toEqual([BIANCA, CAIO]);
  });

  it('recomenda quem bateu o valor, e desconta a chance já dada', async () => {
    const id = await criar({ valor_minimo: 500, valor_modo: 'acumulado' });
    const r = () => rpc<{ id: string; direito: number; dadas: number }[]>(LIDER, 'fn_batalha_recomendados', { p_partida: id });
    expect((await r()).map(x => [x.id, x.direito, x.dadas])).toEqual([[BIANCA, 2, 0], [CAIO, 1, 0], [SOFIA, 1, 0]]);
    await chance(id, [BIANCA, CAIO], true);
    expect((await r()).map(x => [x.id, x.direito, x.dadas])).toEqual([[BIANCA, 2, 1], [SOFIA, 1, 0]]);
  });

  it('por pagamento, soma não vale: cada pagamento tem que bater sozinho', async () => {
    const id = await criar({ valor_minimo: 500, valor_modo: 'pagamento' });
    const r = await rpc<{ id: string }[]>(LIDER, 'fn_batalha_recomendados', { p_partida: id });
    expect(r.map(x => x.id)).toEqual([BIANCA, SOFIA]);
  });

  it('fora da TV, a TV volta ao rodízio e a batalha segue', async () => {
    const id = await criar();
    expect(await rpc(null, 'fn_tv_batalha', { p_token: TOKEN_TV })).not.toBeNull();
    await rpc(LIDER, 'fn_batalha_ajustar', { p_partida: id, p_pausada: null, p_na_tv: false, p_som: null });
    expect(await rpc(null, 'fn_tv_batalha', { p_token: TOKEN_TV })).toBeNull();
    expect((await ver(id)).partida.estado).toBe('aberta');
  });
});

it('bandeirinha: até 3 por pessoa, clicar de novo tira, quem está fora não marca', async () => {
  const id = await criar();
  const marcar = (c: number, quem = CAIO) => rpc<{ ok: boolean }>(quem, 'fn_batalha_bandeira', { p_partida: id, p_casa: c });
  for (const c of [1, 2, 3]) expect((await marcar(c)).ok).toBe(true);
  expect((await marcar(4)).ok).toBe(false);
  expect((await marcar(2)).ok).toBe(true);
  expect((await marcar(4)).ok).toBe(true);
  expect((await marcar(4, BIANCA)).ok).toBe(true);
  expect((await marcar(5, FORA)).ok).toBe(false);
  expect((await ver(id)).bandeiras.map(b => [b.casa, b.pessoas.length])).toEqual([[1, 1], [3, 1], [4, 2]]);
});

describe('o barco do tesouro', () => {
  const tesouro = async () => (await db.query<{ casas: number[] }>('select casas from public.batalha_segredo where especial')).rows;

  it('um só, de um lugar; achou, ganha o prêmio maior e a vez acaba, mesmo atirando enquanto acerta', async () => {
    const id = await criar({ especial: true, premio_especial: 'Air fryer', premio_modo: 'sorteio', premios: [{ nivel: 1, nome: 'Bombom', quantidade: null }] });
    const t = await tesouro();
    expect(t.map(x => x.casas.length)).toEqual([1]);
    expect((await segredo()).filter(x => x.tipo === 'barco' && x.casas.length === 1)).toHaveLength(CONFIG.frota[0] + 1);
    let e = await ver(id);
    expect(e.partida).toMatchObject({ tesouro: true, premio_especial: 'Air fryer', frota: CONFIG.frota });
    await chance(id, [CAIO]);
    const r = await atirar(id, CAIO, t[0].casas[0]);
    expect(r).toMatchObject({ resultado: 'afundou', fim: true });
    e = await ver(id);
    expect(e.feitas[0]).toMatchObject({ especial: true, premio: 'Air fryer', nivel: null, acertos: 1 });
    expect(e.afundados).toEqual([{ n: 1, casas: t[0].casas, especial: true }]);
    // Já foi achado, mas este mar continua sabendo que teve um.
    expect(e.partida.tesouro).toBe(true);
  });

  it('achado, não volta sozinho no mar novo; volta se a liderança pedir', async () => {
    const id = await criar({ especial: true, premio_especial: 'Air fryer' });
    await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id });
    expect(await tesouro()).toHaveLength(1);
    await chance(id, [CAIO]);
    await atirar(id, CAIO, (await tesouro())[0].casas[0]);
    await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id });
    expect(await tesouro()).toHaveLength(0);
    await rpc(LIDER, 'fn_batalha_embaralhar', { p_partida: id, p_especial: true, p_premio_especial: 'Folga' });
    expect(await tesouro()).toHaveLength(1);
    expect((await ver(id)).partida.premio_especial).toBe('Folga');
  });

  it('o mar só fica limpo com o tesouro achado, e dá para jogar só com ele', async () => {
    const id = await criar({ frota: [1, 0, 0, 0], bombas: 0, especial: true });
    await chance(id, [CAIO, BIANCA]);
    const comum = (await db.query<{ casas: number[] }>('select casas from public.batalha_segredo where not especial')).rows[0].casas[0];
    await atirar(id, CAIO, comum);
    expect((await ver(id)).partida.mar_limpo).toBe(false);
    await atirar(id, CAIO, (await tesouro())[0].casas[0]);
    expect((await ver(id)).partida.mar_limpo).toBe(true);
    await rpc(LIDER, 'fn_batalha_encerrar', { p_partida: id });
    await expect(criar({ frota: [0, 0, 0, 0], bombas: 0, especial: true })).resolves.toBeTruthy();
  });

  it('nada conta onde ele está: mudar o lugar não muda a resposta', async () => {
    const id = await criar({ especial: true });
    const foto = async () => JSON.stringify([await ver(id), await rpc(LIDER, 'fn_batalha_controle', { p_partida: id }), await rpc(null, 'fn_tv_batalha', { p_token: TOKEN_TV })],
      (k, v) => (k === 'agora' ? undefined : v));
    const antes = await foto(), lugar = JSON.stringify(await segredo());
    await db.query('select public.fn_batalha_esconder($1)', [id]);
    expect(JSON.stringify(await segredo())).not.toBe(lugar);
    expect(await foto()).toBe(antes);
  });
});

describe('só na TV', () => {
  it('pelo gestão ninguém atira, mira nem marca; pela TV, sim', async () => {
    const id = await criar({ so_na_tv: true });
    await chance(id, [CAIO]);
    expect(await atirar(id, CAIO, 3)).toMatchObject({ ok: false, motivo: expect.stringContaining('na TV') });
    expect(await rpc(BIANCA, 'fn_batalha_bandeira', { p_partida: id, p_casa: 1 })).toMatchObject({ ok: false });
    await db.exec('truncate realtime.enviados');
    await rpc(CAIO, 'fn_batalha_mirar', { p_partida: id, p_casa: 5 });
    expect((await db.query('select 1 from realtime.enviados')).rows).toHaveLength(0);
    const e = await ver(id);
    expect(e.partida).toMatchObject({ so_na_tv: true, tv: 'TV da sala' });
    expect(await rpc(null, 'fn_tv_batalha_atirar', { p_token: TOKEN_TV, p_vez: e.vez!.id, p_casa: 3 })).toMatchObject({ ok: true });
  });

  it('a liderança libera no meio do jogo; fora da TV, a trava não vale', async () => {
    const id = await criar({ so_na_tv: true, regra_tiro: 'um' });
    await chance(id, [CAIO, CAIO]);
    const ajuste = (a: object) => rpc(LIDER, 'fn_batalha_ajustar', { p_partida: id, p_pausada: null, p_na_tv: null, p_som: null, ...a });
    await ajuste({ p_na_tv: false });
    expect(await atirar(id, CAIO, 3)).toMatchObject({ ok: true });
    await ajuste({ p_na_tv: true });
    expect(await atirar(id, CAIO, 4)).toMatchObject({ ok: false });
    await ajuste({ p_so_na_tv: false });
    expect(await atirar(id, CAIO, 4)).toMatchObject({ ok: true });
  });
});

it('a migration nova pode ser aplicada de novo, e as funções recriadas seguem fechadas para quem não entrou', async () => {
  const { readFileSync } = await import('node:fs');
  await db.exec(readFileSync(resolve(__dirname, '../../../../supabase/migrations', MIGRATIONS[1]), 'utf8'));
  for (const f of ['fn_batalha_embaralhar', 'fn_batalha_ajustar', 'fn_batalha_so_na_tv', 'fn_batalha_atirar']) {
    const { rows } = await db.query<{ n: number; anon: boolean }>(`select count(*)::int as n, bool_or(has_function_privilege('anon', oid, 'execute')) as anon from pg_proc where proname = $1`, [f]);
    expect(rows[0]).toEqual({ n: 1, anon: false });
  }
});
