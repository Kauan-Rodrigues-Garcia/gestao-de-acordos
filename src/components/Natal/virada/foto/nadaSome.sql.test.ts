// @vitest-environment node
/**
 * nadaSome.sql.test.ts — a migration 20261202190000 (nenhuma foto da roda
 * some do livro) num Postgres de verdade (PGlite), sem o banco de produção,
 * por cima das do livro (20261201160000), da foto por dupla (20261202150000)
 * e das curtidas (20261202170000), como em produção.
 *
 *   • «Suas fotos» vem do banco: a foto registrada da dupla aparece para os
 *     dois, mesmo sem ninguém ter mandado (e sem estar no navegador);
 *   • ninguém de fora da dupla vê;
 *   • o livro, passando do teto, corta a mais antiga dos outros — nunca a
 *     nova nem a minha;
 *   • a migration pode ser aplicada de novo.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const M = (f: string) => readFileSync(resolve(__dirname, `../../../../../supabase/migrations/${f}`), 'utf8');
const LIVRO = M('20261201160000_natal_livro_recordacoes.sql');
const UMA = M('20261202150000_natal_roda_uma_foto_por_dupla.sql');
const CURTIDAS = M('20261202170000_natal_livro_curtidas_e_ordem.sql');
const NADA_SOME = M('20261202190000_natal_livro_nada_some.sql');

const P = (n: number) => `00000000-0000-4000-8000-0000000006${String(n).padStart(2, '0')}`;
const ANA = P(1), BRUNO = P(2), CARLA = P(3), DIEGO = P(4), ELIS = P(5);
const S1 = '00000000-0000-4000-8000-0000000000c1';
const V1 = 29_100_000;

let db: PGlite;

async function como<T>(quem: string, sql: string, args: unknown[] = []) {
  await db.query(`select set_config('teste.uid', $1, false)`, [quem]);
  return (await db.query<T>(sql, args)).rows;
}
const registrar = (quem: string, cabine: number, semente: number) =>
  como(quem, 'select * from public.fn_natal_roda_registrar_foto($1, $2, $3)', [V1, cabine, semente]);
const enviar = (quem: string, cabine: number, semente: number, quando = 'now()') =>
  como(quem, `select * from public.fn_natal_livro_enviar($1, $2, $3, ${quando})`, [V1, cabine, semente]);
interface Minha { semente: string; numero: string | null; a_id: string; b_id: string; a_setor: string | null; tirada_em: string }
const minhas = (quem: string) =>
  como<Minha>(quem, 'select semente::text, numero::text, a_id::text, b_id::text, a_setor, tirada_em::text from public.fn_natal_roda_minhas_fotos()');
const lerV2 = (quem: string) =>
  como<{ semente: string; publicada_em: string | null }>(quem, 'select semente::text, publicada_em::text from public.fn_natal_livro_ler_v2()');

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('teste.uid', true), '')::uuid
    $$;
    create table public.setores (id uuid primary key, nome text);
    create table public.perfis (id uuid primary key, nome text, foto_url text, setor_id uuid);
    create table public.natal_roda_cabines (chave bigint, cabine smallint, ordem smallint, perfil_id uuid, setor_id uuid, primary key (chave, cabine, ordem));
    insert into public.setores values ('${S1}', 'Play 2');
    insert into public.perfis values ('${ANA}', 'Ana', 'a.png', null), ('${BRUNO}', 'Bruno', null, null), ('${CARLA}', 'Carla', null, null),
      ('${DIEGO}', 'Diego', null, null), ('${ELIS}', 'Elis', null, null);
    insert into public.natal_roda_cabines values
      (${V1}, 2, 0, '${ANA}', '${S1}'), (${V1}, 2, 1, '${BRUNO}', '${S1}'),
      (${V1}, 5, 0, '${CARLA}', null), (${V1}, 5, 1, '${DIEGO}', null);
  `);
  await db.exec(LIVRO);
  await db.exec(UMA);
  await db.exec(CURTIDAS);
  await db.exec(NADA_SOME);
});

afterAll(async () => { await db.close(); });

describe('Suas fotos vêm do banco', () => {
  it('a foto registrada aparece para os dois da dupla, sem ninguém ter mandado', async () => {
    await registrar(ANA, 2, 900);
    const daAna = await minhas(ANA);
    expect(daAna).toHaveLength(1);
    expect(daAna[0].semente).toBe('900');
    expect(daAna[0].numero).toBe('1');
    expect(daAna[0].a_setor).toBe('Play 2');
    expect([daAna[0].a_id, daAna[0].b_id]).toEqual([ANA, BRUNO]);
    expect((await minhas(BRUNO)).map(m => m.semente)).toEqual(['900']);
  });

  it('quem não é da dupla não vê', async () => {
    expect(await minhas(ELIS)).toEqual([]);
    expect(await minhas(CARLA)).toEqual([]);
  });

  it('depois de mandada, a hora é a do livro (a que o livro desenha)', async () => {
    await registrar(CARLA, 5, 700);
    await enviar(CARLA, 5, 700, `'2026-11-20 18:00:00+00'::timestamptz`);
    const daDiego = await minhas(DIEGO);
    expect(daDiego.map(m => m.semente)).toEqual(['700']);
    const [{ igual }] = await como<{ igual: boolean }>(DIEGO,
      `select bool_and(tirada_em = timestamptz '2026-11-20 18:00:00+00') as igual from public.fn_natal_roda_minhas_fotos()`);
    expect(igual).toBe(true);
  });
});

describe('o livro não corta as fotos novas', () => {
  it('passando do teto, sai a mais antiga dos outros; a nova e a minha ficam', async () => {
    // 5050 duplas de mentira já publicadas (101 pessoas), todas antigas
    await db.exec(`
      insert into public.perfis (id, nome)
      select ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid, 'P' || g from generate_series(1, 101) g;
      insert into public.natal_livro_fotos (chave, cabine, semente, perfil_a, perfil_b, enviou_a, enviou_b, tirada_em)
      select 1, 0, i * 1000 + j,
             ('00000000-0000-4000-9000-' || lpad(i::text, 12, '0'))::uuid,
             ('00000000-0000-4000-9000-' || lpad(j::text, 12, '0'))::uuid,
             timestamptz '2026-11-01 10:00+00' + (i * 1000 + j) * interval '1 second',
             timestamptz '2026-11-01 10:00+00' + (i * 1000 + j) * interval '1 second',
             timestamptz '2026-11-01 10:00+00'
        from generate_series(1, 101) i, generate_series(1, 101) j
       where i < j;
    `);
    // Ana e Bruno publicam agora; Carla só mandou o lado dela (a de 700)
    await enviar(ANA, 2, 900);
    await enviar(BRUNO, 2, 900);
    const daElis = await lerV2(ELIS);
    expect(daElis).toHaveLength(5000);
    expect(daElis.some(l => l.semente === '900')).toBe(true);           // a nova está
    expect(daElis.some(l => l.semente === '1002')).toBe(false);         // a mais antiga saiu
    // a ordem que sai continua a do livro (da mais antiga para a mais nova)
    expect(daElis[daElis.length - 1].semente).toBe('900');
    const daCarla = await lerV2(CARLA);
    expect(daCarla.some(l => l.semente === '700')).toBe(true);          // a minha que falta o par fica
    expect(daCarla[daCarla.length - 1].publicada_em).toBeNull();
  });

  it('a migration pode ser aplicada de novo', async () => {
    await db.exec(NADA_SOME);
    expect((await minhas(ANA)).map(m => m.semente)).toEqual(['900']);
  });
});
