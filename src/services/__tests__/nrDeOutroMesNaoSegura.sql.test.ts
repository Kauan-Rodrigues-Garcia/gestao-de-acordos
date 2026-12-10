// @vitest-environment node
/**
 * nrDeOutroMesNaoSegura.sql.test.ts — a migration 20261210120000 num Postgres
 * de verdade (PGlite).
 *
 * O caso que a motivou (10/12/2026): o Receptivo A Vencer liga para cliente
 * que já fez acordo com a Play 1 em outubro. Em dezembro a linha do Analítico
 * aparecia Divergente por um acordo «não pago» de outubro, e o plano antigo
 * segurava o NR. A operadora de outubro não tem mais vínculo: só segura o NR
 * quem tem parcela no mês atual ou à frente (ou pagou dentro do mês).
 *
 * As datas são relativas ao mês corrente em São Paulo — o teste não envelhece.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const EMPRESA = '00000000-0000-4000-8000-000000000001';

const P = {
  dona:   '00000000-0000-4000-8000-0000000000a1', // Play 1, fez o acordo em meses anteriores
  avencer: '00000000-0000-4000-8000-0000000000a2', // Receptivo A Vencer, atende agora
};

const MIGRATION = readFileSync(
  resolve(__dirname, '../../../supabase/migrations/20261210120000_nr_de_outro_mes_nao_segura.sql'),
  'utf8',
);

/** Início do mês corrente em São Paulo, como expressão SQL. */
const INICIO = `(date_trunc('month', (now() AT TIME ZONE 'America/Sao_Paulo'))::date)`;

let db: PGlite;

async function como(usuarioId: string) {
  await db.query(`select set_config('request.jwt.claims', $1, false)`,
    [JSON.stringify({ sub: usuarioId, role: 'authenticated' })]);
}

/**
 * Acordo da dona. `venc` e `pago_em` são SQL relativos ao início do mês.
 * `registra` põe o acordo como titular em nr_registros (o que o gatilho faria).
 */
async function acordoDaDona(nr: string, o: {
  status: string; venc: string; pagoEm?: string; grupo?: string; registra?: boolean;
}) {
  const r = await db.query<{ id: string }>(
    `insert into public.acordos (empresa_id, operador_id, nr_cliente, status, vencimento, data_pagamento, acordo_grupo_id)
     values ($1, $2, $3, $4, ${INICIO} + (${o.venc}), ${o.pagoEm ? `${INICIO} + (${o.pagoEm})` : 'null'}, $5)
     returning id`,
    [EMPRESA, P.dona, nr, o.status, o.grupo ?? null]);
  const id = r.rows[0].id;
  if (o.registra !== false) {
    await db.query(
      `insert into public.nr_registros (empresa_id, nr_value, campo, operador_id, operador_nome, acordo_id)
       values ($1, $2, 'nr_cliente', $3, 'Dona da Play 1', $4)
       on conflict (empresa_id, nr_value, campo) do update set acordo_id = excluded.acordo_id`,
      [EMPRESA, nr, P.dona, id]);
  }
  return id;
}

const conflitante = async (nr: string, quem = P.avencer, grupo: string | null = null) =>
  (await db.query<{ dono: string | null }>(
    `select public.fn_nr_dono_conflitante($1, $2, 'nr_cliente', $3, $4) as dono`,
    [EMPRESA, nr, quem, grupo])).rows[0].dono;

const vigente = async (nr: string, quem = P.avencer) => {
  await como(quem);
  return (await db.query<{ operador_id: string }>(
    `select operador_id from public.fn_nr_registro_vigente($1, $2, 'nr_cliente')`, [EMPRESA, nr])).rows;
};

const alvoNoAnalitico = async (nr: string, quem = P.avencer) =>
  (await db.query<{ alvo_id: string | null; meu_id: string | null }>(
    `select alvo_id, meu_id from public.fn_analitico_acordos_do_codigo($1, $2, $3)`,
    [EMPRESA, nr, quem])).rows[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
    $$;

    create table public.perfis (id uuid primary key, nome text);
    insert into public.perfis values
      ('${P.dona}', 'Dona da Play 1'), ('${P.avencer}', 'Pessoa do A Vencer');

    create function public.fn_can_access_empresa(p uuid) returns boolean language sql stable as $$ select true $$;
    create function public.fn_analitico_campo_tabulacao(p uuid) returns text language sql stable as $$ select 'nr_cliente' $$;

    create table public.acordos (
      id uuid primary key default gen_random_uuid(),
      empresa_id uuid not null, operador_id uuid,
      nr_cliente text, instituicao text,
      status text not null, tipo_vinculo text,
      vencimento date, data_pagamento date,
      acordo_grupo_id uuid,
      criado_em timestamptz not null default now()
    );
    create table public.nr_registros (
      id uuid primary key default gen_random_uuid(),
      empresa_id uuid not null, nr_value text not null, campo text not null,
      operador_id uuid, operador_nome text, acordo_id uuid,
      unique (empresa_id, nr_value, campo)
    );
  `);
  await db.exec(MIGRATION);
});

afterAll(async () => { await db?.close(); });

describe('acordo de outro mês não segura o NR', () => {
  it('plano pago em outubro, sem parcela neste mês: livre para quem atende agora', async () => {
    await acordoDaDona('1001', { status: 'pago', venc: "-50", pagoEm: "-50" });
    expect(await conflitante('1001')).toBeNull();
    expect(await vigente('1001')).toEqual([]);
    expect((await alvoNoAnalitico('1001')).alvo_id).toBeNull();
  });

  it('«não pago» de outubro: o Analítico não marca Divergente', async () => {
    await acordoDaDona('1002', { status: 'nao_pago', venc: "-50", registra: false });
    expect((await alvoNoAnalitico('1002')).alvo_id).toBeNull();
  });

  it('pendente vencido no mês passado: não segura', async () => {
    await acordoDaDona('1005', { status: 'verificar_pendente', venc: "-5" });
    expect(await conflitante('1005')).toBeNull();
    expect(await vigente('1005')).toEqual([]);
    expect((await alvoNoAnalitico('1005')).alvo_id).toBeNull();
  });
});

describe('quem tem parcela neste mês continua segurando', () => {
  it('parcela lançada para este mês: segura na gravação, na tela e no Analítico', async () => {
    const grupo = '00000000-0000-4000-8000-00000000f001';
    await acordoDaDona('1003', { status: 'pago', venc: "-50", pagoEm: "-50", grupo });
    const dez = await acordoDaDona('1003', { status: 'verificar_pendente', venc: "5", grupo });
    expect(await conflitante('1003')).toBe('Dona da Play 1');
    expect((await vigente('1003')).map(r => r.operador_id)).toEqual([P.dona]);
    expect((await alvoNoAnalitico('1003')).alvo_id).toBe(dez);
  });

  it('parcela do mês passado paga dentro deste mês: segura', async () => {
    await acordoDaDona('1004', { status: 'pago', venc: "-5", pagoEm: "0" });
    expect(await conflitante('1004')).toBe('Dona da Play 1');
    expect((await vigente('1004')).map(r => r.operador_id)).toEqual([P.dona]);
  });

  it('parcela do mesmo grupo continua sem conflito', async () => {
    const grupo = '00000000-0000-4000-8000-00000000f001';
    expect(await conflitante('1003', P.avencer, grupo)).toBeNull();
  });
});

describe('o próprio dono não muda', () => {
  it('a dona continua vendo o próprio registro antigo (fluxo de adicionar parcela)', async () => {
    expect((await vigente('1001', P.dona)).map(r => r.operador_id)).toEqual([P.dona]);
  });

  it('a dona nunca é conflito de si mesma', async () => {
    expect(await conflitante('1003', P.dona)).toBeNull();
  });
});

describe('o acordo antigo fica onde está', () => {
  it('a migration não escreve em nenhuma linha', () => {
    const semComentario = MIGRATION.replace(/--[^\n]*/g, ' ');
    expect(semComentario).not.toMatch(/\b(UPDATE|DELETE|INSERT)\b/i);
  });
});
