/**
 * lab-batalha-banco.ts — o banco de mentira da Batalha Naval.
 *
 * Um Postgres de verdade (PGlite, em memória) com o mínimo de tabelas do
 * sistema e as migrations REAIS por cima (`MIGRATIONS`).
 * Serve ao gestão aberto no localhost (só no `npm run dev`) e ao teste
 * (`batalha.sql.test.ts`): o que roda aqui é o mesmo SQL que vai para produção.
 * Gente, setores e valores inventados. Nada aqui fala com a produção.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const MIGRATIONS = ['20261217160000_modo_tv_batalha_naval.sql', '20261221120000_batalha_tesouro_e_so_na_tv.sql', '20261223110000_batalha_frota_livre.sql'];
export const TOKEN_TV = 'a'.repeat(64);
const id = (grupo: string, n: number) => `00000000-0000-4000-8000-${grupo}${String(n).padStart(12 - grupo.length, '0')}`;
export const EMPRESA = [id('e0', 1), id('e0', 2)];
export const PAINEL = id('fa', 1);

/** [nome, setor, cargo, pele, cabelo, roupa] */
const GENTE: [string, number, string, string, string, string][] = [
  ['Marina Duarte', 1, 'lider', '#f2c29b', '#5b3320', '#e0475b'],
  ['Caio Bernardes', 1, 'operador', '#c98d63', '#20160f', '#2f9be0'],
  ['Letícia Prado', 1, 'operador', '#f5cfae', '#c9822b', '#38b27a'],
  ['Wesley Antunes', 1, 'operador', '#8a5a3c', '#17110d', '#f2a93b'],
  ['Bianca Falcão', 2, 'operador', '#eab58c', '#2b1a12', '#9a63d8'],
  ['Igor Salgado', 2, 'operador', '#f3c8a2', '#7a4a24', '#e0475b'],
  ['Tainá Moreira', 2, 'lider', '#a86d48', '#1c120c', '#22b3b3'],
  ['Rafael Quintas', 11, 'operador', '#d9a077', '#3a241a', '#2f9be0'],
  ['Sofia Lacerda', 3, 'operador', '#f7d5b8', '#e0b050', '#e86aa6'],
  ['Murilo Serpa', 5, 'operador', '#b97d55', '#241811', '#38b27a'],
  ['Jéssica Amaral', 5, 'operador', '#eab58c', '#8c2f2f', '#f2a93b'],
  ['Danilo Peixoto', 6, 'operador', '#7a4d33', '#120d0a', '#2f9be0'],
  ['Helena Vasques', 4, 'gerencia', '#f3c8a2', '#4b4b55', '#3a4a7a'],
  ['Otávio Reis', 4, 'operador', '#f0bf96', '#2b1a12', '#e0475b'],
  ['Priscila Nunes', 4, 'operador', '#9a6543', '#20160f', '#9a63d8'],
  ['Vitor Camargo', 7, 'operador', '#f5cfae', '#6b4020', '#22b3b3'],
  ['Yasmin Torres', 7, 'operador', '#c98d63', '#1c120c', '#e86aa6'],
  ['Gustavo Leme', 8, 'operador', '#eab58c', '#3a241a', '#38b27a'],
  ['Renata Figueira', 9, 'operador', '#f7d5b8', '#a8562a', '#2f9be0'],
  ['Nathan Borges', 10, 'operador', '#8a5a3c', '#17110d', '#f2a93b'],
];
/** Os nomes dos setores são os reais (17/12/2026), para a lista do teste parecer a do sistema; a gente é inventada. */
const SETORES: [string, number][] = [
  ['Play 1', 0], ['Play 2', 0], ['Play 3', 0], ['Cob Cofen', 1], ['Play 5', 0], ['Playmix', 0],
  ['Play Mix Marília', 0], ['Play Night', 0], ['Receptivo', 0], ['Manutenção', 0], ['Jornada Play', 0],
];
export const pessoa = (n: number) => id('ab', n + 1);
const setor = (n: number) => id('5e', n);

/** Carinha de desenho, para o laboratório não usar foto de ninguém. */
function rosto(pele: string, cabelo: string, roupa: string, n: number): string {
  const longo = n % 2 === 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${['#bfe3ff', '#ffe1b8', '#d7f5d0', '#f3d4ff'][n % 4]}"/>`
    + (longo ? `<path d="M26 60c0-34 68-34 68 0v36H26z" fill="${cabelo}" stroke="#1a1430" stroke-width="4"/>` : '')
    + `<path d="M18 124c0-30 84-30 84 0z" fill="${roupa}" stroke="#1a1430" stroke-width="4"/><rect x="50" y="76" width="20" height="20" rx="8" fill="${pele}"/>`
    + `<ellipse cx="60" cy="58" rx="27" ry="31" fill="${pele}" stroke="#1a1430" stroke-width="4"/>`
    + `<path d="M32 52c0-36 56-36 56 0-10-12-18-14-28-14s-18 2-28 14z" fill="${cabelo}" stroke="#1a1430" stroke-width="4" stroke-linejoin="round"/>`
    + `<circle cx="50" cy="60" r="3.6" fill="#1a1430"/><circle cx="70" cy="60" r="3.6" fill="#1a1430"/><path d="M49 72c6 7 16 7 22 0" fill="none" stroke="#1a1430" stroke-width="4" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const LISTA = GENTE.map(([nome, s, cargo, p, c, r], i) => ({
  id: pessoa(i), nome, cargo, setor: SETORES[s - 1][0], foto: i % 7 === 6 ? null : rosto(p, c, r, i),
}));

export async function criarBancoDaBatalha(raiz: string): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema realtime;
    grant usage on schema auth, realtime to anon, authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    create table realtime.messages (topic text, extension text, payload jsonb, event text, private boolean);
    alter table realtime.messages enable row level security;
    create function realtime.topic() returns text language sql stable as $$ select ''::text $$;
    create table realtime.enviados (n serial primary key, topic text, event text, payload jsonb);
    create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql
      as $$ insert into realtime.enviados (topic, event, payload) values (topic, event, payload) $$;

    create table public.empresas (id uuid primary key, nome text, produto text not null default 'cobranca');
    create table public.setores (id uuid primary key, empresa_id uuid, nome text);
    create table public.equipes (id uuid primary key, setor_id uuid, nome text);
    create table public.perfis (id uuid primary key, empresa_id uuid, nome text, foto_url text, perfil text, setor_id uuid, equipe_id uuid,
                                ativo boolean default true, robo boolean default false, arquivado boolean default false, situacao text, manda boolean not null default false);
    create table public.equipe_operadores_clones (operador_id uuid, equipe_id uuid);
    create table public.tv_paineis (id uuid primary key, empresa_id uuid, setor_id uuid, equipe_id uuid, nome text);
    create table public.tv_conexoes (painel_id uuid, segredo_hash text);
    create table public.analitico_recebimentos (id uuid primary key default gen_random_uuid(), operador_id uuid, valor_recebido numeric(12,2), data_pagamento date);
    create function public.fn_tv_alvo_no_meu_alcance(p_setor uuid, p_equipe uuid) returns boolean language sql stable security definer as $$
      select coalesce((select manda or perfil = 'gerencia' or (perfil = 'lider' and setor_id = p_setor) from public.perfis where id = auth.uid()), false) $$;
  `);
  for (const [i, e] of EMPRESA.entries()) await db.query('insert into public.empresas values ($1, $2)', [e, ['BookPlay', 'PaguePlay'][i]]);
  for (const [i, [nome, e]] of SETORES.entries()) await db.query('insert into public.setores values ($1, $2, $3)', [setor(i + 1), EMPRESA[e], nome]);
  for (const [i, [, s]] of GENTE.entries()) {
    const p = LISTA[i];
    await db.query('insert into public.perfis (id, empresa_id, nome, foto_url, perfil, setor_id) values ($1, $2, $3, $4, $5, $6)',
      [p.id, EMPRESA[SETORES[s - 1][1]], p.nome, p.foto, p.cargo, setor(s)]);
  }
  await db.query('insert into public.tv_paineis values ($1, $2, $3, null, $4)', [PAINEL, EMPRESA[0], setor(1), 'TV da sala']);
  await db.query(`insert into public.tv_conexoes values ($1, encode(sha256(convert_to($2, 'UTF8')), 'hex'))`, [PAINEL, TOKEN_TV]);
  const hoje = `(now() at time zone 'America/Sao_Paulo')::date`;
  for (const [n, v] of [[1, 320], [1, 410], [4, 1250], [8, 560], [9, 180], [13, 900.5], [16, 505]] as const) {
    await db.query(`insert into public.analitico_recebimentos (operador_id, valor_recebido, data_pagamento) values ($1, $2, ${hoje})`, [pessoa(n), v]);
  }
  for (const m of MIGRATIONS) await db.exec(readFileSync(resolve(raiz, 'supabase/migrations', m), 'utf8'));
  return db;
}

/** Uma chamada por vez: o papel (`set role`) é da conexão, e o PGlite só tem uma. */
let fila: Promise<unknown> = Promise.resolve();

/** Chama uma função como o PostgREST chamaria: com o papel certo (os grants valem) e o `auth.uid()` da pessoa. */
export async function chamar<T>(db: PGlite, uid: string | null, nome: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!/^fn_(tv_)?batalha[a-z_]*$/.test(nome)) throw new Error(`Função fora do laboratório: ${nome}`);
  const chaves = Object.keys(args);
  if (chaves.some(k => !/^p_[a-z_]+$/.test(k))) throw new Error('Argumento inválido.');
  const vez = fila.then(async () => {
    await db.query(`select set_config('teste.uid', $1, false)`, [uid ?? '']);
    await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`);
    try {
      const r = await db.query<{ v: T }>(`select public.${nome}(${chaves.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as v`, chaves.map(k => args[k]));
      return r.rows[0]?.v;
    } finally {
      await db.exec('reset role');
    }
  });
  fila = vez.catch(() => {});
  return vez;
}

/** O que o `realtime.send` mandou depois de `desde`. Na mesma fila: fora dela, leria com o papel de outra chamada. */
export function sinaisDesde(db: PGlite, desde: number, topicos: string[]) {
  const vez = fila.then(async () => ({
    sinais: (await db.query('select n, topic, event, payload from realtime.enviados where n > $1 and topic = any($2) order by n', [desde, topicos])).rows,
    ate: (await db.query<{ n: number }>('select coalesce(max(n), 0) as n from realtime.enviados')).rows[0].n,
  }));
  fila = vez.catch(() => {});
  return vez;
}

export interface QuemEstaLogado { id: string; nome: string; foto: string | null; cargo: string; setor: string | null }
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Antes de cada chamada do gestão aberto no localhost: quem está logado vira uma
 * pessoa do banco local (que comanda, como no Modo TV), e o painel escolhido
 * passa a existir, com a TV de teste dele já pareada.
 */
export function receber(db: PGlite, eu: QuemEstaLogado | null, painel: string | null): Promise<void> {
  const vez = fila.then(async () => {
    if (eu && UUID.test(eu.id)) {
      const s = eu.setor && await db.query<{ id: string }>('select id from public.setores where nome = $1', [eu.setor]);
      let setorId = s ? s.rows[0]?.id ?? null : null;
      if (eu.setor && !setorId) {
        setorId = (await db.query<{ id: string }>('insert into public.setores values (gen_random_uuid(), $1, $2) returning id', [EMPRESA[0], eu.setor])).rows[0].id;
      }
      await db.query(`insert into public.perfis (id, empresa_id, nome, foto_url, perfil, setor_id, manda) values ($1, $2, $3, $4, $5, $6, $5 <> 'operador')
                      on conflict (id) do update set nome = excluded.nome, foto_url = excluded.foto_url`, [eu.id, EMPRESA[0], eu.nome, eu.foto, eu.cargo, setorId]);
    }
    if (painel && UUID.test(painel)) {
      const novo = await db.query('insert into public.tv_paineis values ($1, $2, $3, null, $4) on conflict do nothing returning id', [painel, EMPRESA[0], setor(1), 'TV']);
      if (novo.rows.length) {
        await db.query(`insert into public.tv_conexoes values ($1, encode(sha256(convert_to($2, 'UTF8')), 'hex'))`, [painel, painel.replace(/-/g, '').repeat(2)]);
      }
    }
  });
  fila = vez.catch(() => {});
  return vez;
}
