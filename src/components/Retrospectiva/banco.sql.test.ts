// @vitest-environment node
/**
 * banco.sql.test.ts — a migration da retrospectiva (20261218150000) num
 * Postgres de verdade (PGlite, LOCAL — não é o banco de produção).
 *
 * Prova: só o super_admin organiza; a ordem é enviar → carregar → lançar; quem
 * é do público carrega sem ver nada e só vê na hora; o setor alternativo entra
 * pelo clone; recolher e trocar o vídeo; a migration roda duas vezes.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MinhaRetro, PainelRetro } from './banco';

const id = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const ADMIN = id('a1'), ANA = id('c1'), BRUNO = id('c2'), CLONE = id('c3'), SAIU = id('f2'), ROBO = id('f3');
const PLAY1 = id('e1'), PLAY2 = id('e2'), DIGITAL = id('e3');
const V1 = id('01'), V2 = id('02');
const SQL = readFileSync(resolve(__dirname, '../../../supabase/migrations/20261218150000_retrospectiva_2026.sql'), 'utf8');

let db: PGlite;
async function como<T>(uid: string, sql: string, params: unknown[] = []): Promise<T> {
  await db.query("select set_config('teste.uid', $1, false)", [uid]);
  const r = await db.query<{ v: T }>(sql, params);
  return r.rows[0]?.v as T;
}
const video = (versao = V1, uid = ADMIN, partes = 3) => como(uid, "select public.fn_retro_video($1, 'retro.mp4', $2, 10, 4, 184) v", [versao, partes]);
const carregar = (sim = true, setores: string[] | null = null, uid = ADMIN) => como(uid, 'select public.fn_retro_carregar($1, 30, $2) v', [sim, setores]);
const lancar = (sim = true, quando: string | null = null, uid = ADMIN) => como(uid, 'select public.fn_retro_liberar($1, $2) v', [sim, quando]);
const minha = (uid: string) => como<MinhaRetro>(uid, 'select public.fn_retro_minha() v');
const carga = (uid: string, partes: number, erro: string | null = null, versao = V1) => como(uid, 'select public.fn_retro_carga($1, $2, $3) v', [versao, partes, erro]);
const painel = (uid = ADMIN) => como<PainelRetro>(uid, 'select public.fn_retro_painel() v');
const emMinutos = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    create table public.setores (id uuid primary key, nome text);
    insert into public.setores values ('${PLAY1}', 'Play 1'), ('${PLAY2}', 'Play 2'), ('${DIGITAL}', 'Marília Digital');
    create table public.perfis (id uuid primary key, nome text, setor_id uuid, ativo boolean, arquivado boolean, robo boolean, situacao text);
    insert into public.perfis values
      ('${ADMIN}', 'Admin', null, true, false, false, 'ativo'), ('${ANA}', 'Ana', '${PLAY1}', true, false, false, 'ativo'),
      ('${BRUNO}', 'Bruno', '${PLAY2}', true, false, false, 'ativo'), ('${CLONE}', 'Carla', '${PLAY2}', true, false, false, 'ativo'),
      ('${SAIU}', 'Saiu', '${PLAY1}', true, false, false, 'desligado'), ('${ROBO}', 'Robô', '${PLAY1}', true, false, true, 'ativo');
    create function public.fn_setores_do_operador(p uuid) returns setof uuid language sql stable as $$
      select setor_id from public.perfis where id = p and setor_id is not null
      union select '${DIGITAL}'::uuid where p = '${CLONE}' $$;
    create function public.fn_user_is_super_admin() returns boolean language sql stable
      as $$ select auth.uid() = '${ADMIN}' $$;
  `);
  await db.exec(SQL);
  await db.exec(SQL); // reexecutável
});
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec(`delete from public.retro_carga; delete from public.retro_vistas; delete from public.retro_respostas;
    update public.retro_config set versao = null, carregar_desde = null, setores = null, liberado_em = null;`);
});

describe('retrospectiva (migration 20261218150000)', () => {
  it('só o super_admin envia, carrega, lança e vê o painel', async () => {
    for (const f of [() => video(V1, ANA), () => carregar(true, null, ANA), () => lancar(true, null, ANA), () => painel(ANA)]) {
      await expect(f()).rejects.toThrow(/NAO_AUTORIZADO/);
    }
  });

  it('a ordem é enviar, carregar e lançar', async () => {
    await expect(carregar()).rejects.toThrow(/Envie o vídeo primeiro/);
    await expect(video(V1, ADMIN, 2)).rejects.toThrow(/incompleto/);
    await video();
    await expect(lancar()).rejects.toThrow(/antes de lançar/);
    expect(await minha(ANA)).toEqual({ ativo: false, para_mim: false });
    await carregar();
    await lancar();
    expect(await minha(ANA)).toMatchObject({ ativo: true, para_mim: true, video: { versao: V1, partes: 3, bytes: 10 } });
  });

  it('carregando: recebe o vídeo, mas não vê nem responde até a hora', async () => {
    await video(); await carregar();
    expect(await minha(ANA)).toMatchObject({ para_mim: true, liberado_em: null });
    await expect(como(ANA, 'select public.fn_retro_vi(true) v')).rejects.toThrow(/NAO_AUTORIZADO/);
    await lancar(true, emMinutos(20));
    await expect(como(ANA, "select public.fn_retro_responder('oi') v")).rejects.toThrow(/NAO_AUTORIZADO/);
    await lancar();
    await como(ANA, 'select public.fn_retro_vi(false) v');
    await como(ANA, 'select public.fn_retro_vi(true) v');
    await como(ANA, "select public.fn_retro_responder('  Copa  ') v");
    expect(await minha(ANA)).toMatchObject({ vista: { vezes: 1, ate_o_fim: true }, resposta: { texto: 'Copa' } });
    expect(await painel()).toMatchObject({ abriram: 1, ate_o_fim: 1, respostas: [{ nome: 'Ana', texto: 'Copa' }] });
  });

  it('o painel conta quem já tem o vídeo, quem falta e quem deu erro', async () => {
    await video(); await carregar();
    await carga(ANA, 99); await carga(BRUNO, 1); await carga(CLONE, 1, 'sem_espaco');
    await carga(ANA, 3, null, V2); // outra versão: ignora
    await carga(SAIU, 3);          // fora do público: ignora
    const p = await painel();
    expect(p).toMatchObject({ publico: 4, prontos: 1, carregando: 1, com_erro: 1 });
    expect(p.faltam.map(f => [f.nome, f.partes, f.erro])).toEqual([['Bruno', 1, null], ['Carla', 1, 'sem_espaco'], ['Admin', null, null]]);
  });

  it('por setor: cadastro e clone; trocar o público não recomeça a janela', async () => {
    await video(); await carregar();
    const antes = (await painel()).carregar_desde;
    await carregar(true, [DIGITAL]);
    expect((await painel()).carregar_desde).toBe(antes);
    expect(await minha(CLONE)).toMatchObject({ para_mim: true });
    expect(await minha(BRUNO)).toEqual({ ativo: true, para_mim: false });
    expect((await painel()).publico).toBe(1);
    await expect(carregar(true, [])).rejects.toThrow(/pelo menos um setor/);
  });

  it('lançada: não troca o vídeo nem para o carregamento; recolhida, sim, e a carga zera', async () => {
    await video(); await carregar(); await carga(ANA, 3); await lancar();
    await expect(video(V2)).rejects.toThrow(/Recolha/);
    await expect(carregar(false)).rejects.toThrow(/Recolha/);
    await lancar(false);
    expect(await minha(ANA)).toMatchObject({ para_mim: true, liberado_em: null });
    await video(V2);
    expect(await painel()).toMatchObject({ carregar_desde: null, prontos: 0, video: { versao: V2 } });
  });
});
