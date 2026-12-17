// @vitest-environment node
/**
 * dashboardOrfasDaDivisao.sql.test.ts — a migration 20261217120000 num
 * Postgres de verdade (PGlite).
 *
 * Relato de 17/12/2026: no Dashboard, o «Meu setor» da líder travada na
 * divisão 0800 somava só as equipes. As linhas sem conta dos recebedores da
 * divisão (pagueplay_play1…) nunca chegavam, porque o ramo «todas as equipes»
 * do escopo de equipe recorta só por pessoa.
 *
 * As funções de alcance são dublês: o que se prova aqui é o recorte da
 * própria `fn_analitico_dashboard_mes_json`.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const MIGRATION = readFileSync(
  resolve(__dirname, '../../../../supabase/migrations/20261217120000_dashboard_orfas_da_divisao_para_o_lider.sql'),
  'utf8',
);

const E    = '00000000-0000-4000-8000-00000000e001';
const REC  = '00000000-0000-4000-8000-0000000005a1'; // Receptivo (com divisão)
const PLAY = '00000000-0000-4000-8000-0000000005a2'; // setor sem divisão
const D0800 = '00000000-0000-4000-8000-0000000000d1';
const EQ   = '00000000-0000-4000-8000-00000000000a';
const KARO = '00000000-0000-4000-8000-000000000011'; // líder
const OPER = '00000000-0000-4000-8000-000000000031'; // operadora da equipe

let db: PGlite;

interface Grupo {
  operador_id: string | null; operador_usuario: string | null; total: number; tipo_comissao: string | null;
}

async function comoUsuario(escopo: number, todas: boolean, setores: string[]) {
  await db.exec(`
    select set_config('teste.uid', '${KARO}', false);
    select set_config('teste.escopo', '${escopo}', false);
    select set_config('teste.todas', '${todas}', false);
    select set_config('teste.setores', '${setores.join(',')}', false);
  `);
}

async function painel(): Promise<Grupo[]> {
  const r = await db.query<{ v: Grupo[] }>(
    `select public.fn_analitico_dashboard_mes_json($1, '2026-12') as v`, [E]);
  return r.rows[0].v;
}

const soma = (g: Grupo[]) => Math.round(g.reduce((s, x) => s + Number(x.total), 0) * 100) / 100;
const orfas = (g: Grupo[]) => g.filter(x => x.operador_id === null).map(x => x.operador_usuario).sort();

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;

    create table public.perfis (id uuid primary key, empresa_id uuid, setor_id uuid);
    create table public.analitico_recebimentos (
      id serial primary key, empresa_id uuid, operador_id uuid, operador_usuario text,
      valor_recebido numeric, total_ho numeric default 0, data_pagamento date,
      setor_id uuid, importado_por_id uuid, forma_pagamento text default 'boleto_pix',
      forma_detalhe text, status_tabulacao text default 'tabulado',
      procedencia text default 'relatorio_59', contribuicao_de_setor_id uuid,
      espelho_extra boolean default false, tipo_comissao text default 'Integral');
    create table public.setor_divisao_recebedores (
      empresa_id uuid, setor_id uuid, divisao_id uuid, usuario text);
    create table public.composicao_mes (empresa_id uuid, mes text, operador_id uuid);
    create table public.composicao_mes_equipe (empresa_id uuid, mes text, equipe_id uuid, setor_id uuid);

    create function public.fn_can_access_empresa(uuid) returns boolean language sql stable as $$ select true $$;
    create function public.fn_user_escopo_analitico() returns integer language sql stable as
      $$ select current_setting('teste.escopo', true)::integer $$;
    create function public.fn_user_tem(text) returns boolean language sql stable as
      $$ select current_setting('teste.todas', true)::boolean $$;
    create function public.fn_setores_do_operador_no_mes(uuid, uuid, text) returns setof uuid
      language sql stable as
      $$ select unnest(string_to_array(nullif(current_setting('teste.setores', true), ''), ',')::uuid[]) $$;
    create function public.fn_equipes_do_operador(p uuid) returns table (equipe_id uuid, setor_id uuid)
      language sql stable as
      $$ select '${EQ}'::uuid, '${REC}'::uuid where p in ('${KARO}', '${OPER}') $$;
    create function public.fn_retrato_pessoas_do_alcance(uuid, text, uuid[], uuid[]) returns uuid[]
      language sql stable as $$ select null::uuid[] $$;
    create function public.fn_equipes_de_alcance_no_mes(uuid, uuid, text) returns setof uuid
      language sql stable as $$ select '${EQ}'::uuid $$;
    create function public.fn_pessoas_das_equipes(uuid[]) returns setof uuid
      language sql stable as $$ select unnest(array['${KARO}', '${OPER}']::uuid[]) $$;

    insert into public.perfis values ('${KARO}', '${E}', null), ('${OPER}', '${E}', '${REC}');
    insert into public.setor_divisao_recebedores values ('${E}', '${REC}', '${D0800}', 'Pagueplay_play1');

    insert into public.analitico_recebimentos (empresa_id, operador_id, operador_usuario, valor_recebido, data_pagamento, setor_id) values
      ('${E}', '${OPER}', 'oper',            100.00, '2026-12-10', '${REC}'),  -- pessoa da equipe
      ('${E}', null,      'Pagueplay_play1', 250.50, '2026-12-10', '${REC}'),  -- recebedor da 0800
      ('${E}', null,      'login_qualquer',   70.00, '2026-12-10', '${REC}'),  -- órfã sem divisão
      ('${E}', null,      'Pagueplay_play1',  33.00, '2026-12-10', '${PLAY}'), -- recebedor, outro carimbo
      ('${E}', null,      'Pagueplay_play1',  40.00, '2026-11-30', '${REC}');  -- outro mês
    insert into public.analitico_recebimentos (empresa_id, operador_id, operador_usuario, valor_recebido, data_pagamento, setor_id, tipo_comissao) values
      ('${E}', '${OPER}', 'oper', 25.00, '2026-12-10', '${REC}', 'Extra');
  `);
  await db.exec(MIGRATION);
});

afterAll(async () => { await db?.close(); });

describe('fn_analitico_dashboard_mes_json — tipo_comissao (20261217120000)', () => {
  it('separa Extra de Integral sem mudar o total', async () => {
    await comoUsuario(1, false, [REC]);
    const g = await painel();
    const porTipo = (t: string) => g.filter(x => x.tipo_comissao === t).reduce((s, x) => s + Number(x.total), 0);
    expect(porTipo('Integral')).toBe(100);
    expect(porTipo('Extra')).toBe(25);
    expect(soma(g)).toBe(125);
  });
});

describe('fn_analitico_dashboard_mes_json — órfãs da divisão para o líder (20261217120000)', () => {
  it('«todas as equipes» traz a linha sem conta do recebedor da divisão, só dele e só no setor', async () => {
    await comoUsuario(1, true, [REC]);
    const g = await painel();
    expect(orfas(g)).toEqual(['pagueplay_play1']);
    expect(soma(g)).toBe(375.5);
  });

  it('setor do líder sem divisão: nenhuma órfã, nem a do recebedor carimbada nele', async () => {
    // A equipe dos dublês é do Receptivo: neste setor não há pessoa a somar.
    await comoUsuario(1, true, [PLAY]);
    const g = await painel();
    expect(orfas(g)).toEqual([]);
    expect(soma(g)).toBe(0);
  });

  it('«só a minha»: igual a antes, sem órfã', async () => {
    await comoUsuario(1, false, [REC]);
    const g = await painel();
    expect(orfas(g)).toEqual([]);
    expect(soma(g)).toBe(125);
  });

  it('escopo de setor: igual a antes, todas as órfãs carimbadas no setor', async () => {
    await comoUsuario(2, false, [REC]);
    const g = await painel();
    expect(orfas(g)).toEqual(['login_qualquer', 'pagueplay_play1']);
    expect(soma(g)).toBe(445.5);
  });
});
