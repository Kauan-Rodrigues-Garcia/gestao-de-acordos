// @vitest-environment node
/**
 * umaPorDupla.sql.test.ts — a migration 20261202150000 (uma foto por dupla,
 * para sempre) num Postgres de verdade (PGlite), sem o banco de produção.
 *
 *   • a limpeza deixa UMA foto por dupla no livro (a primeira publicada);
 *   • a primeira foto registrada fica sendo a da dupla; outra semente da mesma
 *     dupla (em qualquer volta, qualquer dia) não registra;
 *   • o livro só aceita a foto da dupla, e mandar a mesma de novo não duplica.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const M = (f: string) => readFileSync(resolve(__dirname, `../../../../../supabase/migrations/${f}`), 'utf8');
const LIVRO = M('20261201160000_natal_livro_recordacoes.sql');
const UMA = M('20261202150000_natal_roda_uma_foto_por_dupla.sql');

const P = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;
const ANA = P(1), BRUNO = P(2), CARLA = P(3), DIEGO = P(4);
const V1 = 29_000_000, V2 = 29_000_400;

let db: PGlite;

async function como<T>(quem: string, sql: string, args: unknown[] = []) {
  await db.query(`select set_config('teste.uid', $1, false)`, [quem]);
  return (await db.query<T>(sql, args)).rows;
}
const registrar = (quem: string, chave: number, cabine: number, semente: number) =>
  como<{ semente: string; nova: boolean }>(quem, 'select * from public.fn_natal_roda_registrar_foto($1, $2, $3)', [chave, cabine, semente]);
const enviar = (quem: string, chave: number, cabine: number, semente: number) =>
  como<{ enviou_eu: boolean; enviou_par: boolean }>(quem, 'select * from public.fn_natal_livro_enviar($1, $2, $3, now())', [chave, cabine, semente]);
const fotosNoLivro = async () => Number((await db.query<{ n: number }>('select count(*)::int as n from public.natal_livro_fotos')).rows[0].n);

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
    insert into public.perfis values ('${ANA}', 'Ana', null, null), ('${BRUNO}', 'Bruno', null, null), ('${CARLA}', 'Carla', null, null), ('${DIEGO}', 'Diego', null, null);
    -- volta 1: Ana + Bruno na cabine 2, Carla + Diego na 5; volta 2: Ana + Bruno de novo (cabine 6)
    insert into public.natal_roda_cabines values
      (${V1}, 2, 0, '${ANA}', null), (${V1}, 2, 1, '${BRUNO}', null),
      (${V1}, 5, 0, '${CARLA}', null), (${V1}, 5, 1, '${DIEGO}', null),
      (${V2}, 6, 0, '${BRUNO}', null), (${V2}, 6, 1, '${ANA}', null);
  `);
  await db.exec(LIVRO);
  // Como estava em produção: Carla + Diego com DUAS fotos (uma publicada, outra só de um lado).
  await como(CARLA, 'select * from public.fn_natal_livro_enviar($1, 5, 111, now())', [V1]);
  await como(DIEGO, 'select * from public.fn_natal_livro_enviar($1, 5, 111, now())', [V1]);
  await como(CARLA, 'select * from public.fn_natal_livro_enviar($1, 5, 222, now())', [V1]);
  expect(await fotosNoLivro()).toBe(2);
  await db.exec(UMA);
});

afterAll(async () => { await db.close(); });

describe('uma foto por dupla', () => {
  it('a limpeza deixa só a primeira publicada da dupla', async () => {
    const r = await db.query<{ semente: string }>('select semente::text from public.natal_livro_fotos');
    expect(r.rows.map(x => x.semente)).toEqual(['111']);
  });

  it('a dupla que já tinha foto no livro não registra outra', async () => {
    const r = await registrar(CARLA, V1, 5, 333);
    expect(r[0].nova).toBe(false);
    expect(Number(r[0].semente)).toBe(111);
  });

  it('a primeira foto da dupla registra, e os dois lados registrando a mesma dá certo', async () => {
    expect((await registrar(ANA, V1, 2, 500))[0].nova).toBe(true);
    expect((await registrar(BRUNO, V1, 2, 500))[0].nova).toBe(true);
  });

  it('a mesma dupla em outra volta (outro dia) não tira outra foto', async () => {
    const r = await registrar(ANA, V2, 6, 900);
    expect(r[0].nova).toBe(false);
    expect(Number(r[0].semente)).toBe(500);
  });

  it('o livro só aceita a foto da dupla, e salvar de novo não duplica', async () => {
    await expect(enviar(ANA, V2, 6, 900)).rejects.toThrow(/JA_TEM_FOTO/);
    expect(await enviar(ANA, V1, 2, 500)).toEqual([{ enviou_eu: true, enviou_par: false }]);
    expect(await enviar(ANA, V1, 2, 500)).toEqual([{ enviou_eu: true, enviou_par: false }]);
    expect(await enviar(BRUNO, V1, 2, 500)).toEqual([{ enviou_eu: true, enviou_par: true }]);
    expect(await fotosNoLivro()).toBe(2);
  });

  it('a dupla consulta se já tem foto', async () => {
    const r = await como<{ semente: string }>(BRUNO, 'select * from public.fn_natal_roda_foto_da_dupla($1)', [ANA]);
    expect(r.map(x => Number(x.semente))).toEqual([500]);
    expect(await como(ANA, 'select * from public.fn_natal_roda_foto_da_dupla($1)', [CARLA])).toEqual([]);
  });
});
