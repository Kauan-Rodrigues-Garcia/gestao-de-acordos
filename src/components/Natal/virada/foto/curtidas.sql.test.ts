// @vitest-environment node
/**
 * curtidas.sql.test.ts — a migration 20261202170000 (curtidas no livro e o
 * número de cada foto) num Postgres de verdade (PGlite), sem o banco de
 * produção, aplicada por cima das do livro (20261201160000) e da foto por
 * dupla (20261202150000), como em produção.
 *
 *   • as fotos que já existiam ficam SEM número (não mudam de cara); as novas
 *     ganham 1, 2, 3…;
 *   • o número da foto só sai para quem é da dupla;
 *   • curtir é uma vez por pessoa; descurtir tira; só foto publicada;
 *   • o livro v2 traz o número e quem curtiu, na ordem;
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

const P = (n: number) => `00000000-0000-4000-8000-0000000005${String(n).padStart(2, '0')}`;
const ANA = P(1), BRUNO = P(2), CARLA = P(3), DIEGO = P(4), ELIS = P(5);
const V1 = 29_000_000;

let db: PGlite;

async function como<T>(quem: string, sql: string, args: unknown[] = []) {
  await db.query(`select set_config('teste.uid', $1, false)`, [quem]);
  return (await db.query<T>(sql, args)).rows;
}
const registrar = (quem: string, cabine: number, semente: number) =>
  como(quem, 'select * from public.fn_natal_roda_registrar_foto($1, $2, $3)', [V1, cabine, semente]);
const enviar = (quem: string, cabine: number, semente: number) =>
  como(quem, 'select * from public.fn_natal_livro_enviar($1, $2, $3, now())', [V1, cabine, semente]);
const numero = async (quem: string, cabine: number, semente: number) =>
  (await como<{ n: string | null }>(quem, 'select public.fn_natal_roda_numero_da_foto($1, $2, $3)::text as n', [V1, cabine, semente]))[0].n;
const curtir = (quem: string, cabine: number, semente: number, sim: boolean) =>
  como<{ curtidas: number; curti: boolean }>(quem, 'select * from public.fn_natal_livro_curtir($1, $2, $3, $4)', [V1, cabine, semente, sim]);
const lerV2 = (quem: string) =>
  como<{ semente: string; numero: string | null; curtidas: { id: string; nome: string; foto: string | null }[] }>(quem, 'select semente::text, numero::text, curtidas from public.fn_natal_livro_ler_v2()');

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
    insert into public.perfis values ('${ANA}', 'Ana', 'https://x/ana.png', null), ('${BRUNO}', 'Bruno', null, null), ('${CARLA}', 'Carla', null, null),
      ('${DIEGO}', 'Diego', null, null), ('${ELIS}', 'Elis', null, null);
    insert into public.natal_roda_cabines values
      (${V1}, 2, 0, '${ANA}', null), (${V1}, 2, 1, '${BRUNO}', null),
      (${V1}, 5, 0, '${CARLA}', null), (${V1}, 5, 1, '${DIEGO}', null);
  `);
  await db.exec(LIVRO);
  await db.exec(UMA);
  // Antes da migration nova: Ana + Bruno já têm a foto deles, publicada.
  await registrar(ANA, 2, 500);
  await enviar(ANA, 2, 500);
  await enviar(BRUNO, 2, 500);
  await db.exec(CURTIDAS);
});

afterAll(async () => { await db.close(); });

describe('o número de cada foto', () => {
  it('a foto que já existia fica sem número, e a primeira nova ganha o 1', async () => {
    expect(await numero(ANA, 2, 500)).toBeNull();
    await registrar(CARLA, 5, 700);
    expect(await numero(DIEGO, 5, 700)).toBe('1');
  });

  it('o número só sai para quem é da dupla', async () => {
    expect(await numero(CARLA, 5, 700)).toBe('1');
    expect(await numero(ELIS, 5, 700)).toBeNull();
    expect(await numero(ANA, 5, 700)).toBeNull();
  });
});

describe('as curtidas', () => {
  it('curtir é uma vez por pessoa, e descurtir tira', async () => {
    expect(await curtir(ELIS, 2, 500, true)).toEqual([{ curtidas: 1, curti: true }]);
    expect(await curtir(ELIS, 2, 500, true)).toEqual([{ curtidas: 1, curti: true }]);
    expect(await curtir(CARLA, 2, 500, true)).toEqual([{ curtidas: 2, curti: true }]);
    expect(await curtir(ELIS, 2, 500, false)).toEqual([{ curtidas: 1, curti: false }]);
  });

  it('a dupla também pode curtir a própria foto', async () => {
    expect(await curtir(ANA, 2, 500, true)).toEqual([{ curtidas: 2, curti: true }]);
  });

  it('foto que ainda não está publicada não recebe curtida', async () => {
    await enviar(CARLA, 5, 700); // só um lado mandou
    await expect(curtir(ELIS, 5, 700, true)).rejects.toThrow(/não está no livro/);
    await expect(curtir(ELIS, 9, 123, true)).rejects.toThrow(/não está no livro/);
  });

  it('o livro v2 traz o número e quem curtiu, na ordem em que curtiu', async () => {
    const linhas = await lerV2(ELIS);
    expect(linhas).toHaveLength(1); // a de Carla + Diego ainda não foi publicada: Elis não vê
    expect(linhas[0].numero).toBeNull();
    expect(linhas[0].curtidas.map(c => c.nome)).toEqual(['Carla', 'Ana']);
    expect(linhas[0].curtidas[1]).toEqual({ id: ANA, nome: 'Ana', foto: 'https://x/ana.png' });
    // Carla vê também a dela que falta o par, sem curtidas
    const daCarla = await lerV2(CARLA);
    expect(daCarla.map(l => [l.semente, l.numero, l.curtidas.length])).toEqual([['500', null, 2], ['700', '1', 0]]);
  });

  it('a migration pode ser aplicada de novo sem mexer em nada', async () => {
    await db.exec(CURTIDAS);
    expect(await numero(ANA, 2, 500)).toBeNull();
    expect(await numero(CARLA, 5, 700)).toBe('1');
    expect((await lerV2(ELIS))[0].curtidas).toHaveLength(2);
  });
});
