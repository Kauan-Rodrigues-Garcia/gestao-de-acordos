// @vitest-environment node
/**
 * escopoPerfisUmaConta.sql.test.ts — a migration 20261215120000 num Postgres de
 * verdade (PGlite).
 *
 * A mudança é de DESEMPENHO: nenhuma resposta pode mudar. O teste guarda cópias
 * literais das funções como estão em produção (lidas do banco em 15/12/2026),
 * aplica a migration e compara a versão nova com a de antes, pessoa a pessoa:
 * acesso total (pela lista fixa e pelo `cargos.acesso_total`), exceção por
 * pessoa, mapa do setor, clone num setor alternativo, RH com o Quadro de
 * Pessoal, cargo sem mapa e usuário que não existe.
 *
 * E confere o motivo da troca: a versão de antes refazia a conta de todas as
 * abas uma vez por aba; a nova faz uma vez só.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const EMPRESA = '00000000-0000-4000-8000-000000000001';
const SETOR_A = '00000000-0000-4000-8000-0000000000b1';
const SETOR_B = '00000000-0000-4000-8000-0000000000b2';
const ALTERNATIVO = '00000000-0000-4000-8000-0000000000b3';
const EQUIPE_ALT = '00000000-0000-4000-8000-0000000000c1';

const U = {
  admin:        '00000000-0000-4000-8000-0000000000a1',
  superAdmin:   '00000000-0000-4000-8000-0000000000a2',
  lider:        '00000000-0000-4000-8000-0000000000a3',
  operador:     '00000000-0000-4000-8000-0000000000a4',
  comExcecao:   '00000000-0000-4000-8000-0000000000a5',
  semMapa:      '00000000-0000-4000-8000-0000000000a6',
  rh:           '00000000-0000-4000-8000-0000000000a7',
  clone:        '00000000-0000-4000-8000-0000000000a8',
  operadorB:    '00000000-0000-4000-8000-0000000000a9',
  totalPeloCargo: '00000000-0000-4000-8000-0000000000aa',
  inexistente:  '00000000-0000-4000-8000-0000000000ff',
};

const MIGRATION = readFileSync(
  resolve(__dirname, '../../../supabase/migrations/20261215120000_escopo_perfis_uma_conta_so.sql'),
  'utf8',
);

// Cópia literal de produção (15/12/2026): a versão que a migration substitui.
const ESCOPO_PERFIS_PRODUCAO = `
  SELECT GREATEST(
    COALESCE(MAX(public.fn_user_escopo(a.aba)), -1),
    CASE WHEN public.fn_user_tem('ver_quadro_pessoal') THEN 3 ELSE -1 END
  )
    FROM public.fn_abas_escopo() a;
`;

let db: PGlite;

async function como<T>(usuarioId: string, sql: string): Promise<T[]> {
  await db.query(`select set_config('request.jwt.claims', $1, false)`,
    [JSON.stringify({ sub: usuarioId, role: 'authenticated' })]);
  return (await db.query<T>(sql)).rows;
}

/** Quantas vezes a conta da pessoa foi montada (cada montagem pergunta o setor das permissões). */
async function contasPara(usuarioId: string, sql: string): Promise<number> {
  await db.query(`select set_config('teste.contas', '0', false)`);
  await como(usuarioId, sql);
  return Number((await db.query<{ n: string }>(`select current_setting('teste.contas') as n`)).rows[0].n);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
    $$;

    create table public.setores (id uuid primary key, empresa_id uuid, nome text,
      alternativo boolean default false, ativo boolean default true, excluido_em timestamptz);
    create table public.equipes (id uuid primary key, setor_id uuid);
    create table public.equipe_operadores_clones (operador_id uuid, equipe_id uuid);
    create table public.cargos (slug text primary key, acesso_total boolean);
    create table public.perfis (id uuid primary key, perfil text, empresa_id uuid, setor_id uuid);
    create table public.perfis_permissoes (usuario_id uuid, empresa_id uuid, permissoes jsonb not null default '{}',
      unique (empresa_id, usuario_id));
    create table public.cargos_permissoes (empresa_id uuid, cargo text, permissoes jsonb not null default '{}',
      unique (empresa_id, cargo));
    create table public.cargos_permissoes_setor (empresa_id uuid, setor_id uuid, cargo text,
      permissoes jsonb not null default '{}', unique (empresa_id, setor_id, cargo));

    -- O catálogo e o registro de abas reais são cadeias de funções; para a regra basta a forma.
    create function public.fn_permissoes_catalogo()
      returns table(chave text, tenants text[], padrao text[], explicita boolean)
      language sql immutable set search_path to '' as $$
      values ('ver_dashboard', null::text[], array[]::text[], false),
             ('ver_acordos', null, array[]::text[], false),
             ('ver_analitico', null, array[]::text[], false),
             ('ver_rh_gestao', null, array[]::text[], true),
             ('rh_escopo_todos_setores', null, array[]::text[], true),
             ('ver_quadro_pessoal', null, array['rh']::text[], true)
    $$;
    create function public.fn_abas_escopo() returns table(aba text, chave_aba text)
      language sql immutable set search_path to '' as $$
      values ('dashboard', 'ver_dashboard'), ('acordos', 'ver_acordos'), ('pix', 'ver_pix_automatico'),
             ('analitico', 'ver_analitico'), ('rh', 'ver_rh_gestao'), ('sem_chave', null),
             ('vendas', 'ver_vendas'), ('chips', 'ver_meus_chips')
    $$;

    -- ── Cópias literais de produção (15/12/2026) ───────────────────────────
    create function public.fn_setor_das_permissoes_real(p_perfil uuid, p_setor uuid) returns uuid
      language sql stable security definer set search_path to '' as $f$
      SELECT COALESCE((
        SELECT e.setor_id
          FROM public.equipe_operadores_clones c
          JOIN public.equipes  e ON e.id = c.equipe_id
          JOIN public.setores  s ON s.id = e.setor_id
          JOIN public.perfis   p ON p.id = c.operador_id
         WHERE c.operador_id = p_perfil
           AND s.alternativo
           AND COALESCE(s.ativo, true)
           AND s.excluido_em IS NULL
           AND s.empresa_id = p.empresa_id
           AND e.setor_id IS DISTINCT FROM p_setor
         ORDER BY s.nome
         LIMIT 1
      ), p_setor);
    $f$;
    -- O mesmo, contando quantas vezes a conta da pessoa é montada.
    create function public.fn_setor_das_permissoes(p_perfil uuid, p_setor uuid) returns uuid
      language plpgsql stable set search_path to '' as $f$
      begin
        perform set_config('teste.contas',
          (coalesce(nullif(current_setting('teste.contas', true), ''), '0')::int + 1)::text, false);
        return public.fn_setor_das_permissoes_real(p_perfil, p_setor);
      end $f$;

    create function public.fn_user_tem(p_chave text) returns boolean
      language sql stable security definer set search_path to '' as $f$
      WITH ctx AS (
        SELECT p.perfil AS cargo, p.empresa_id, p.id AS usuario_id, public.fn_setor_das_permissoes(p.id, p.setor_id) AS setor_id
          FROM public.perfis p
         WHERE p.id = (SELECT auth.uid())
      ),
      explicita AS (
        SELECT EXISTS (
          SELECT 1 FROM public.fn_permissoes_catalogo() c
           WHERE c.chave = p_chave AND c.explicita
        ) AS sim
      ),
      excecao AS (
        SELECT pp.permissoes->>p_chave AS valor
          FROM public.perfis_permissoes pp
          JOIN ctx ON pp.usuario_id = ctx.usuario_id
         WHERE pp.permissoes ? p_chave
      ),
      do_cargo AS (
        SELECT COALESCE(cs.permissoes->>p_chave, cp.permissoes->>p_chave) AS valor
          FROM ctx
          LEFT JOIN public.cargos_permissoes cp
                 ON cp.empresa_id = ctx.empresa_id AND cp.cargo = ctx.cargo
          LEFT JOIN public.cargos_permissoes_setor cs
                 ON cs.empresa_id = ctx.empresa_id AND cs.setor_id = ctx.setor_id AND cs.cargo = ctx.cargo
         WHERE cp.permissoes ? p_chave OR cs.permissoes ? p_chave
      )
      SELECT CASE
        WHEN EXISTS (
               SELECT 1 FROM ctx JOIN public.cargos c ON c.slug = ctx.cargo
                WHERE c.acesso_total
             )
             AND NOT (SELECT sim FROM explicita)
          THEN TRUE
        WHEN EXISTS (SELECT 1 FROM excecao)
          THEN COALESCE((SELECT valor FROM excecao)::BOOLEAN, FALSE)
        WHEN EXISTS (SELECT 1 FROM do_cargo)
          THEN COALESCE((SELECT valor FROM do_cargo)::BOOLEAN, FALSE)
        ELSE FALSE
      END;
    $f$;

    create function public.fn_user_escopos_por_aba() returns table(aba text, escopo integer)
      language sql stable security definer set search_path to '' as $f$
      with ctx as (
        select p.perfil as cargo, p.empresa_id, p.id as usuario_id, public.fn_setor_das_permissoes(p.id, p.setor_id) as setor_id
          from public.perfis p
         where p.id = (select auth.uid())
      ),
      explicitas as materialized (
        select c.chave from public.fn_permissoes_catalogo() c where c.explicita
      ),
      excecao as materialized (
        select pp.permissoes
          from public.perfis_permissoes pp
          join ctx on pp.usuario_id = ctx.usuario_id
      ),
      do_cargo as materialized (
        select coalesce(cp.permissoes, '{}'::jsonb) || coalesce(cs.permissoes, '{}'::jsonb) as permissoes
          from ctx
          left join public.cargos_permissoes cp
                 on cp.empresa_id = ctx.empresa_id and cp.cargo = ctx.cargo
          left join public.cargos_permissoes_setor cs
                 on cs.empresa_id = ctx.empresa_id and cs.setor_id = ctx.setor_id and cs.cargo = ctx.cargo
      ),
      niveis(nome, peso) as (
        values ('individual', 0), ('equipe', 1), ('setor', 2), ('todos_setores', 3)
      ),
      abas as (
        select a.aba, a.chave_aba from public.fn_abas_escopo() a
      ),
      chaves as (
        select a.aba, a.chave_aba as chave, null::integer as peso
          from abas a where a.chave_aba is not null
        union all
        select a.aba, a.aba || '_escopo_' || n.nome, n.peso
          from abas a cross join niveis n
      ),
      avaliadas as (
        select k.aba, k.peso,
               case
                 when (select c.cargo from ctx c) in ('administrador', 'super_admin')
                      and not exists (select 1 from explicitas e where e.chave = k.chave)
                   then true
                 when exists (select 1 from excecao x where x.permissoes ? k.chave)
                   then coalesce((select x.permissoes ->> k.chave from excecao x
                                   where x.permissoes ? k.chave)::boolean, false)
                 when exists (select 1 from do_cargo d where d.permissoes ? k.chave)
                   then coalesce((select d.permissoes ->> k.chave from do_cargo d
                                   where d.permissoes ? k.chave)::boolean, false)
                 else false
               end as sim
          from chaves k
      )
      select a.aba,
             case
               when a.chave_aba is not null
                    and not coalesce(bool_or(v.sim) filter (where v.peso is null), false)
                 then -1
               else coalesce(max(v.peso) filter (where v.peso is not null and v.sim), -1)
             end
        from abas a
        join avaliadas v on v.aba = a.aba
       group by a.aba, a.chave_aba;
    $f$;

    create function public.fn_user_escopo(p_aba text) returns integer
      language sql stable security definer set search_path to '' as $f$
      select coalesce(
        (select e.escopo from public.fn_user_escopos_por_aba() e where e.aba = p_aba),
        -1);
    $f$;

    create function public.fn_user_escopo_perfis_antes() returns integer
      language sql stable security definer set search_path to '' as $f$ ${ESCOPO_PERFIS_PRODUCAO} $f$;
    create function public.fn_user_escopo_perfis() returns integer
      language sql stable security definer set search_path to '' as $f$ ${ESCOPO_PERFIS_PRODUCAO} $f$;
  `);

  await db.exec(`
    insert into public.setores (id, empresa_id, nome, alternativo) values
      ('${SETOR_A}', '${EMPRESA}', 'Play 1', false),
      ('${SETOR_B}', '${EMPRESA}', 'Play 2', false),
      ('${ALTERNATIVO}', '${EMPRESA}', 'Marília Digital', true);
    insert into public.equipes values ('${EQUIPE_ALT}', '${ALTERNATIVO}');
    insert into public.cargos values
      ('operador', false), ('lider', false), ('rh', false), ('ouvidoria', false),
      ('administrador', true), ('super_admin', true), ('diretoria', true);

    insert into public.perfis values
      ('${U.admin}', 'administrador', '${EMPRESA}', null),
      ('${U.superAdmin}', 'super_admin', '${EMPRESA}', null),
      ('${U.lider}', 'lider', '${EMPRESA}', '${SETOR_A}'),
      ('${U.operador}', 'operador', '${EMPRESA}', '${SETOR_A}'),
      ('${U.comExcecao}', 'lider', '${EMPRESA}', '${SETOR_A}'),
      ('${U.semMapa}', 'ouvidoria', '${EMPRESA}', null),
      ('${U.rh}', 'rh', '${EMPRESA}', null),
      ('${U.clone}', 'operador', '${EMPRESA}', '${SETOR_A}'),
      ('${U.operadorB}', 'operador', '${EMPRESA}', '${SETOR_B}'),
      ('${U.totalPeloCargo}', 'diretoria', '${EMPRESA}', null);
    insert into public.equipe_operadores_clones values ('${U.clone}', '${EQUIPE_ALT}');

    insert into public.cargos_permissoes values
      ('${EMPRESA}', 'lider', '{"ver_dashboard": true, "dashboard_escopo_setor": true, "dashboard_escopo_equipe": true,
         "ver_acordos": true, "acordos_escopo_equipe": true, "ver_analitico": false, "analitico_escopo_todos_setores": true}'),
      ('${EMPRESA}', 'operador', '{"ver_dashboard": true, "dashboard_escopo_individual": true,
         "ver_acordos": "true", "acordos_escopo_individual": true, "ver_vendas": false, "vendas_escopo_setor": true}'),
      ('${EMPRESA}', 'rh', '{"ver_quadro_pessoal": true}');
    -- O setor B liga uma aba que o cargo não tem; o alternativo dá alcance de setor.
    insert into public.cargos_permissoes_setor values
      ('${EMPRESA}', '${SETOR_B}', 'operador', '{"ver_vendas": true}'),
      ('${EMPRESA}', '${ALTERNATIVO}', 'operador', '{"acordos_escopo_setor": true}');
    insert into public.perfis_permissoes values
      ('${U.comExcecao}', '${EMPRESA}', '{"ver_analitico": false, "dashboard_escopo_setor": false}');
  `);

  // O que cada pessoa alcança ANTES da migration, guardado para comparar.
  await db.exec(`create table public.escopo_antes (usuario uuid primary key, escopo integer)`);
  for (const id of Object.values(U)) {
    const [r] = await como<{ v: number }>(id, 'select public.fn_user_escopo_perfis() as v');
    await db.query('insert into public.escopo_antes values ($1, $2)', [id, r.v]);
  }

  await db.exec(MIGRATION);
  // Reaplicar não pode quebrar.
  await db.exec(MIGRATION);
}, 60_000);

afterAll(async () => { await db?.close(); });

describe('fn_user_escopo_perfis: a resposta não muda', () => {
  for (const [nome, id] of Object.entries(U)) {
    it(`mesmo escopo de antes — ${nome}`, async () => {
      const [r] = await como<{ novo: number; copia: number }>(id,
        'select public.fn_user_escopo_perfis() as novo, public.fn_user_escopo_perfis_antes() as copia');
      const antes = (await db.query<{ escopo: number }>(
        'select escopo from public.escopo_antes where usuario = $1', [id])).rows[0].escopo;
      expect(r.novo).toBe(antes);
      expect(r.novo).toBe(r.copia);
    });
  }

  it('os casos cobrem os quatro níveis, o RH e o «só o próprio»', async () => {
    const r = await db.query<{ escopo: number }>('select distinct escopo from public.escopo_antes order by 1');
    expect(r.rows.map(x => x.escopo)).toEqual([-1, 0, 1, 2, 3]);
  });

  it('o clone no alternativo alcança o setor pelo mapa do alternativo', async () => {
    const [clone] = await como<{ v: number }>(U.clone, 'select public.fn_user_escopo_perfis() as v');
    const [operador] = await como<{ v: number }>(U.operador, 'select public.fn_user_escopo_perfis() as v');
    expect(clone.v).toBe(2);
    expect(operador.v).toBe(0);
  });
});

describe('o motivo da troca', () => {
  it('antes a conta da pessoa era montada uma vez por aba; agora uma vez só', async () => {
    const antes = await contasPara(U.lider, 'select public.fn_user_escopo_perfis_antes()');
    const agora = await contasPara(U.lider, 'select public.fn_user_escopo_perfis()');
    const abas = (await db.query<{ n: number }>('select count(*)::int as n from public.fn_abas_escopo()')).rows[0].n;
    // Antes: uma por aba (fn_user_escopo) + a do Quadro de Pessoal (fn_user_tem).
    expect(antes).toBeGreaterThanOrEqual(abas);
    // Agora: uma de fn_user_escopos_por_aba + a do Quadro de Pessoal.
    expect(agora).toBeLessThanOrEqual(2);
  });
});

describe('trava', () => {
  it('se fn_user_escopo não delegar para fn_user_escopos_por_aba, a migration para sem mudar nada', async () => {
    await db.exec(`
      create or replace function public.fn_user_escopo(p_aba text) returns integer
        language sql stable security definer set search_path to '' as $f$ select -1 $f$;
      create or replace function public.fn_user_escopo_perfis() returns integer
        language sql stable security definer set search_path to '' as $f$ select 42 $f$;
    `);
    await expect(db.exec(MIGRATION)).rejects.toThrow(/não delega/);
    await db.exec('rollback');
    const [r] = await como<{ v: number }>(U.lider, 'select public.fn_user_escopo_perfis() as v');
    expect(r.v).toBe(42);
  });
});
