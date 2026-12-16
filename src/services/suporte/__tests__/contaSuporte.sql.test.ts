// @vitest-environment node
/**
 * contaSuporte.sql.test.ts — a migration 20261216170000 (conta «Suporte») num
 * Postgres de verdade (PGlite).
 *
 * Monta só o que as funções leem (tabelas com as colunas do banco vivo em
 * 16/12/2026), aplica a migration inteira e confere:
 *   • só a conta de suporte (ou o super admin) passa pela guarda; desligada,
 *     perde o acesso; operador e anon nunca;
 *   • tickets: lista, detalhe, assumir, status, responder, categoria;
 *   • reset de senha: a conta de suporte reserva e recusa (antes só o super
 *     admin); a lista nunca traz a senha provisória;
 *   • consultas prontas e o registro no logs_sistema.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const MIGRATION = readFileSync(
  resolve(__dirname, '../../../../supabase/migrations/20261216170000_conta_suporte.sql'), 'utf8');

const EMP = '00000000-0000-4000-8000-000000000001';
const SETOR = '00000000-0000-4000-8000-0000000000a1';
const SUPORTE = '00000000-0000-4000-8000-000000000101';
const SUPER = '00000000-0000-4000-8000-000000000102';
const OPERADOR = '00000000-0000-4000-8000-000000000103';
const LIDER = '00000000-0000-4000-8000-000000000104';
const T_ABERTO = '00000000-0000-4000-8000-000000000201';
const T_URGENTE = '00000000-0000-4000-8000-000000000202';
const T_FECHADO = '00000000-0000-4000-8000-000000000203';
const PEDIDO = '00000000-0000-4000-8000-000000000301';
const PEDIDO2 = '00000000-0000-4000-8000-000000000302';

let db: PGlite;

/** O jsonb que as funções do suporte devolvem: só os campos que os testes leem. */
interface Resposta {
  ok?: boolean;
  erro?: string;
  status?: string;
  de?: string;
  para?: string;
  alvo_nome?: string;
  cargo_de_quem_abriu?: string;
  mensagens?: Array<{ texto: string }>;
  dados?: Array<{ cargo?: string; valor?: string | number; [campo: string]: unknown }>;
  disponiveis?: string[];
}

/** `fn_suporte_resumo`. */
interface Resumo {
  tickets: { abertos: number; sem_responsavel: number; parados_2_dias: number };
  senhas: { pendentes: number };
  cron_24h: { falhas: Array<{ job: string; vezes: number }> };
  acordos_hoje: number;
}

async function como<T = unknown>(uid: string | null, sql: string, params: unknown[] = []): Promise<T> {
  await db.query(`select set_config('teste.uid', $1, false)`, [uid ?? '']);
  const r = await db.query<{ r: T }>(sql, params);
  return r.rows[0]?.r as T;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('teste.uid', true), '')::uuid
    $$;
    create schema cron;
    create table cron.job (jobid bigint primary key, jobname text);
    create table cron.job_run_details (jobid bigint, status text, start_time timestamptz);

    create table public.empresas (id uuid primary key, nome text);
    create table public.setores (id uuid primary key, empresa_id uuid, nome text);
    create table public.perfis (
      id uuid primary key, nome text, usuario text, perfil text, empresa_id uuid, setor_id uuid,
      ativo boolean default true, arquivado boolean default false, situacao text default 'ativo',
      robo boolean default false, foto_url text
    );
    create table public.tickets (
      id uuid primary key, numero bigint, empresa_id uuid, setor_id uuid, aberto_por uuid,
      aberto_por_nome text, categoria text, assunto text, descricao text,
      prioridade text default 'normal', status text default 'aberto',
      responsavel_id uuid, responsavel_nome text, campos jsonb default '{}',
      criado_em timestamptz default now(), atualizado_em timestamptz default now(), fechado_em timestamptz
    );
    create table public.tickets_mensagens (
      id uuid primary key default gen_random_uuid(), ticket_id uuid, autor_id uuid, autor_nome text,
      autor_foto text, texto text, anexos jsonb not null default '[]', criado_em timestamptz default now(),
      do_pedido boolean default false
    );
    create table public.tickets_eventos (
      id uuid primary key default gen_random_uuid(), ticket_id uuid, autor_id uuid, autor_nome text,
      tipo text, de text, para text, criado_em timestamptz default now()
    );
    create table public.senha_pedidos (
      id uuid primary key, empresa_id uuid, solicitante_id uuid, solicitante_nome text,
      solicitante_cargo text, solicitante_setor_id uuid, alvo_id uuid, alvo_nome text,
      alvo_usuario text, alvo_cargo text, alvo_setor_id uuid, motivo text, status text,
      reservado_por uuid, reservado_em timestamptz, decidido_por_id uuid, decidido_por_nome text,
      decidido_em timestamptz, motivo_recusa text, erro text, senha_provisoria text,
      trocada_em timestamptz, criado_em timestamptz default now(), expira_em timestamptz,
      movido_em timestamptz
    );
    create table public.notificacoes (
      usuario_id uuid, titulo text, mensagem text, empresa_id uuid, rota text, autor_id uuid, autor_nome text
    );
    create table public.transferencia_pedidos (id uuid primary key, status text);
    create table public.avisos_email (id bigint, enviado_em timestamptz, tentativas smallint default 0, erro text);
    create table public.acordos (
      id uuid primary key default gen_random_uuid(), empresa_id uuid, setor_id uuid, valor numeric,
      status text, criado_em timestamptz default now()
    );
    create table public.logs_sistema (
      usuario_id uuid, usuario_nome text, usuario_cargo text, empresa_id uuid, acao text,
      categoria text, severidade text, origem text, descricao text, detalhes jsonb
    );

    create function public.fn_user_is_super_admin() returns boolean language sql stable as $$
      select exists (select 1 from public.perfis where id = auth.uid() and perfil = 'super_admin')
    $$;
    create function public.fn_senha_pode_ser_pedido(p public.perfis) returns boolean language sql stable as $$
      select coalesce(p.ativo, true) and p.perfil not in ('administrador', 'super_admin', 'diretoria')
    $$;
  `);
  await db.exec(MIGRATION);
});

afterAll(async () => { await db.close(); });

beforeEach(async () => {
  await db.query(`select set_config('teste.uid', '', false)`);
  await db.exec(`
    truncate public.empresas, public.setores, public.perfis, public.tickets, public.tickets_mensagens,
             public.tickets_eventos, public.senha_pedidos, public.notificacoes, public.acordos,
             public.logs_sistema, public.suporte_contas, public.avisos_email, public.transferencia_pedidos,
             cron.job, cron.job_run_details;
    insert into public.empresas values ('${EMP}', 'BOOKPLAY');
    insert into public.setores values ('${SETOR}', '${EMP}', 'Playmix');
    insert into public.perfis (id, nome, usuario, perfil, empresa_id, setor_id, robo) values
      ('${SUPORTE}',  'Suporte',  'suporte',  'administrador', '${EMP}', null, true),
      ('${SUPER}',    'Cleber',   'cleber',   'super_admin',   '${EMP}', null, false),
      ('${OPERADOR}', 'Ana',      'ana',      'operador',      '${EMP}', '${SETOR}', false),
      ('${LIDER}',    'Douglas',  'douglas',  'lider',         '${EMP}', '${SETOR}', false);
    insert into public.suporte_contas (perfil_id) values ('${SUPORTE}');
    insert into public.tickets (id, numero, empresa_id, setor_id, aberto_por, aberto_por_nome, categoria, assunto, prioridade, status, criado_em) values
      ('${T_ABERTO}',  24, '${EMP}', '${SETOR}', '${LIDER}', 'Douglas', 'senha', 'meta de equipe', 'normal', 'aberto', now() - interval '9 days'),
      ('${T_URGENTE}', 25, '${EMP}', '${SETOR}', '${OPERADOR}', 'Ana', 'erro_sistema', 'tela branca', 'urgente', 'aberto', now()),
      ('${T_FECHADO}', 20, '${EMP}', '${SETOR}', '${OPERADOR}', 'Ana', 'outro', 'antigo', 'normal', 'concluido', now() - interval '20 days');
    insert into public.tickets_mensagens (ticket_id, autor_id, autor_nome, texto) values
      ('${T_ABERTO}', '${LIDER}', 'Douglas', 'não consigo alterar');
    insert into public.senha_pedidos (id, empresa_id, solicitante_id, solicitante_nome, alvo_id, alvo_nome, alvo_usuario, alvo_cargo, alvo_setor_id, status, senha_provisoria) values
      ('${PEDIDO}',  '${EMP}', '${LIDER}', 'Douglas', '${OPERADOR}', 'Ana', 'ana', 'operador', '${SETOR}', 'pendente', null),
      ('${PEDIDO2}', '${EMP}', '${LIDER}', 'Douglas', '${OPERADOR}', 'Ana', 'ana', 'operador', '${SETOR}', 'aprovado', 'abc123');
    insert into public.acordos (empresa_id, setor_id, valor, status) values
      ('${EMP}', '${SETOR}', 100, 'pago'), ('${EMP}', '${SETOR}', 50.5, 'nao_pago');
    insert into cron.job values (1, 'realtime-despachar');
    insert into cron.job_run_details values (1, 'failed', now() - interval '1 hour'), (1, 'succeeded', now());
  `);
});

describe('guarda', () => {
  it('operador e sessão sem login não passam', async () => {
    await expect(como(OPERADOR, `select public.fn_suporte_resumo() as r`)).rejects.toThrow(/SUPORTE_SEM_PERMISSAO/);
    await expect(como(null, `select public.fn_suporte_resumo() as r`)).rejects.toThrow(/SUPORTE_SEM_PERMISSAO/);
  });

  it('conta de suporte e super admin passam', async () => {
    await expect(como(SUPORTE, `select public.fn_suporte_resumo() as r`)).resolves.toBeTruthy();
    await expect(como(SUPER, `select public.fn_suporte_resumo() as r`)).resolves.toBeTruthy();
  });

  it('conta desligada ou fora de suporte_contas perde o acesso', async () => {
    await db.exec(`update public.perfis set situacao = 'desligado' where id = '${SUPORTE}'`);
    await expect(como(SUPORTE, `select public.fn_suporte_resumo() as r`)).rejects.toThrow(/SUPORTE_SEM_PERMISSAO/);
    await db.exec(`update public.perfis set situacao = 'ativo' where id = '${SUPORTE}'; delete from public.suporte_contas`);
    await expect(como(SUPORTE, `select public.fn_suporte_resumo() as r`)).rejects.toThrow(/SUPORTE_SEM_PERMISSAO/);
  });

  it('anon não executa nenhuma função de suporte', async () => {
    const r = await db.query<{ n: number }>(`
      select count(*)::int as n from pg_proc
       where proname like 'fn_suporte_%' and has_function_privilege('anon', oid, 'execute')`);
    expect(r.rows[0].n).toBe(0);
    const t = await db.query<{ pode: boolean }>(
      `select has_table_privilege('authenticated', 'public.suporte_contas', 'select') as pode`);
    expect(t.rows[0].pode).toBe(false);
  });
});

describe('resumo', () => {
  it('conta tickets, senhas, cron e acordos de hoje', async () => {
    const r = await como<Resumo>(SUPORTE, `select public.fn_suporte_resumo() as r`);
    expect(r.tickets.abertos).toBe(2);
    expect(r.tickets.sem_responsavel).toBe(2);
    expect(r.tickets.parados_2_dias).toBe(0);
    expect(r.senhas.pendentes).toBe(1);
    expect(r.cron_24h.falhas).toEqual([expect.objectContaining({ job: 'realtime-despachar', vezes: 1 })]);
    expect(r.acordos_hoje).toBe(2);
  });
});

describe('tickets', () => {
  it('lista só os abertos, urgente primeiro', async () => {
    const r = await como<Array<{ numero: number; mensagens: number }>>(SUPORTE, `select public.fn_suporte_tickets() as r`);
    expect(r.map(t => t.numero)).toEqual([25, 24]);
    expect(r[1].mensagens).toBe(1);
  });

  it('detalhe traz conversa e cargo de quem abriu', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket(24) as r`);
    expect(r.ok).toBe(true);
    expect(r.cargo_de_quem_abriu).toBe('lider');
    expect(r.mensagens[0].texto).toBe('não consigo alterar');
    const nada = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket(999) as r`);
    expect(nada.erro).toBe('ticket_inexistente');
  });

  it('assumir põe a conta como responsável e passa a em andamento', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_assumir(24) as r`);
    expect(r).toMatchObject({ ok: true, status: 'em_andamento' });
    const t = await db.query<{ responsavel_nome: string; status: string }>(
      `select responsavel_nome, status from public.tickets where numero = 24`);
    expect(t.rows[0]).toEqual({ responsavel_nome: 'Suporte', status: 'em_andamento' });
    const fechado = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_assumir(20) as r`);
    expect(fechado.erro).toBe('ticket_fechado');
  });

  it('status: concluir assume quem estava sem responsável; cancelar não é daqui', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_status(25, 'concluido') as r`);
    expect(r).toMatchObject({ ok: true, de: 'aberto', status: 'concluido' });
    const t = await db.query<{ responsavel_nome: string }>(`select responsavel_nome from public.tickets where numero = 25`);
    expect(t.rows[0].responsavel_nome).toBe('Suporte');
    const cancelar = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_status(24, 'cancelado') as r`);
    expect(cancelar.erro).toBe('status_invalido');
  });

  it('responder grava a mensagem em nome da conta', async () => {
    const r = await como<Resposta>(SUPORTE,
      `select public.fn_suporte_ticket_responder(24, $1) as r`, ['Resolvido.\n\n— Suporte (resolvido por Cleber)']);
    expect(r.ok).toBe(true);
    const m = await db.query<{ autor_nome: string; texto: string }>(
      `select autor_nome, texto from public.tickets_mensagens where autor_id = '${SUPORTE}'`);
    expect(m.rows[0].autor_nome).toBe('Suporte');
    expect(m.rows[0].texto).toContain('resolvido por Cleber');
    const vazio = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_responder(24, '  ') as r`);
    expect(vazio.erro).toBe('texto_vazio');
  });

  it('categoria só aceita as chaves da tela', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_categoria(24, 'equipe') as r`);
    expect(r).toMatchObject({ ok: true, de: 'senha', para: 'equipe' });
    const ruim = await como<Resposta>(SUPORTE, `select public.fn_suporte_ticket_categoria(24, 'qualquer') as r`);
    expect(ruim.erro).toBe('categoria_invalida');
  });
});

describe('reset de senha', () => {
  it('a lista nunca traz a senha provisória', async () => {
    const pend = await como<Array<Record<string, unknown>>>(SUPORTE, `select public.fn_suporte_senhas() as r`);
    expect(pend).toHaveLength(1);
    expect(pend[0]).toMatchObject({ alvo: 'Ana', solicitante: 'Douglas', alvo_setor: 'Playmix' });
    const todos = await como<Array<Record<string, unknown>>>(SUPORTE, `select public.fn_suporte_senhas(false) as r`);
    expect(JSON.stringify(todos)).not.toContain('abc123');
    expect(todos[0]).not.toHaveProperty('senha_provisoria');
  });

  it('a conta de suporte reserva (antes só o super admin); operador continua barrado', async () => {
    const op = await como<Resposta>(OPERADOR, `select public.fn_senha_pedido_reservar($1) as r`, [PEDIDO]);
    expect(op.erro).toBe('so_super_admin');
    const r = await como<Resposta>(SUPORTE, `select public.fn_senha_pedido_reservar($1) as r`, [PEDIDO]);
    expect(r).toMatchObject({ ok: true, alvo_nome: 'Ana' });
    const p = await db.query<{ status: string; reservado_por: string }>(
      `select status, reservado_por from public.senha_pedidos where id = '${PEDIDO}'`);
    expect(p.rows[0]).toEqual({ status: 'executando', reservado_por: SUPORTE });
  });

  it('a conta de suporte recusa e quem pediu é avisado', async () => {
    const r = await como<Resposta>(SUPORTE,
      `select public.fn_senha_pedido_recusar($1, 'pedido duplicado') as r`, [PEDIDO]);
    expect(r.ok).toBe(true);
    const p = await db.query<{ status: string; decidido_por_nome: string }>(
      `select status, decidido_por_nome from public.senha_pedidos where id = '${PEDIDO}'`);
    expect(p.rows[0]).toEqual({ status: 'recusado', decidido_por_nome: 'Suporte' });
    const n = await db.query<{ usuario_id: string; autor_nome: string }>(`select usuario_id, autor_nome from public.notificacoes`);
    expect(n.rows[0]).toEqual({ usuario_id: LIDER, autor_nome: 'Suporte' });
  });
});

describe('consultas e registro', () => {
  it('acordos por setor no mês corrente', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_consulta('acordos_por_setor') as r`);
    expect(r.ok).toBe(true);
    expect(r.dados).toEqual([expect.objectContaining({ setor: 'Playmix', acordos: 2, pagos: 1, nao_pagos: 1 })]);
    expect(Number(r.dados[0].valor)).toBe(150.5);
  });

  it('pessoas por setor deixa robô de fora', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_consulta('pessoas_por_setor') as r`);
    expect(r.dados.some((l: { cargo: string }) => l.cargo === 'administrador')).toBe(false);
  });

  it('consulta desconhecida lista as que existem', async () => {
    const r = await como<Resposta>(SUPORTE, `select public.fn_suporte_consulta('drop table') as r`);
    expect(r.erro).toBe('consulta_desconhecida');
    expect(r.disponiveis).toContain('tickets_do_mes');
  });

  it('registrar grava no logs_sistema com quem autorizou; ação fora do padrão é recusada', async () => {
    await como(SUPORTE, `select public.fn_suporte_registrar('suporte_ticket_status', 'Ticket #24 concluído', '{"autorizado_por":"Cleber"}') as r`);
    const l = await db.query<{ usuario_nome: string; detalhes: { autorizado_por: string }; severidade: string }>(
      `select usuario_nome, detalhes, severidade from public.logs_sistema`);
    expect(l.rows[0]).toMatchObject({ usuario_nome: 'Suporte', severidade: 'info', detalhes: { autorizado_por: 'Cleber' } });
    await expect(como(SUPORTE, `select public.fn_suporte_registrar('drop', 'x') as r`)).rejects.toThrow(/acao invalida/);
  });
});
