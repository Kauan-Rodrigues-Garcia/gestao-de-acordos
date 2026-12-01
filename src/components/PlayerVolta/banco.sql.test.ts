// @vitest-environment node
/**
 * banco.sql.test.ts — a migration do «player vai voltar» (20261130163000) num
 * Postgres de verdade (PGlite, LOCAL — não é o banco de produção).
 *
 * Prova: nasce recolhido; só líder e gerência ativos recebem; a resposta só
 * entra com 3 a 5 músicas de verdade e diferentes; uma por
 * pessoa, e a devolvida pode ser refeita; só o super_admin organiza.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const id = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const ADMIN = id('a1'), LIDER = id('b1'), GERENTE = id('b2'), OPERADOR = id('c1'), ELITE = id('c2'), SAIU = id('d1'), ROBO = id('d2');
const MARILIA = id('b3'), CLONE = id('b4');
const PLAY1 = id('e1'), PLAY5 = id('e2'), DIGITAL = id('e3'), VELHO = id('e4');
const SQL = readFileSync(resolve(__dirname, '../../../supabase/migrations/20261130163000_player_volta_musicas.sql'), 'utf8');

let db: PGlite;
async function como<T>(uid: string, sql: string, params: unknown[] = []): Promise<T> {
  await db.query("select set_config('teste.uid', $1, false)", [uid]);
  await db.query("select set_config('teste.super', $1, false)", [uid === ADMIN ? 'sim' : '']);
  const r = await db.query<{ v: T }>(sql, params);
  return r.rows[0]?.v as T;
}
const musica = (n: number, extra: Record<string, unknown> = {}) => ({
  titulo: `Música ${n}`, artista: 'Artista', link: `https://www.youtube.com/watch?v=video${n}`, capa: 'https://i.ytimg.com/vi/a/mqdefault.jpg',
  origem: 'busca', ...extra,
});
const TRES = [musica(1), musica(2), musica(3)];
type Card = { resposta: { musicas: Array<Record<string, unknown>>; devolvida_em: string | null; motivo: string | null } | null } | null;
const minha = (uid: string) => como<Card>(uid, 'select public.fn_player_musicas_minha() v');
const enviar = (uid: string, l: unknown) => como(uid, 'select public.fn_player_musicas_enviar($1::jsonb) v', [JSON.stringify(l)]);
const liberar = (sim: boolean, uid = ADMIN, setores: string[] = [PLAY1], semSetor = true) =>
  como(uid, 'select public.fn_player_musicas_liberar($1, $2::uuid[], $3) v', [sim, setores, semSetor]);
const devolver = (p: string, uid = ADMIN) => como(uid, 'select public.fn_player_musicas_devolver($1, $2) v', [p, 'Não existe']);
type Teste = { id: string; musicas: Array<{ titulo: string }>; devolvida_em: string | null; motivo: string | null };
type Painel = { liberado_em: string | null; teste: Teste | null; pessoas: Array<{ id: string; musicas: unknown[]; setores: string[] }>;
  setores: Array<{ id: string; nome: string; cidade: string | null }>; setores_marcados: string[]; sem_setor: boolean };
const painel = (uid = ADMIN) => como<Painel>(uid, 'select public.fn_player_musicas_painel() v');

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    create table public.rh_celulas (id uuid primary key, nome text);
    create table public.setores (id uuid primary key, nome text, cidade_id uuid, excluido_em timestamptz);
    create table public.equipes (id uuid primary key, setor_id uuid);
    create table public.equipe_membros (equipe_id uuid, pessoa_id uuid, papel text);
    insert into public.rh_celulas values ('${id('f1')}', 'Birigui'), ('${id('f2')}', 'Marília');
    insert into public.setores values ('${PLAY1}', 'Play 1', '${id('f1')}', null), ('${PLAY5}', 'Play 5', '${id('f2')}', null),
      ('${DIGITAL}', 'Marília Digital', '${id('f2')}', null), ('${VELHO}', 'Velho', null, now());
    insert into public.equipes values ('${id('91')}', '${DIGITAL}');
    insert into public.equipe_membros values ('${id('91')}', '${CLONE}', 'clone');
    create table public.perfis (id uuid primary key, nome text, setor_id uuid, perfil text, ativo boolean, arquivado boolean, situacao text, robo boolean);
    insert into public.perfis values
      ('${ADMIN}', 'Admin', null, 'super_admin', true, false, null, false),
      ('${LIDER}', 'Ana', '${PLAY1}', 'lider', true, false, 'ativo', false), ('${GERENTE}', 'Bruno', '${VELHO}', 'gerencia', true, null, null, null),
      ('${MARILIA}', 'Mara', '${PLAY5}', 'lider', true, false, null, false), ('${CLONE}', 'Nina', '${PLAY5}', 'lider', true, false, null, false),
      ('${OPERADOR}', 'Caio', null, 'operador', true, false, null, false), ('${ELITE}', 'Duda', null, 'elite', true, false, null, false),
      ('${SAIU}', 'Saiu', null, 'lider', true, false, 'desligado', false), ('${ROBO}', 'Robô', null, 'lider', true, false, null, true);
    create function public.fn_setores_do_operador(p uuid) returns setof uuid language sql stable as $$
      select setor_id from public.perfis where id = p and setor_id is not null
      union select e.setor_id from public.equipe_membros m join public.equipes e on e.id = m.equipe_id where m.pessoa_id = p and m.papel in ('clone','lider') $$;
    create function public.fn_user_is_super_admin() returns boolean language sql stable as $$ select current_setting('teste.super', true) = 'sim' $$;
  `);
  await db.exec(SQL);
  await db.exec(SQL); // reexecutável
});
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec('delete from public.player_musicas_respostas; update public.player_musicas_config set liberado_em = null, setores = default, sem_setor = default');
});

describe('o player vai voltar (migration 20261130163000)', () => {
  it('nasce recolhido: ninguém vê e ninguém envia', async () => {
    expect(await minha(LIDER)).toBeNull();
    await expect(enviar(LIDER, TRES)).rejects.toThrow(/NAO_AUTORIZADO/);
    await liberar(true);
    await liberar(false);
    await expect(enviar(LIDER, TRES)).rejects.toThrow(/não está aberta/);
  });

  it('liberado: só líder e gerência ativos', async () => {
    await liberar(true);
    expect((await minha(LIDER))?.resposta).toBeNull();
    expect(await minha(GERENTE)).not.toBeNull();
    expect(await minha(ADMIN)).toBeNull();
    for (const u of [OPERADOR, ELITE, SAIU, ROBO]) {
      expect(await minha(u)).toBeNull();
      await expect(enviar(u, TRES)).rejects.toThrow(/NAO_AUTORIZADO/);
    }
    expect((await painel()).pessoas.map(p => p.id)).toEqual([LIDER, GERENTE, MARILIA, CLONE]);
    await liberar(false);
    expect(await minha(LIDER)).toBeNull();
  });

  it('só os setores marcados; Marília de fora não vê nem envia', async () => {
    await expect(liberar(true, ADMIN, [], false)).rejects.toThrow(/pelo menos um setor/);
    await expect(liberar(true, ADMIN, [VELHO], false)).rejects.toThrow(/pelo menos um setor/);
    await liberar(true, ADMIN, [PLAY1], false);
    expect(await minha(LIDER)).not.toBeNull();
    for (const u of [MARILIA, CLONE, GERENTE]) {
      expect(await minha(u)).toBeNull();
      await expect(enviar(u, TRES)).rejects.toThrow(/NAO_AUTORIZADO/);
    }
    // Setor alternativo: chega a quem é clone nele; sem setor entra pela opção.
    await liberar(true, ADMIN, [DIGITAL], true);
    expect(await minha(CLONE)).not.toBeNull();
    expect(await minha(GERENTE)).not.toBeNull();
    expect(await minha(MARILIA)).toBeNull();
    expect(await minha(LIDER)).toBeNull();
    const p = await painel();
    expect(p.setores).toEqual([
      { id: DIGITAL, nome: 'Marília Digital', cidade: 'Marília' }, { id: PLAY1, nome: 'Play 1', cidade: 'Birigui' }, { id: PLAY5, nome: 'Play 5', cidade: 'Marília' }]);
    expect(p.setores_marcados).toEqual([DIGITAL]);
    expect(p.sem_setor).toBe(true);
    expect(p.pessoas.find(x => x.id === CLONE)?.setores.sort()).toEqual([PLAY5, DIGITAL].sort());
    // Recolher guarda a escolha.
    await liberar(false, ADMIN, [], false);
    expect((await painel()).setores_marcados).toEqual([DIGITAL]);
  });

  it('a resposta precisa ser válida', async () => {
    await liberar(true);
    await expect(enviar(LIDER, null)).rejects.toThrow(/pelo menos 3/);
    await expect(enviar(LIDER, TRES.slice(0, 2))).rejects.toThrow(/pelo menos 3/);
    await expect(enviar(LIDER, [1, 2, 3, 4, 5, 6].map(n => musica(n)))).rejects.toThrow(/no máximo 5/);
    await expect(enviar(LIDER, [musica(1), musica(2), musica(2)])).rejects.toThrow(/repetidas/);
    await expect(enviar(LIDER, [musica(1), musica(2), musica(3, { link: musica(2).link })])).rejects.toThrow(/repetidas/);
    await expect(enviar(LIDER, [musica(1), musica(2), musica(3, { titulo: '  ' })])).rejects.toThrow(/inválida/);
    await expect(enviar(LIDER, [musica(1), musica(2), musica(3, { link: '' })])).rejects.toThrow(/inválida/);
    await expect(enviar(LIDER, [musica(1), musica(2), musica(3, { link: 'javascript:alert(1)' })])).rejects.toThrow(/inválida/);
    await expect(enviar(LIDER, [musica(1), musica(2), musica(3, { link: 'https://exemplo.com/x' })])).rejects.toThrow(/inválida/);
    await expect(enviar(LIDER, [musica(1), musica(2), 'solta'])).rejects.toThrow(/inválida/);
    expect((await minha(LIDER))?.resposta).toBeNull();
  });

  it('guarda na ordem, só os campos conhecidos, e não aceita a segunda', async () => {
    await liberar(true);
    await enviar(LIDER, [musica(1, { capa: 'https://outro.com/x.jpg', sobra: 1 }), musica(2), musica(3, { origem: 'link', link: 'https://www.youtube.com/watch?v=abcdefghijk' })]);
    const l = (await minha(LIDER))?.resposta?.musicas ?? [];
    expect(l.map(m => m.titulo)).toEqual(['Música 1', 'Música 2', 'Música 3']);
    expect(l[0].capa).toBeNull();
    expect(l[0]).not.toHaveProperty('sobra');
    expect(l[1].capa).toMatch(/ytimg/);
    expect(l[2].origem).toBe('link');
    await expect(enviar(LIDER, TRES)).rejects.toThrow(/já enviou/);
  });

  it('devolvida volta com o motivo e pode ser refeita', async () => {
    await liberar(true);
    await expect(devolver(LIDER)).rejects.toThrow(/não tem resposta/);
    await enviar(LIDER, TRES);
    await devolver(LIDER);
    expect((await minha(LIDER))?.resposta?.motivo).toBe('Não existe');
    await enviar(LIDER, [musica(1), musica(4), musica(5)]);
    const r = (await minha(LIDER))?.resposta;
    expect(r?.devolvida_em).toBeNull();
    expect(r?.musicas[1].titulo).toBe('Música 4');
  });

  it('teste do super_admin: vale recolhido, vem à parte, refaz, devolve e apaga', async () => {
    const apagar = (uid: string) => como(uid, 'select public.fn_player_musicas_apagar_teste() v');
    expect((await painel()).teste).toBeNull();
    await enviar(ADMIN, TRES);
    await enviar(ADMIN, [musica(1), musica(4), musica(5)]);
    let p = await painel();
    expect(p.liberado_em).toBeNull();
    expect(p.teste?.musicas.map(m => m.titulo)).toEqual(['Música 1', 'Música 4', 'Música 5']);
    expect(p.pessoas.map(x => x.id)).toEqual([LIDER, GERENTE, MARILIA, CLONE]);
    await devolver(ADMIN);
    expect((await painel()).teste?.motivo).toBe('Não existe');
    await expect(enviar(ADMIN, TRES.slice(0, 2))).rejects.toThrow(/pelo menos 3/);
    await liberar(true);
    await enviar(LIDER, TRES);
    await expect(apagar(LIDER)).rejects.toThrow(/NAO_AUTORIZADO/);
    await apagar(ADMIN);
    p = await painel();
    expect(p.teste).toBeNull();
    expect((await minha(LIDER))?.resposta).not.toBeNull();
  });

  it('só o super_admin organiza, e ninguém lê as tabelas direto', async () => {
    await expect(liberar(true, LIDER)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(painel(GERENTE)).rejects.toThrow(/NAO_AUTORIZADO/);
    await expect(devolver(LIDER, GERENTE)).rejects.toThrow(/NAO_AUTORIZADO/);
    const r = await db.query<{ a: boolean; b: boolean }>("select has_table_privilege('authenticated', 'public.player_musicas_respostas', 'select') a, has_function_privilege('anon', 'public.fn_player_musicas_enviar(jsonb)', 'execute') b");
    expect(r.rows[0]).toEqual({ a: false, b: false });
  });
});
