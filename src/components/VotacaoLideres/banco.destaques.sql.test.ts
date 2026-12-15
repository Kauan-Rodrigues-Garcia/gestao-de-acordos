// @vitest-environment node
/**
 * banco.destaques.sql.test.ts — a migration 20261215160000 (Destaques do Ano)
 * num Postgres de verdade (PGlite, LOCAL — não é o banco de produção), por
 * cima das migrations da votação.
 *
 * O que importa provar (pedido de 15/12/2026, Play 5): o setor vota entre si
 * (operador e liderança juntos), a mesma pessoa pode ser escolhida em várias
 * categorias, ninguém vota em si mesmo, cada pessoa leva UM título (a
 * diretoria decide empate e repetido), e uma votação da liderança aberta não
 * trava a dos destaques.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const ADMIN = '00000000-0000-4000-8000-0000000000a1';
const DIR   = '00000000-0000-4000-8000-0000000000d1';
const L1    = '00000000-0000-4000-8000-0000000000c1';
const O1    = '00000000-0000-4000-8000-0000000000e1';
const O2    = '00000000-0000-4000-8000-0000000000e2';
const O3    = '00000000-0000-4000-8000-0000000000e3';
const FORA  = '00000000-0000-4000-8000-0000000000e9';
const SETOR = '00000000-0000-4000-8000-0000000000f1';

const ler = (n: string) => readFileSync(resolve(__dirname, `../../../supabase/migrations/${n}`), 'utf8');
const P5 = Array.from({ length: 5 }, (_, i) => ({ id: `q${i + 1}`, emoji: '⭐', texto: `Categoria ${i + 1}?` }));
const P15 = Array.from({ length: 15 }, (_, i) => ({ id: `l${i + 1}`, emoji: '⭐', texto: `Pergunta ${i + 1}?` }));
const GENTE = [L1, O1, O2, O3];

let db: PGlite;

async function como<T>(uid: string, sql: string, params: unknown[] = []): Promise<T> {
  await db.query("select set_config('teste.uid', $1, false)", [uid]);
  await db.query("select set_config('teste.super', $1, false)", [uid === ADMIN ? 'sim' : '']);
  const r = await db.query<{ v: T }>(sql, params);
  return r.rows[0]?.v as T;
}
const gravar = (dados: Record<string, unknown>, uid = ADMIN) =>
  como<string>(uid, 'select public.fn_votacao_lideranca_gravar(null, $1::jsonb) v', [JSON.stringify({
    titulo: 'Destaques de 2026 · Play 5', produto: 'cobranca', tipo: 'destaques', setor_ids: [SETOR], equipe_ids: [],
    cargos: [], cargos_eleitores: [], perguntas: P5, participantes: GENTE, eleitores: [FORA],
    um_por_candidato: false, um_titulo: true, ...dados,
  })]);
const mudar = (id: string, acao: string, uid = ADMIN) => como(uid, 'select public.fn_votacao_lideranca_mudar($1, $2) v', [id, acao]);
const votar = (uid: string, id: string, votos: Record<string, string>) =>
  como(uid, 'select public.fn_votacao_lideranca_votar($1, $2::jsonb, null) v', [id, JSON.stringify(votos)]);
const tudo = (quem: string, ps = P5) => Object.fromEntries(ps.map(p => [p.id, quem]));
const liberar = (id: string) => como(DIR, 'select public.fn_votacao_lideranca_liberar($1) v', [id]);
const desempatar = (id: string, pergunta: string, quem: string) =>
  como(DIR, 'select public.fn_votacao_lideranca_desempatar($1, $2, $3) v', [id, pergunta, quem]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    create table public.setores (id uuid primary key, nome text);
    insert into public.setores values ('${SETOR}', 'Play 5');
    create table public.equipes (id uuid primary key, nome text, setor_id uuid);
    create table public.perfis (id uuid primary key, nome text, foto_url text, setor_id uuid, perfil text, ativo boolean, equipe_id uuid);
    insert into public.perfis values
      ('${ADMIN}', 'Kauan', null, null, 'super_admin', true, null),
      ('${DIR}', 'Cleber', null, null, 'diretoria', true, null),
      ('${L1}', 'Lia', null, '${SETOR}', 'lider', true, null),
      ('${O1}', 'Olga', null, '${SETOR}', 'operador', true, null), ('${O2}', 'Oto', null, '${SETOR}', 'operador', true, null),
      ('${O3}', 'Otávio', null, '${SETOR}', 'operador', true, null),
      ('${FORA}', 'Fred', null, null, 'operador', true, null);
    create function public.fn_user_is_super_admin() returns boolean language sql stable
      as $$ select current_setting('teste.super', true) = 'sim' $$;
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);
  `);
  for (const m of [
    '20261104230000_votacao_lideranca.sql', '20261110150000_votacao_decisao_repetidos.sql',
    '20261111190000_votacao_escolha_livre_diretoria.sql', '20261112160000_votacao_gerentes_e_guardar.sql',
    '20261112180000_votacao_gerentes_perfil.sql', '20261112235500_votacao_gerentes_nao_votam.sql',
  ]) await db.exec(ler(m));
  const nova = ler('20261215160000_votacao_destaques.sql');
  await db.exec(nova);
  await db.exec(nova); // reexecutável
});

beforeEach(async () => { await db.exec('delete from public.votacao_lideranca;'); });
afterAll(async () => { await db.close(); });

describe('Destaques do Ano', () => {
  it('só o super_admin grava; mínimo de 5 categorias e 3 pessoas; os eleitores são os participantes', async () => {
    await expect(gravar({}, DIR)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(gravar({ perguntas: P5.slice(0, 4) })).rejects.toThrow(/mínimo é 5/);
    await expect(gravar({ participantes: [O1, O2] })).rejects.toThrow(/3 participantes/);
    const id = await gravar({});
    const v = await como<{ tipo: string; eleitores: string[] | null; um_por_candidato: boolean; um_titulo: boolean }>(
      ADMIN, 'select to_jsonb(v) v from public.votacao_lideranca v where id = $1', [id]);
    // O «eleitores» mandado é ignorado: no destaques quem vota é quem concorre.
    expect(v).toMatchObject({ tipo: 'destaques', eleitores: null, um_por_candidato: false, um_titulo: true });
  });

  it('a liderança do setor vota junto; a mesma pessoa em todas; ninguém em si mesmo', async () => {
    const id = await gravar({});
    await mudar(id, 'abrir');
    for (const quem of GENTE) {
      const minha = await como<Array<{ votacao: { tipo: string } }>>(quem, 'select public.fn_votacao_lideranca_minha() v');
      expect(minha.map(m => m.votacao.tipo)).toEqual(['destaques']);
    }
    expect(await como<unknown[]>(FORA, 'select public.fn_votacao_lideranca_minha() v')).toEqual([]);
    await expect(votar(FORA, id, tudo(O1))).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(votar(O1, id, tudo(O1))).rejects.toThrow(/si mesmo/);
    await expect(votar(O1, id, { q1: O2 })).rejects.toThrow(/faltam 4/);
    await votar(O1, id, tudo(O2));
    await votar(L1, id, { ...tudo(O2), q5: O3 });
    await expect(votar(O1, id, tudo(O3))).rejects.toThrow(/já enviou/);
  });

  it('cada pessoa leva um título: o repetido e o empate esperam a diretoria; depois todos veem', async () => {
    const id = await gravar({});
    await mudar(id, 'abrir');
    // O2 em 1º em todas; q5 empata O2 × O3.
    await votar(O1, id, tudo(O2));
    await votar(O3, id, tudo(O2));
    await votar(L1, id, { ...tudo(O3), q5: O3 });
    await votar(O2, id, { ...tudo(O1), q5: O3 });
    await mudar(id, 'encerrar', DIR);
    await expect(liberar(id)).rejects.toThrow(/Falta decidir/);
    // A diretoria espalha os títulos: q1 fica com O2, as outras com quem veio atrás.
    await desempatar(id, 'q2', O3);
    await desempatar(id, 'q3', L1);
    await desempatar(id, 'q4', O1);
    await expect(liberar(id)).rejects.toThrow(/Falta decidir/); // q5 empatada (e q1 repete o O2 da q5)
    // 5 categorias e 4 pessoas: alguém leva duas, por escolha da diretoria.
    await desempatar(id, 'q5', O3);
    await liberar(id);
    for (const quem of GENTE) {
      expect((await como<Array<{ id: string; tipo: string }>>(quem, 'select public.fn_votacao_lideranca_meus_resultados() v'))
        .map(m => [m.id, m.tipo])).toEqual([[id, 'destaques']]);
    }
    await expect(como(FORA, 'select public.fn_votacao_lideranca_resultado($1) v', [id])).rejects.toThrow(/não liberado/);
  });

  it('uma votação da liderança aberta não trava a dos destaques (e vice-versa)', async () => {
    const lid = await gravar({ tipo: 'lideranca', perguntas: P15, um_por_candidato: true });
    await mudar(lid, 'abrir');
    const id = await gravar({});
    await mudar(id, 'abrir');
    const outro = await gravar({ titulo: 'Outro setor' });
    await expect(mudar(outro, 'abrir')).rejects.toThrow(/deste tipo aberta/);
  });

  it('as votações que já existiam continuam aceitas pela trava do tipo', async () => {
    await expect(gravar({ tipo: 'gerentes', perguntas: P5.slice(0, 3), participantes: [O1, O2], eleitores: [FORA] })).resolves.toBeTruthy();
    await expect(gravar({ tipo: 'outro' })).rejects.toThrow(/Tipo/);
  });
});
