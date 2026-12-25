// @vitest-environment node
/**
 * excluirERestaurar.sql.test.ts — a migration 20261225100000 num Postgres de
 * verdade (PGlite), com a RLS ligada e os gatilhos de NR da produção.
 *
 * O que ela fecha (análise de 23/12/2026): esvaziar apagava a lixeira da
 * empresa inteira; excluir sem cópia; NR livre com parcela viva; restaurar
 * recusado por motivo falso.
 *
 * Datas relativas ao mês corrente em São Paulo: o teste não envelhece.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const pasta = resolve(__dirname, '../../../supabase/migrations');
const ler = (f: string) => readFileSync(resolve(pasta, f), 'utf8').replace(/\r\n/g, '\n');
const BASELINE = ler('20260813225412_remote_schema_baseline.sql');
const PAR = ler('20261030235500_vinculo_par_sincronizado.sql');
const REGUA = ler('20261210120000_nr_de_outro_mes_nao_segura.sql');
const LIXEIRA_ANTIGA = ler('20260928220000_lixeira_restaurar_com_regra.sql');
const MIGRATION = ler('20261225100000_excluir_e_restaurar_sem_perder_acordo.sql');

/** Uma função inteira do baseline, como está na produção. */
function doBaseline(nome: string): string {
  const i = BASELINE.indexOf(`CREATE FUNCTION "public"."${nome}"`);
  if (i < 0) throw new Error(`função ${nome} não está no baseline`);
  return BASELINE.slice(i, BASELINE.indexOf('$$;', i) + 3);
}
function trecho(fonte: string, de: string, ate: string): string {
  const i = fonte.indexOf(de);
  const f = fonte.indexOf(ate, i);
  if (i < 0 || f < 0) throw new Error(`trecho não encontrado: ${de}`);
  return fonte.slice(i, f + ate.length);
}

const EMP = '00000000-0000-4000-8000-000000000001';
const SETOR_A = '00000000-0000-4000-8000-0000000000e1';
const SETOR_B = '00000000-0000-4000-8000-0000000000e2';
const P = {
  ana:    '00000000-0000-4000-8000-0000000000a1', // operadora, setor A
  bruno:  '00000000-0000-4000-8000-0000000000a2', // operador, setor A
  caio:   '00000000-0000-4000-8000-0000000000a3', // operador, setor B
  lider:  '00000000-0000-4000-8000-0000000000b1', // responde pelo setor A
  equipe: '00000000-0000-4000-8000-0000000000b2', // responde pela equipe da Ana; não escreve no acordo dela
};
const EQ = '00000000-0000-4000-8000-0000000000f1';
const GRUPO = '00000000-0000-4000-8000-00000000c001';

let db: PGlite;

/** Roda como a pessoa, com a RLS valendo. */
async function como<T>(quem: string, f: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: quem })]);
  await db.exec('set role authenticated');
  try { return await f(); } finally { await db.exec('reset role'); }
}

const INICIO = `(date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date)`;

async function acordo(o: {
  de: string; nr: string; parcela?: number; grupo?: string | null; status?: string;
  dias?: number; vinculo?: string; criado?: string;
}) {
  const r = await db.query<{ id: string }>(
    `insert into public.acordos
       (empresa_id, operador_id, setor_id, nome_cliente, nr_cliente, status, tipo_vinculo,
        vencimento, numero_parcela, acordo_grupo_id, valor, criado_em)
     values ($1, $2, (select setor_id from public.perfis where id = $2), 'Cliente', $3, $4, $5,
             ${INICIO} + $6::int, $7, $8, 100, now() + $9::interval)
     returning id`,
    [EMP, o.de, o.nr, o.status ?? 'verificar_pendente', o.vinculo ?? 'direto',
     o.dias ?? 10, o.parcela ?? 1, o.grupo ?? null, o.criado ?? '0']);
  return r.rows[0].id;
}
const excluir = async (quem: string, ids: string[]) => como(quem, async () =>
  (await db.query<{ acordo_id: string; excluido: boolean; erro: string | null }>(
    'select * from public.fn_acordos_excluir($1::uuid[])', [ids])).rows);
const restaurar = (quem: string, item: string) => como(quem, () =>
  db.query('select public.fn_lixeira_restaurar($1)', [item]));
const conta = async (sql: string, p: unknown[] = []) =>
  Number((await db.query<{ n: string }>(`select count(*) as n from ${sql}`, p)).rows[0].n);
const itemDe = async (acordoId: string) =>
  (await db.query<{ id: string }>('select id from public.lixeira_acordos where acordo_id = $1', [acordoId])).rows[0]?.id;
const titular = async (nr: string) =>
  (await db.query<{ operador_id: string; acordo_id: string }>(
    'select operador_id, acordo_id from public.nr_registros where nr_value = $1', [nr])).rows[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid $$;
    grant usage on schema public, auth to authenticated;

    create table public.perfis (id uuid primary key, nome text, email text, foto_url text,
      empresa_id uuid, setor_id uuid, equipe_id uuid, escopo int);
    create table public.equipes (id uuid primary key, setor_id uuid);
    create table public.equipe_membros (equipe_id uuid, pessoa_id uuid, papel text);
    create table public.logs_sistema (tabela text, acao text, registro_id text, usuario_id uuid, criado_em timestamptz);
    create table public.notificacoes (usuario_id uuid, empresa_id uuid, titulo text, mensagem text,
      lida boolean, rota text, autor_id uuid, autor_nome text, autor_foto text);
    create table public.acordos (
      id uuid primary key default gen_random_uuid(), empresa_id uuid not null, operador_id uuid, setor_id uuid,
      nome_cliente text, nr_cliente text, instituicao text, valor numeric, tipo text, observacoes text,
      status text not null, tipo_vinculo text, vencimento date, data_pagamento date,
      numero_parcela int, acordo_grupo_id uuid, criado_em timestamptz not null default now());
    create unique index on public.acordos (acordo_grupo_id, numero_parcela) where acordo_grupo_id is not null;
    create table public.nr_registros (id uuid primary key default gen_random_uuid(),
      empresa_id uuid not null, nr_value text not null, campo text not null, operador_id uuid,
      operador_nome text, acordo_id uuid, atualizado_em timestamptz, unique (empresa_id, nr_value, campo));
    create table public.lixeira_acordos (id uuid primary key default gen_random_uuid(), acordo_id uuid not null,
      empresa_id uuid, operador_id uuid, operador_nome text, nome_cliente text, nr_cliente text, valor numeric,
      vencimento date, tipo text, status text, observacoes text, instituicao text, dados_completos jsonb,
      motivo text, autorizado_por_id uuid, autorizado_por_nome text, transferido_para_id uuid,
      transferido_para_nome text, excluido_em timestamptz default now(),
      expira_em timestamptz default now() + interval '3 days');

    insert into public.equipes values ('${EQ}', '${SETOR_A}');
    insert into public.perfis (id, nome, empresa_id, setor_id, equipe_id, escopo) values
      ('${P.ana}',    'Ana',    '${EMP}', '${SETOR_A}', '${EQ}', 0),
      ('${P.bruno}',  'Bruno',  '${EMP}', '${SETOR_A}', null, 0),
      ('${P.caio}',   'Caio',   '${EMP}', '${SETOR_B}', null, 0),
      ('${P.lider}',  'Lia',    '${EMP}', '${SETOR_A}', null, 2),
      ('${P.equipe}', 'Edu',    '${EMP}', '${SETOR_A}', null, 1);
    insert into public.equipe_membros values ('${EQ}', '${P.ana}', 'membro'), ('${EQ}', '${P.equipe}', 'lider');

    create function public.fn_user_escopo(p text) returns int language sql stable security definer as
      $$ select escopo from public.perfis where id = auth.uid() $$;
    create function public.fn_user_is_super_admin() returns boolean language sql stable as $$ select false $$;
    create function public.fn_user_acesso_multiempresa() returns boolean language sql stable as $$ select false $$;
    create function public.fn_user_tem(p text) returns boolean language sql stable as $$ select true $$;
    create function public.fn_can_access_empresa(p uuid) returns boolean language sql stable as $$ select true $$;
    create function public.fn_analitico_campo_tabulacao(p uuid) returns text language sql stable as $$ select 'nr_cliente' $$;
    create function public.fn_setores_do_operador(p uuid) returns setof uuid language sql stable security definer as
      $$ select setor_id from public.perfis where id = p $$;
    create function public.fn_equipes_de_alcance(p uuid) returns setof uuid language sql stable security definer as
      $$ select equipe_id from public.equipe_membros where pessoa_id = p $$;
    create function public.fn_pessoas_no_alcance_do_setor(p uuid) returns uuid[] language sql stable security definer as
      $$ select coalesce(array_agg(id), '{}') from public.perfis where setor_id = p $$;
  `);
  await db.exec(doBaseline('fn_nr_campo_chave'));
  await db.exec(trecho(PAR, 'CREATE OR REPLACE FUNCTION public.fn_acordo_chave_valor', '$function$;'));
  await db.exec(REGUA);
  await db.exec(doBaseline('fn_nr_exigir_livre'));
  await db.exec(doBaseline('fn_sync_nr_registros'));
  await db.exec(`create trigger trg_sync_nr_registros after insert or delete or update on public.acordos
    for each row execute function public.fn_sync_nr_registros();`);

  // A Lixeira como está hoje: colunas, carimbo e a policy de apagar antiga.
  await db.exec(trecho(LIXEIRA_ANTIGA, 'alter table public.lixeira_acordos add column', 'default auth.uid();'));
  await db.exec(trecho(LIXEIRA_ANTIGA, 'create or replace function public.fn_lixeira_acordos_carimbar',
    'for each row execute function public.fn_lixeira_acordos_carimbar();'));
  await db.exec(`
    alter table public.lixeira_acordos enable row level security;
    alter table public.acordos enable row level security;
    create policy lixeira_acordos_select_empresa on public.lixeira_acordos for select using (true);
    create policy lixeira_insert_empresa_2026 on public.lixeira_acordos for insert to authenticated with check (true);
    -- Ler acordo: o próprio, a equipe, o setor. Escrever: o próprio ou o setor.
    create policy ver on public.acordos for select using (operador_id = auth.uid()
      or public.fn_user_escopo('acordos') >= 1);
    create policy apagar on public.acordos for delete using (operador_id = auth.uid()
      or (public.fn_user_escopo('acordos') = 2 and setor_id in (select public.fn_setores_do_operador(auth.uid()))));
    grant select, insert, update, delete on public.acordos, public.lixeira_acordos, public.nr_registros, public.perfis to authenticated;
  `);
  await db.exec(trecho(LIXEIRA_ANTIGA, 'create policy lixeira_delete', ');\n'));
  await db.exec(MIGRATION);
  await db.exec(MIGRATION); // reaplicável
});
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec(`delete from public.acordos; delete from public.lixeira_acordos;
                 delete from public.nr_registros; delete from public.notificacoes;`);
});

describe('excluir', () => {
  it('copia e apaga: a cópia tem o acordo inteiro, o dono e quem excluiu', async () => {
    const id = await acordo({ de: P.ana, nr: '10' });
    expect(await excluir(P.lider, [id])).toEqual([{ acordo_id: id, excluido: true, erro: null }]);
    expect(await conta('public.acordos')).toBe(0);
    const l = (await db.query<Record<string, unknown>>('select * from public.lixeira_acordos')).rows[0];
    expect(l).toMatchObject({ acordo_id: id, operador_nome: 'Ana', excluido_por_id: P.lider, motivo: 'exclusao_manual' });
    expect(l.dados_completos).toMatchObject({ id, nr_cliente: '10', numero_parcela: 1 });
  });

  it('a cópia falhou: o acordo fica', async () => {
    const id = await acordo({ de: P.ana, nr: '11' });
    await db.exec(`alter table public.lixeira_acordos add constraint falha check (nr_cliente <> '11')`);
    try {
      const [r] = await excluir(P.ana, [id]);
      expect(r.excluido).toBe(false);
      expect(r.erro).toBeTruthy();
      expect(await conta('public.acordos')).toBe(1);
      expect(await conta('public.lixeira_acordos')).toBe(0);
    } finally { await db.exec('alter table public.lixeira_acordos drop constraint falha'); }
  });

  it('quem vê mas não pode excluir recebe o motivo, e não sobra item fantasma', async () => {
    const id = await acordo({ de: P.ana, nr: '12' });
    const [r] = await excluir(P.equipe, [id]);
    expect(r.excluido).toBe(false);
    expect(r.erro).toContain('ACORDO_SEM_ALCANCE');
    expect(await conta('public.acordos')).toBe(1);
    expect(await conta('public.lixeira_acordos')).toBe(0);
  });

  it('no lote, um que falha não segura os outros', async () => {
    const meu = await acordo({ de: P.ana, nr: '13' });
    const doCaio = await acordo({ de: P.caio, nr: '14' });
    const r = await excluir(P.ana, [meu, doCaio]);
    expect(r.find(x => x.acordo_id === meu)?.excluido).toBe(true);
    expect(r.find(x => x.acordo_id === doCaio)?.excluido).toBe(false);
    expect(await conta('public.lixeira_acordos')).toBe(1);
  });
});

describe('a lixeira de cada um', () => {
  beforeEach(async () => {
    const [a, b, c] = [await acordo({ de: P.ana, nr: '20' }), await acordo({ de: P.bruno, nr: '21' }), await acordo({ de: P.caio, nr: '22' })];
    await excluir(P.ana, [a]); await excluir(P.bruno, [b]); await excluir(P.caio, [c]);
  });
  const esvaziaTudo = (quem: string) => como(quem, () =>
    db.query(`delete from public.lixeira_acordos where empresa_id = '${EMP}'`));
  const sobraram = async () => (await db.query<{ nr_cliente: string }>(
    'select nr_cliente from public.lixeira_acordos order by 1')).rows.map(r => r.nr_cliente);
  const enxerga = (quem: string) => como(quem, async () => (await db.query<{ nr_cliente: string }>(
    'select nr_cliente from public.lixeira_acordos order by 1')).rows.map(r => r.nr_cliente));

  it('operador apaga só a dele, mesmo pedindo a da empresa toda', async () => {
    await esvaziaTudo(P.ana);
    expect(await sobraram()).toEqual(['21', '22']);
  });
  it('líder de setor apaga a do setor', async () => {
    await esvaziaTudo(P.lider);
    expect(await sobraram()).toEqual(['22']);
  });
  it('cada um lê o que a permissão promete', async () => {
    expect(await enxerga(P.ana)).toEqual(['20']);
    expect(await enxerga(P.equipe)).toEqual(['20']);
    expect(await enxerga(P.lider)).toEqual(['20', '21']);
  });
  it('dono que mudou de setor: vale o setor gravado na cópia', async () => {
    await db.exec(`update public.perfis set setor_id = '${SETOR_B}' where id = '${P.bruno}'`);
    try { expect(await enxerga(P.lider)).toEqual(['20', '21']); }
    finally { await db.exec(`update public.perfis set setor_id = '${SETOR_A}' where id = '${P.bruno}'`); }
  });
  it('o vencido sai por quem abrir a tela', async () => {
    await db.exec(`update public.lixeira_acordos set expira_em = now() - interval '1 minute' where nr_cliente = '22'`);
    await como(P.ana, () => db.query('delete from public.lixeira_acordos where expira_em < now()'));
    expect(await sobraram()).toEqual(['20', '21']);
  });
});

describe('o NR com parcela viva', () => {
  const tres = async (nr: string) => [
    await acordo({ de: P.ana, nr, parcela: 1, grupo: GRUPO, dias: 1 }),
    await acordo({ de: P.ana, nr, parcela: 2, grupo: GRUPO, dias: 31 }),
    await acordo({ de: P.ana, nr, parcela: 3, grupo: GRUPO, dias: 61 }),
  ];
  const tabular = (quem: string, nr: string) => acordo({ de: quem, nr });

  it('excluir a última parcela não solta o NR para outra pessoa', async () => {
    const [, segunda, terceira] = await tres('30');
    await excluir(P.ana, [terceira]);
    expect(await titular('30')).toEqual({ operador_id: P.ana, acordo_id: segunda });
    await expect(tabular(P.bruno, '30')).rejects.toThrow(/NR_JA_REGISTRADO.*Ana/s);
  });
  it('o líder excluindo também mantém com a dona', async () => {
    const [, segunda, terceira] = await tres('31');
    await excluir(P.lider, [terceira]);
    expect((await titular('31'))?.acordo_id).toBe(segunda);
  });
  it('a parcela virou «não pago»: o NR passa para a próxima viva', async () => {
    const [, segunda, terceira] = await tres('32');
    await db.query(`update public.acordos set status = 'nao_pago' where id = $1`, [terceira]);
    expect((await titular('32'))?.acordo_id).toBe(segunda);
  });
  it('excluir todas solta', async () => {
    await excluir(P.ana, await tres('33'));
    expect(await titular('33')).toBeUndefined();
    await expect(tabular(P.bruno, '33')).resolves.toBeTruthy();
  });
  it('transferência (outra pessoa apaga para assumir) continua soltando', async () => {
    const [, , terceira] = await tres('34');
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: P.bruno })]);
    await db.query('delete from public.acordos where id = $1', [terceira]);
    expect(await titular('34')).toBeUndefined();
    await expect(tabular(P.bruno, '34')).resolves.toBeTruthy();
  });
  it('o dono cortando parcelas pela tela mantém; por função de transferência, solta', async () => {
    const [, segunda, terceira] = await tres('35');
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: P.ana })]);
    await db.query('delete from public.acordos where id = $1', [terceira]);
    expect((await titular('35'))?.acordo_id).toBe(segunda);
    await db.exec(`select set_config('request.path', '/rpc/fn_tornar_direto', false)`);
    try {
      await db.query('delete from public.acordos where id = $1', [segunda]);
      expect(await titular('35')).toBeUndefined();
    } finally { await db.exec(`select set_config('request.path', '', false)`); }
  });
});

describe('restaurar', () => {
  const excluido = async (o: Parameters<typeof acordo>[0]) => {
    const id = await acordo(o);
    await excluir(o.de, [id]);
    await db.query(`update public.lixeira_acordos set excluido_em = now() - interval '1 hour' where acordo_id = $1`, [id]);
    return { id, item: (await itemDe(id))! };
  };

  it('um «não pago» antigo de outra pessoa não barra mais', async () => {
    await acordo({ de: P.bruno, nr: '40', status: 'nao_pago', dias: -50, criado: '-60 days' });
    const { id, item } = await excluido({ de: P.ana, nr: '40' });
    await restaurar(P.ana, item);
    expect(await conta('public.acordos where id = $1', [id])).toBe(1);
    expect(await conta('public.lixeira_acordos')).toBe(0);
    expect((await titular('40'))?.operador_id).toBe(P.ana);
  });
  it('EXTRA volta mesmo com o DIRETO do par em pé', async () => {
    await acordo({ de: P.bruno, nr: '41' });
    const { id, item } = await excluido({ de: P.ana, nr: '41', vinculo: 'extra' });
    await restaurar(P.ana, item);
    expect(await conta('public.acordos where id = $1', [id])).toBe(1);
    expect((await titular('41'))?.operador_id).toBe(P.bruno);
  });
  it('outra pessoa segura o NR hoje: recusa dizendo com quem está', async () => {
    const { item } = await excluido({ de: P.ana, nr: '42' });
    await acordo({ de: P.bruno, nr: '42' });
    await expect(restaurar(P.ana, item)).rejects.toThrow('LIXEIRA_NR_OCUPADO: o NR 42 esta com Bruno hoje');
    expect(await conta('public.lixeira_acordos')).toBe(1);
  });
  it('a pessoa refez o acordo depois de excluir: recusa por duplicar', async () => {
    const { item } = await excluido({ de: P.ana, nr: '43' });
    await acordo({ de: P.ana, nr: '43' });
    await expect(restaurar(P.ana, item)).rejects.toThrow('LIXEIRA_REFEITO');
  });
  it('acordo que a pessoa já tinha ANTES de excluir não barra', async () => {
    await acordo({ de: P.ana, nr: '44', criado: '-30 days', dias: -20 });
    const { id, item } = await excluido({ de: P.ana, nr: '44' });
    await restaurar(P.ana, item);
    expect(await conta('public.acordos where id = $1', [id])).toBe(1);
  });
  it('a parcela foi lançada de novo no mesmo acordo: diz qual', async () => {
    await acordo({ de: P.ana, nr: '45', parcela: 1, grupo: GRUPO });
    const { item } = await excluido({ de: P.ana, nr: '45', parcela: 2, grupo: GRUPO, dias: 31 });
    await acordo({ de: P.ana, nr: '45', parcela: 2, grupo: GRUPO, dias: 31 });
    await expect(restaurar(P.ana, item)).rejects.toThrow('LIXEIRA_PARCELA_OCUPADA: a parcela 2 do NR 45');
  });
  it('liderança de quem é o acordo devolve; colega não', async () => {
    const { item } = await excluido({ de: P.ana, nr: '46' });
    await expect(restaurar(P.bruno, item)).rejects.toThrow('LIXEIRA_NAO_FOI_VOCE');
    await restaurar(P.equipe, item);
    expect(await conta('public.notificacoes where usuario_id = $1', [P.ana])).toBe(1);
  });
});
