// @vitest-environment node
/**
 * avisosEmail.sql.test.ts — as migrations dos avisos por e-mail
 * (20261215150000 + 20261216180000) num Postgres de verdade (PGlite).
 *
 * Monta só o que os gatilhos e o lote leem, aplica as duas migrations em
 * ordem e confere:
 *   • pedido de transferência novo entra na fila (um por pedido);
 *   • o lote traz quem pediu, origem, destino, quantas pessoas, até 5 nomes e a
 *     marca pela cidade do setor de quem pediu;
 *   • reset de senha e ticket continuam saindo como antes;
 *   • pedido apagado volta como «sumiu»; tipo fora da lista é recusado;
 *   • anon e authenticated não pegam lote.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const pasta = resolve(__dirname, '../supabase/migrations');
const BASE = readFileSync(resolve(pasta, '20261215150000_avisos_por_email.sql'), 'utf8');
const NOVA = readFileSync(resolve(pasta, '20261216180000_avisos_email_transferencia.sql'), 'utf8');

const EMP = '00000000-0000-4000-8000-000000000001';
const CID_BIRIGUI = '00000000-0000-4000-8000-0000000000c1';
const PLAY1 = '00000000-0000-4000-8000-0000000000a1';
const PLAY2 = '00000000-0000-4000-8000-0000000000a2';
const PED = '00000000-0000-4000-8000-000000000301';
const PED2 = '00000000-0000-4000-8000-000000000302';
const SENHA = '00000000-0000-4000-8000-000000000401';
const TICKET = '00000000-0000-4000-8000-000000000501';

let db: PGlite;

type Item = Record<string, unknown>;

async function lote(): Promise<Item[]> {
  const r = await db.query<{ l: Item[] }>('select public.fn_aviso_email_pegar_lote(20) as l');
  return r.rows[0].l;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table public.empresas (id uuid primary key, nome text);
    create table public.rh_celulas (id uuid primary key, nome text);
    create table public.setores (id uuid primary key, nome text, cidade_id uuid);
    create table public.senha_pedidos (
      id uuid primary key, empresa_id uuid, criado_em timestamptz default now(), status text default 'pendente',
      solicitante_nome text, solicitante_setor_id uuid, alvo_nome text, alvo_cargo text, alvo_setor_id uuid
    );
    create table public.tickets (
      id uuid primary key, empresa_id uuid, setor_id uuid, numero bigint, assunto text, categoria text,
      prioridade text default 'normal', status text default 'aberto', aberto_por_nome text,
      criado_em timestamptz default now()
    );
    create table public.transferencia_pedidos (
      id uuid primary key, empresa_id uuid not null, solicitante_id uuid, solicitante_nome text not null,
      solicitante_cargo text, solicitante_setor_id uuid,
      direcao text not null check (direcao in ('tirar', 'trazer')),
      origem_setor_id uuid, destino_setor_id uuid, levar_acordos boolean not null default false,
      motivo text, status text not null default 'pendente', criado_em timestamptz not null default now(),
      concluido_em timestamptz
    );
    create table public.transferencia_pedido_itens (
      id uuid primary key default gen_random_uuid(),
      pedido_id uuid not null references public.transferencia_pedidos(id) on delete cascade,
      perfil_id uuid, perfil_nome text not null, perfil_cargo text, status text not null default 'pendente'
    );

    insert into public.empresas values ('${EMP}', 'BOOKPLAY');
    insert into public.rh_celulas values ('${CID_BIRIGUI}', 'Birigui');
    insert into public.setores values ('${PLAY1}', 'Play 1', '${CID_BIRIGUI}'), ('${PLAY2}', 'Play 2', null);
  `);
  await db.exec(BASE);
  await db.exec(NOVA);
  // Reexecutável.
  await db.exec(NOVA);
});

afterAll(async () => { await db?.close(); });

describe('transferência na fila de avisos', () => {
  it('pedido novo (com as pessoas na mesma transação) vira aviso com tudo o que o e-mail precisa', async () => {
    await db.exec(`
      begin;
      insert into public.transferencia_pedidos (id, empresa_id, solicitante_nome, solicitante_cargo,
        solicitante_setor_id, direcao, origem_setor_id, destino_setor_id, motivo)
      values ('${PED}', '${EMP}', 'Carla', 'gerencia', '${PLAY1}', 'tirar', '${PLAY1}', '${PLAY2}', 'segredo do motivo');
      insert into public.transferencia_pedido_itens (pedido_id, perfil_nome)
      select '${PED}', n from unnest(array['Gil','Ana','Fabi','Edu','Caio','Bia','Duda']) n;
      commit;
    `);
    const l = await lote();
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({
      tipo: 'transferencia', status: 'pendente', direcao: 'tirar',
      solicitante: 'Carla', solicitante_cargo: 'gerencia', solicitante_setor: 'Play 1',
      origem: 'Play 1', destino: 'Play 2', pessoas: 7,
      nomes: ['Ana', 'Bia', 'Caio', 'Duda', 'Edu'], marca: 'BookPlay',
    });
    expect(JSON.stringify(l)).not.toContain('segredo do motivo');
  });

  it('o mesmo pedido não entra duas vezes', async () => {
    const r = await db.query<{ n: number }>(
      `select count(*)::int as n from public.avisos_email where tipo = 'transferencia' and ref_id = '${PED}'`);
    expect(r.rows[0].n).toBe(1);
  });

  it('senha e ticket continuam saindo, e pedido apagado volta como «sumiu»', async () => {
    await db.exec(`
      insert into public.senha_pedidos (id, empresa_id, solicitante_nome, solicitante_setor_id, alvo_nome, alvo_setor_id)
      values ('${SENHA}', '${EMP}', 'Lia', '${PLAY1}', 'Rui', '${PLAY1}');
      insert into public.tickets (id, empresa_id, setor_id, numero, assunto, aberto_por_nome)
      values ('${TICKET}', '${EMP}', '${PLAY2}', 99, 'Teste', 'Zé');
      insert into public.transferencia_pedidos (id, empresa_id, solicitante_nome, direcao)
      values ('${PED2}', '${EMP}', 'Leo', 'trazer');
      delete from public.transferencia_pedidos where id = '${PED2}';
    `);
    const l = await lote();
    const porTipo = Object.fromEntries(l.map(i => [i.sumiu ? 'sumiu' : i.tipo, i]));
    expect(porTipo.senha).toMatchObject({ alvo: 'Rui', marca: 'BookPlay' });
    expect(porTipo.ticket).toMatchObject({ numero: 99, marca: 'BOOKPLAY' });
    expect(porTipo.sumiu).toMatchObject({ tipo: 'transferencia', sumiu: true });
    expect(l).toHaveLength(3);
  });

  it('tipo fora da lista é recusado', async () => {
    await expect(db.exec(
      `insert into public.avisos_email (tipo, ref_id) values ('outro', gen_random_uuid())`,
    )).rejects.toThrow(/avisos_email_tipo_check/);
  });

  it('anon e authenticated não pegam lote', async () => {
    const r = await db.query<{ anon: boolean; auth: boolean; srv: boolean }>(`
      select has_function_privilege('anon', 'public.fn_aviso_email_pegar_lote(integer)', 'execute') as anon,
             has_function_privilege('authenticated', 'public.fn_aviso_email_pegar_lote(integer)', 'execute') as auth,
             has_function_privilege('service_role', 'public.fn_aviso_email_pegar_lote(integer)', 'execute') as srv`);
    expect(r.rows[0]).toEqual({ anon: false, auth: false, srv: true });
  });
});
