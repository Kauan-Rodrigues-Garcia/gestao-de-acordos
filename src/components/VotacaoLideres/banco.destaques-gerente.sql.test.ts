// @vitest-environment node
/**
 * banco.destaques-gerente.sql.test.ts — a migration 20261216140000 (o gerente
 * do setor administra os Destaques) num Postgres de verdade (PGlite, LOCAL —
 * não é o banco de produção), por cima das migrations da votação.
 *
 * O que importa provar (pedido de 16/12/2026): o gerente do setor acompanha
 * com a parcial ao vivo (20261216150000) — nunca em quem cada um votou —, encerra, reabre, decide e TROCA qualquer categoria e
 * libera — só nos destaques do setor dele. Em quem cada um votou continua só
 * com o super_admin, e na liderança nada muda.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const ADMIN  = '00000000-0000-4000-8000-0000000000a1';
const DIR    = '00000000-0000-4000-8000-0000000000d1';
const G      = '00000000-0000-4000-8000-0000000000b1'; // gerente do Play 5 (cadastro)
const GCLONE = '00000000-0000-4000-8000-0000000000b2'; // gerente de outro setor, em equipe do Play 5
const GFORA  = '00000000-0000-4000-8000-0000000000b3'; // gerente de outro setor
const GOFF   = '00000000-0000-4000-8000-0000000000b4'; // gerente do Play 5, inativo
const L1     = '00000000-0000-4000-8000-0000000000c1';
const O1     = '00000000-0000-4000-8000-0000000000e1';
const O2     = '00000000-0000-4000-8000-0000000000e2';
const O3     = '00000000-0000-4000-8000-0000000000e3';
const SETOR  = '00000000-0000-4000-8000-0000000000f1';
const OUTRO  = '00000000-0000-4000-8000-0000000000f2';
const EQUIPE = '00000000-0000-4000-8000-0000000000f3';

const ler = (n: string) => readFileSync(resolve(__dirname, `../../../supabase/migrations/${n}`), 'utf8');
const P5 = Array.from({ length: 5 }, (_, i) => ({ id: `q${i + 1}`, emoji: '⭐', texto: `Categoria ${i + 1}?` }));
const P15 = Array.from({ length: 15 }, (_, i) => ({ id: `l${i + 1}`, emoji: '⭐', texto: `Pergunta ${i + 1}?` }));
const GENTE = [G, L1, O1, O2, O3];

let db: PGlite;

async function como<T>(uid: string, sql: string, params: unknown[] = []): Promise<T> {
  await db.query("select set_config('teste.uid', $1, false)", [uid]);
  await db.query("select set_config('teste.super', $1, false)", [uid === ADMIN ? 'sim' : '']);
  const r = await db.query<{ v: T }>(sql, params);
  return r.rows[0]?.v as T;
}
const gravar = (dados: Record<string, unknown> = {}) =>
  como<string>(ADMIN, 'select public.fn_votacao_lideranca_gravar(null, $1::jsonb) v', [JSON.stringify({
    titulo: 'Destaques de 2026 · Play 5', produto: 'cobranca', tipo: 'destaques', setor_ids: [SETOR], equipe_ids: [],
    cargos: [], cargos_eleitores: [], perguntas: P5, participantes: GENTE, eleitores: null,
    um_por_candidato: false, um_titulo: true, ...dados,
  })]);
const mudar = (id: string, acao: string, uid = ADMIN) => como(uid, 'select public.fn_votacao_lideranca_mudar($1, $2) v', [id, acao]);
const votar = (uid: string, id: string, votos: Record<string, string>) =>
  como(uid, 'select public.fn_votacao_lideranca_votar($1, $2::jsonb, null) v', [id, JSON.stringify(votos)]);
const tudo = (quem: string, ps = P5) => Object.fromEntries(ps.map(p => [p.id, quem]));
const apuracao = (id: string, uid: string) =>
  como<{ contagem: unknown; envios: Array<{ eleitor_id: string }> | null }>(uid, 'select public.fn_votacao_lideranca_apuracao($1) v', [id]);
const listar = (uid: string) => como<Array<{ id: string }>>(uid, 'select public.fn_votacao_lideranca_listar() v');
const desempatar = (id: string, pergunta: string, quem: string, uid = G) =>
  como(uid, 'select public.fn_votacao_lideranca_desempatar($1, $2, $3) v', [id, pergunta, quem]);
const liberar = (id: string, uid = G) => como(uid, 'select public.fn_votacao_lideranca_liberar($1) v', [id]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    create table public.setores (id uuid primary key, nome text);
    insert into public.setores values ('${SETOR}', 'Play 5'), ('${OUTRO}', 'Play 1');
    create table public.equipes (id uuid primary key, nome text, setor_id uuid);
    insert into public.equipes values ('${EQUIPE}', 'Equipe do Play 5', '${SETOR}');
    create table public.equipe_membros (pessoa_id uuid, equipe_id uuid, papel text);
    insert into public.equipe_membros values ('${GCLONE}', '${EQUIPE}', 'clone');
    create table public.perfis (id uuid primary key, nome text, foto_url text, setor_id uuid, perfil text, ativo boolean, equipe_id uuid);
    insert into public.perfis values
      ('${ADMIN}', 'Kauan', null, null, 'super_admin', true, null),
      ('${DIR}', 'Diretor', null, null, 'diretoria', true, null),
      ('${G}', 'Gerente', null, '${SETOR}', 'gerencia', true, null),
      ('${GCLONE}', 'Gerente Clone', null, '${OUTRO}', 'gerencia', true, null),
      ('${GFORA}', 'Gerente Fora', null, '${OUTRO}', 'gerencia', true, null),
      ('${GOFF}', 'Gerente Off', null, '${SETOR}', 'gerencia', false, null),
      ('${L1}', 'Lia', null, '${SETOR}', 'lider', true, null),
      ('${O1}', 'Olga', null, '${SETOR}', 'operador', true, null), ('${O2}', 'Oto', null, '${SETOR}', 'operador', true, null),
      ('${O3}', 'Otávio', null, '${SETOR}', 'operador', true, null);
    create function public.fn_user_is_super_admin() returns boolean language sql stable
      as $$ select current_setting('teste.super', true) = 'sim' $$;
    -- O mesmo corpo de 20261002220000.
    create function public.fn_setores_do_operador(p_operador uuid) returns setof uuid language sql stable
      as $$ select p.setor_id from public.perfis p where p.id = p_operador and p.setor_id is not null
            union
            select e.setor_id from public.equipe_membros m join public.equipes e on e.id = m.equipe_id
             where m.pessoa_id = p_operador and m.papel in ('clone', 'lider') $$;
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);
  `);
  for (const m of [
    '20261104230000_votacao_lideranca.sql', '20261110150000_votacao_decisao_repetidos.sql',
    '20261111190000_votacao_escolha_livre_diretoria.sql', '20261112160000_votacao_gerentes_e_guardar.sql',
    '20261112180000_votacao_gerentes_perfil.sql', '20261112235500_votacao_gerentes_nao_votam.sql',
    '20261215160000_votacao_destaques.sql',
  ]) await db.exec(ler(m));
  for (const m of ['20261216140000_votacao_destaques_gerente_administra.sql', '20261216150000_votacao_destaques_parcial_ao_vivo.sql']) {
    const nova = ler(m);
    await db.exec(nova);
    await db.exec(nova); // reexecutável
  }
});

beforeEach(async () => { await db.exec('delete from public.votacao_lideranca;'); });
afterAll(async () => { await db.close(); });

describe('Destaques: o gerente do setor administra', () => {
  it('lista só os destaques do setor dele; operador e gerente inativo não listam', async () => {
    const lid = await gravar({ tipo: 'lideranca', perguntas: P15, um_por_candidato: true });
    const id = await gravar();
    const outro = await gravar({ titulo: 'Destaques Play 1', setor_ids: [OUTRO] });
    expect((await listar(G)).map(v => v.id)).toEqual([id]);
    expect((await listar(GCLONE)).map(v => v.id).sort()).toEqual([id, outro].sort());
    expect((await listar(GFORA)).map(v => v.id)).toEqual([outro]);
    expect((await listar(DIR)).map(v => v.id).sort()).toEqual([lid, id, outro].sort());
    await expect(listar(O1)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(listar(GOFF)).rejects.toThrow(/NAO_AUTORIZADO/);
  });

  it('aberta: acompanha quem votou e a parcial ao vivo, sem saber em quem cada um votou', async () => {
    const id = await gravar();
    await mudar(id, 'abrir');
    await votar(O1, id, tudo(O2));
    const a = await apuracao(id, G);
    // A parcial: só quantos votos cada pessoa tem, sem o eleitor.
    expect(a.contagem).toEqual(expect.arrayContaining([{ pergunta_id: 'q1', candidato_id: O2, votos: 1 }]));
    expect(JSON.stringify(a.contagem)).not.toContain(O1);
    expect(a.envios?.map(e => e.eleitor_id)).toEqual([O1]);
    await expect(apuracao(id, GFORA)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(apuracao(id, GOFF)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(apuracao(id, O1)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(como(G, 'select public.fn_votacao_lideranca_registro($1) v', [id])).rejects.toThrow(/NAO_AUTORIZADO/);
    // O gerente também vota (concorre e vota, como todo o setor).
    await votar(G, id, tudo(O3));
  });

  it('encerra, reabre, decide, troca qualquer categoria e libera; não cancela nem guarda', async () => {
    const id = await gravar();
    await expect(mudar(id, 'abrir', G)).rejects.toThrow(/NAO_AUTORIZADO/);
    await mudar(id, 'abrir');
    await votar(O1, id, tudo(O2));
    await votar(O3, id, tudo(O2));
    await votar(L1, id, { ...tudo(O3), q5: O3 });
    await votar(O2, id, { ...tudo(O1), q5: O3 });
    await expect(mudar(id, 'encerrar', GFORA)).rejects.toThrow(/NAO_AUTORIZADO/);
    await mudar(id, 'encerrar', G);
    await mudar(id, 'reabrir', G);
    await mudar(id, 'encerrar', G);
    await expect(mudar(id, 'cancelar', G)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(mudar(id, 'guardar', G)).rejects.toThrow(/NAO_AUTORIZADO/);
    // Encerrada: a contagem aparece para decidir.
    expect((await apuracao(id, G)).contagem).not.toBeNull();
    await expect(desempatar(id, 'q1', O1, GFORA)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(liberar(id)).rejects.toThrow(/Falta decidir/);
    await desempatar(id, 'q2', O3);
    await desempatar(id, 'q3', L1);
    await desempatar(id, 'q4', O1);
    await desempatar(id, 'q5', O3);
    await liberar(id);
    expect(await como<string>(ADMIN, 'select estado v from public.votacao_lideranca where id = $1', [id])).toBe('liberada');
  });

  it('troca o vencedor de uma categoria sem empate (motivo «troca»)', async () => {
    const id = await gravar();
    await mudar(id, 'abrir');
    // q1 tem vencedor claro (O2); q4 e q5 repetem L1 e ficam pendentes.
    await votar(O1, id, { q1: O2, q2: O3, q3: G, q4: L1, q5: L1 });
    await mudar(id, 'encerrar', G);
    await desempatar(id, 'q1', O1);
    expect(await como<string>(ADMIN,
      "select motivo v from public.votacao_lideranca_desempates where votacao_id = $1 and pergunta_id = 'q1'", [id])).toBe('troca');
  });

  it('na liderança nada muda: gerente não administra e ninguém troca categoria sem pendência', async () => {
    const lid = await gravar({ tipo: 'lideranca', perguntas: P15, um_por_candidato: false, um_titulo: false });
    await mudar(lid, 'abrir');
    await expect(apuracao(lid, G)).rejects.toThrow(/NAO_AUTORIZADO/);
    expect((await apuracao(lid, DIR)).contagem).toBeNull(); // aberta: a diretoria segue sem a parcial
    await expect(mudar(lid, 'encerrar', G)).rejects.toThrow(/NAO_AUTORIZADO/);
    await votar(O1, lid, tudo(O2, P15));
    await mudar(lid, 'encerrar', DIR);
    await expect(desempatar(lid, 'l1', O3, DIR)).rejects.toThrow(/já tem vencedor/);
    await expect(liberar(lid)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(mudar(lid, 'reabrir', DIR)).rejects.toThrow(/NAO_AUTORIZADO/);
  });
});
