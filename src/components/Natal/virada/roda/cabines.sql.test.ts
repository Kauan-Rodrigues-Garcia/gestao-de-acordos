// @vitest-environment node
/**
 * cabines.sql.test.ts — a migration 20261130180000 (o sorteio das cabines da
 * roda-gigante) num Postgres de verdade (PGlite), sem o banco de produção.
 *
 *   • sem par na fila (menos de duas pessoas), a volta vem vazia e NÃO é
 *     gravada: a roda espera, e a próxima pergunta tenta de novo;
 *   • entrou o par, sorteia: só par completo, de QUALQUER setor
 *     (11/12/2026, migration 20261211120000: Play 1 gira com Play 2);
 *   • quem sobra sozinho espera (não embarca sozinho);
 *   • cada pessoa fica gravada com o próprio setor;
 *   • a volta gravada é a mesma para todo mundo;
 *   • transferido depois do sorteio continua com o setor com que girou, e o
 *     próximo sorteio já usa o setor novo;
 *   • sem foto, desligado ou arquivado não gira.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const MIGRATION = readFileSync(resolve(__dirname, '../../../../../supabase/migrations/20261130180000_natal_roda_cabines.sql'), 'utf8');
// A fila própria da roda (02/12/2026): o sorteio lê `natal_roda_inscricoes`, não a fila do trem.
const FILA_PROPRIA = readFileSync(resolve(__dirname, '../../../../../supabase/migrations/20261202110000_natal_roda_fila_propria.sql'), 'utf8');
// Quem está numa volta vizinha não entra nesta (02/12/2026: a mesma dupla aparecia em duas cabines).
const SEM_REPETIR = readFileSync(resolve(__dirname, '../../../../../supabase/migrations/20261202130000_natal_roda_sem_repetir_vizinha.sql'), 'utf8');
// Setores misturados (11/12/2026): a fila é uma só, qualquer setor faz par com qualquer setor.
const MISTURADOS = readFileSync(resolve(__dirname, '../../../../../supabase/migrations/20261211120000_natal_roda_setores_misturados.sql'), 'utf8');

const P = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
const S1 = '00000000-0000-4000-8000-0000000000b1', S2 = '00000000-0000-4000-8000-0000000000b2';
const ANA = P(1), BRUNO = P(2), CARLA = P(3), DIEGO = P(4), EVA = P(5), FABIO = P(6), GIL = P(7);

let db: PGlite;
let minuto = 0;

interface Linha { cabine: number; ordem: number; perfil_id: string; nome: string; setor_nome: string | null }

async function cabines(chave: number, quem = ANA) {
  await db.query(`select set_config('teste.uid', $1, false)`, [quem]);
  return (await db.query<Linha>('select * from public.fn_natal_roda_cabines($1)', [chave])).rows;
}
const voltasGravadas = async () => Number((await db.query<{ n: number }>('select count(*)::int as n from public.natal_roda_voltas')).rows[0].n);
const entrar = (...ids: string[]) => db.exec(`insert into public.natal_roda_inscricoes (perfil_id) values ${ids.map(i => `('${i}')`).join(', ')};`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('teste.uid', true), '')::uuid
    $$;
    create table public.setores (id uuid primary key, nome text);
    create table public.perfis (id uuid primary key, nome text, foto_url text, setor_id uuid,
      ativo boolean default true, arquivado boolean default false, situacao text default 'ativo');
    create table public.natal_trem_inscricoes (perfil_id uuid primary key);
    insert into public.setores values ('${S1}', 'Play 2'), ('${S2}', 'Play 5');
    insert into public.perfis (id, nome, foto_url, setor_id) values
      ('${ANA}', 'Ana', 'f', '${S1}'),
      ('${BRUNO}', 'Bruno', 'f', '${S1}'),
      ('${CARLA}', 'Carla', 'f', '${S2}'),
      ('${DIEGO}', 'Diego', 'f', '${S2}'),
      ('${EVA}', 'Eva', 'f', '${S1}'),
      ('${FABIO}', 'Fabio', null, '${S2}'),
      ('${GIL}', 'Gil', 'f', '${S2}');
  `);
  await db.exec(MIGRATION);
  await db.exec(FILA_PROPRIA);
  await db.exec(SEM_REPETIR);
  await db.exec(MISTURADOS);
  minuto = Number((await db.query<{ m: number }>('select floor(extract(epoch from now()) / 60)::bigint as m')).rows[0].m);
});

afterAll(async () => { await db.close(); });

describe('sorteio das cabines da roda-gigante', () => {
  it('quem está na fila do TREM não gira na roda', async () => {
    await db.exec(`insert into public.natal_trem_inscricoes values ('${ANA}'), ('${BRUNO}');`);
    expect(await cabines(minuto)).toEqual([]);
    expect(await voltasGravadas()).toBe(0);
    await db.exec('delete from public.natal_trem_inscricoes;');
  });

  it('fila vazia: volta vazia e nada gravado', async () => {
    expect(await cabines(minuto)).toEqual([]);
    expect(await voltasGravadas()).toBe(0);
  });

  it('uma pessoa sozinha na fila: a roda continua esperando', async () => {
    await entrar(ANA);
    expect(await cabines(minuto)).toEqual([]);
    expect(await voltasGravadas()).toBe(0);
  });

  it('sem foto, desligado ou arquivado não conta para o par', async () => {
    await entrar(FABIO);                                   // sem foto
    await db.exec(`update public.perfis set situacao = 'desligado' where id = '${GIL}';`);
    await entrar(GIL);
    expect(await cabines(minuto)).toEqual([]);
    expect(await voltasGravadas()).toBe(0);
  });

  it('entrou alguém de OUTRO setor: forma par, cada um com o próprio setor', async () => {
    await entrar(CARLA);                                   // Ana (Play 2) + Carla (Play 5)
    const linhas = await cabines(minuto);
    expect(linhas).toHaveLength(2);
    expect(new Set(linhas.map(l => l.cabine)).size).toBe(1);
    expect(linhas.map(l => l.perfil_id).sort()).toEqual([ANA, CARLA].sort());
    expect(linhas.find(l => l.perfil_id === ANA)?.setor_nome).toBe('Play 2');
    expect(linhas.find(l => l.perfil_id === CARLA)?.setor_nome).toBe('Play 5');
    expect(await voltasGravadas()).toBe(1);
  });

  it('a mesma volta é a mesma para todo mundo', async () => {
    const daAna = await cabines(minuto, ANA);
    const daCarla = await cabines(minuto, CARLA);
    expect(daCarla).toEqual(daAna);
  });

  it('volta fora da janela de 30 minutos não sorteia', async () => {
    expect(await cabines(minuto + 31)).toEqual([]);
    expect(await cabines(minuto - 31)).toEqual([]);
  });

  it('transferido depois do sorteio: a volta gravada guarda o setor com que girou', async () => {
    await db.exec(`update public.perfis set setor_id = '${S1}' where id = '${CARLA}';`);
    const linhas = await cabines(minuto);
    expect(linhas.find(l => l.perfil_id === CARLA)?.setor_nome).toBe('Play 5');
  });

  it('o próximo sorteio já usa o setor novo; com 5 na fila, 2 pares e 1 esperando', async () => {
    await entrar(BRUNO, DIEGO, EVA);                       // Ana, Bruno, Carla, Diego, Eva
    const linhas = await cabines(minuto + 1);
    const porCabine = new Map<number, Linha[]>();
    for (const l of linhas) porCabine.set(l.cabine, [...(porCabine.get(l.cabine) ?? []), l]);
    // todas as cabines com par completo; ninguém embarca sozinho
    for (const par of porCabine.values()) expect(par).toHaveLength(2);
    expect(porCabine.size).toBe(2);
    expect(linhas).toHaveLength(4);
    const carla = linhas.find(l => l.perfil_id === CARLA);
    if (carla) expect(carla.setor_nome).toBe('Play 2');
  });

  it('a mesma pessoa nunca fica em duas voltas vizinhas (não aparece em duas cabines ao mesmo tempo)', async () => {
    const ids = async (chave: number) => new Set((await cabines(chave)).map(l => l.perfil_id));
    const a = await ids(minuto + 12);
    expect(a.size).toBeGreaterThan(0);
    // a volta seguinte não repete ninguém da anterior (e, sem par livre, nem é gravada)
    const b = await ids(minuto + 16);
    for (const id of b) expect(a.has(id)).toBe(false);
    // duas voltas depois a roda já não cruza: pode girar de novo
    const c = await ids(minuto + 20);
    expect(c.size).toBeGreaterThan(0);
    for (const id of c) expect(b.has(id)).toBe(false);
    // e, sorteando fora de ordem, a de trás também respeita a da frente
    const d = await ids(minuto + 8);
    for (const id of d) expect(a.has(id)).toBe(false);
  });

  it('aplicar a fila própria de novo NÃO apaga as voltas nem as cabines (o livro depende delas)', async () => {
    const antes = await voltasGravadas();
    const cabinesAntes = Number((await db.query<{ n: number }>('select count(*)::int as n from public.natal_roda_cabines')).rows[0].n);
    expect(antes).toBeGreaterThan(0);
    await db.exec(FILA_PROPRIA);
    await db.exec(SEM_REPETIR); // a 110000 reescreve o sorteio...
    await db.exec(MISTURADOS);  // ...e a de agora é a de setores misturados
    expect(await voltasGravadas()).toBe(antes);
    expect(Number((await db.query<{ n: number }>('select count(*)::int as n from public.natal_roda_cabines')).rows[0].n)).toBe(cabinesAntes);
  });
});
