// @vitest-environment node
/**
 * livro.sql.test.ts — a migration 20261201160000 (o livro de recordações da
 * roda-gigante) num Postgres de verdade (PGlite), sem o banco de produção.
 *
 *   • a foto só fica publicada quando os DOIS da cabine mandam;
 *   • quem não estava na cabine (ou estava sozinho) não manda;
 *   • todo mundo lê as publicadas; a que só um mandou, só a dupla vê;
 *   • mandar duas vezes não muda a hora do primeiro envio;
 *   • quem é transferido depois continua com o setor com que girou.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const MIGRATION = readFileSync(resolve(__dirname, '../../../../../supabase/migrations/20261201160000_natal_livro_recordacoes.sql'), 'utf8');

const P = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const ANA = P(1), BRUNO = P(2), CARLA = P(3), DIEGO = P(4);
const CHAVE = 29_000_000;

let db: PGlite;

async function como<T>(quem: string | null, sql: string, args: unknown[] = []) {
  await db.query(`select set_config('teste.uid', $1, false)`, [quem ?? '']);
  return (await db.query<T>(sql, args)).rows;
}
const enviar = (quem: string, cabine: number, semente: number) =>
  como<{ enviou_eu: boolean; enviou_par: boolean }>(quem, 'select * from public.fn_natal_livro_enviar($1, $2, $3, now())', [CHAVE, cabine, semente]);
const ler = (quem: string) =>
  como<{ semente: string; publicada_em: string | null; enviou_eu: boolean; enviou_par: boolean; a_nome: string; b_nome: string }>(quem, 'select * from public.fn_natal_livro_ler()');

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
    insert into public.setores values ('00000000-0000-4000-8000-0000000000a1', 'Play 2');
    insert into public.perfis values
      ('${ANA}', 'Ana Paula', 'https://x/ana.png', '00000000-0000-4000-8000-0000000000a1'),
      ('${BRUNO}', 'Bruno Lima', null, '00000000-0000-4000-8000-0000000000a1'),
      ('${CARLA}', 'Carla Mendes', null, null),
      ('${DIEGO}', 'Diego Alves', null, null);
    -- cabine 2: Ana e Bruno; cabine 5: a Carla sozinha
    insert into public.natal_roda_cabines values (${CHAVE}, 2, 0, '${BRUNO}', '00000000-0000-4000-8000-0000000000a1'), (${CHAVE}, 2, 1, '${ANA}', '00000000-0000-4000-8000-0000000000a1'), (${CHAVE}, 5, 0, '${CARLA}', null);
  `);
  await db.exec(MIGRATION);
});

afterAll(async () => { await db.close(); });

describe('livro de recordações', () => {
  it('só um mandou: fica esperando o par, e só a dupla vê', async () => {
    expect(await enviar(ANA, 2, 111)).toEqual([{ enviou_eu: true, enviou_par: false }]);
    const daAna = await ler(ANA);
    expect(daAna).toHaveLength(1);
    expect(daAna[0]).toMatchObject({ publicada_em: null, enviou_eu: true, enviou_par: false });
    expect(await ler(BRUNO)).toHaveLength(1);
    expect(await ler(CARLA)).toHaveLength(0);
  });

  it('os dois mandaram: publica, e todo mundo vê', async () => {
    expect(await enviar(BRUNO, 2, 111)).toEqual([{ enviou_eu: true, enviou_par: true }]);
    const daCarla = await ler(CARLA);
    expect(daCarla).toHaveLength(1);
    expect(daCarla[0].publicada_em).not.toBeNull();
    expect(daCarla[0]).toMatchObject({ enviou_eu: false, enviou_par: false });
    // a dupla em ordem de id, com nome e setor
    expect([daCarla[0].a_nome, daCarla[0].b_nome].sort()).toEqual(['Ana Paula', 'Bruno Lima']);
  });

  it('mandar de novo não muda nada', async () => {
    const antes = (await db.query<{ enviou_a: string }>('select enviou_a::text from public.natal_livro_fotos')).rows[0].enviou_a;
    await enviar(ANA, 2, 111);
    await enviar(BRUNO, 2, 111);
    const depois = (await db.query<{ enviou_a: string; n: number }>('select enviou_a::text, count(*) over () as n from public.natal_livro_fotos')).rows[0];
    expect(depois.enviou_a).toBe(antes);
    expect(Number(depois.n)).toBe(1);
  });

  it('quem não estava na cabine não manda', async () => {
    await expect(enviar(DIEGO, 2, 222)).rejects.toThrow(/não estava nessa cabine/);
  });

  it('cabine sem par não manda', async () => {
    await expect(enviar(CARLA, 5, 333)).rejects.toThrow(/não tinha par/);
  });

  it('o estado de uma foto é só para a dupla', async () => {
    await enviar(ANA, 2, 444);
    const ana = await como<{ enviou_eu: boolean; enviou_par: boolean }>(ANA, 'select * from public.fn_natal_livro_estado($1, 2, 444)', [CHAVE]);
    expect(ana).toEqual([{ enviou_eu: true, enviou_par: false }]);
    const carla = await como(CARLA, 'select * from public.fn_natal_livro_estado($1, 2, 444)', [CHAVE]);
    expect(carla).toHaveLength(0);
  });

  it('transferido depois: o livro mostra o setor com que a dupla girou', async () => {
    await db.exec(`insert into public.setores values ('00000000-0000-4000-8000-0000000000a2', 'Play 5');
      update public.perfis set setor_id = '00000000-0000-4000-8000-0000000000a2' where id = '${ANA}';`);
    const linhas = await como<{ semente: string; a_setor: string; b_setor: string }>(CARLA, 'select * from public.fn_natal_livro_ler()');
    const foto = linhas.find(l => Number(l.semente) === 111)!;
    expect([foto.a_setor, foto.b_setor]).toEqual(['Play 2', 'Play 2']);
  });

  it('sem login não lê nada', async () => {
    expect(await como(null, 'select * from public.fn_natal_livro_ler()')).toHaveLength(0);
  });
});
