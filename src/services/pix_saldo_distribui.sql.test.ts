// @vitest-environment node
/**
 * pix_saldo_distribui.sql.test.ts — a correção de valor do Pix se distribui
 * pelos NRs da pessoa (migration 20261209120000), num Postgres de verdade
 * (PGlite, LOCAL — não é o banco de produção).
 *
 * O defeito (09/12/2026): o saldo ficava preso a UM NR, que descontava até a
 * comissão dele; o resto só ia para outro NR depois daquele ser pago — e como o
 * pagamento é em lote, o resto nunca entrava.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const EMPRESA = '00000000-0000-4000-8000-0000000000e0';
const LIDER = '00000000-0000-4000-8000-0000000000a1';
const ADM = '00000000-0000-4000-8000-0000000000a2';
const OPERADOR = '00000000-0000-4000-8000-0000000000c1';
const id = (n: number) => `00000000-0000-4000-8000-000000000${String(n).padStart(3, '0')}`;

const MIG_17_11 = readFileSync(resolve(__dirname, '../../supabase/migrations/20261117140000_pix_correcao_valor_divergente.sql'), 'utf8');
const MIG_09_12 = readFileSync(resolve(__dirname, '../../supabase/migrations/20261209120000_pix_saldo_distribui_nos_nrs.sql'), 'utf8');

let db: PGlite;

async function como<T>(uid: string, sql: string, params: unknown[] = []): Promise<T> {
  await db.query("select set_config('teste.uid', $1, false)", [uid]);
  const r = await db.query<{ v: T }>(sql, params);
  return r.rows[0]?.v as T;
}
const definir = (valor: number, somar = false) =>
  como(ADM, 'select row_to_json(public.fn_pix_saldo_definir($1, $2, $3, $4, $5)) v', [EMPRESA, OPERADOR, valor, 'pago errado 05/12', somar]);
const aplicar = (acordo: string) => como<{ ajuste_valor: string | null }>(ADM, 'select row_to_json(public.fn_pix_saldo_aplicar($1)) v', [acordo]);
const retirar = (acordo: string) => como(ADM, 'select row_to_json(public.fn_pix_saldo_retirar($1)) v', [acordo]);
const status = (acordo: string, s: string) =>
  como(LIDER, 'update public.pix_automatico_acordos set status = $1 where id = $2 returning 1 v', [s, acordo]);
/** Marca como pagos num UPDATE só — como o lote faz. */
const pagar = (ids: string[], pago = true) =>
  como(LIDER, 'update public.pix_automatico_acordos set pago = $1 where id = any($2::uuid[]) returning 1 v', [pago, ids]);
const saldo = async () =>
  (await db.query<{ valor: string; acordo_id: string | null }>('select valor::text, acordo_id from public.pix_automatico_saldos')).rows[0];
/** NR → correção, só dos que têm correção. */
async function partes(): Promise<Record<string, string>> {
  const r = await db.query<{ nr: string; v: string }>(
    'select nr_cliente nr, ajuste_valor::text v from public.pix_automatico_acordos where ajuste_valor is not null order by nr_cliente');
  return Object.fromEntries(r.rows.map(x => [x.nr, x.v]));
}

/**
 * Cria NRs da Ana. `comissao` em reais: com 0,25% o valor é comissão × 400.
 * `dias` = há quantos dias foi criado. Abaixo de 30 fica DENTRO do mês atual
 * (de Brasília), em horas a partir do dia 1 — maior = mais antigo —, para o
 * teste não mudar de resultado perto da virada do mês. 30 ou mais: há tantos
 * dias de verdade (mês passado ou antes).
 */
async function nrs(lista: { n: number; comissao: number; dias: number; status?: string }[]) {
  for (const x of lista) {
    await db.query(
      `insert into public.pix_automatico_acordos (id, empresa_id, operador_id, operador_nome, nr_cliente, status, valor, pct_comissao, criado_em)
       values ($1, $2, $3, 'Ana', $4, $5, $6, 0.25,
         case when $7 < 30
              then (date_trunc('month', now() at time zone 'America/Sao_Paulo') + make_interval(hours => 100 - $7)) at time zone 'America/Sao_Paulo'
              else now() - make_interval(days => $7) end)`,
      [id(x.n), EMPRESA, OPERADOR, String(x.n), x.status ?? 'aprovado', x.comissao * 400, x.dias]);
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    create table public.perfis (id uuid primary key, nome text, perfil text, empresa_id uuid, setor_id uuid);
    insert into public.perfis values ('${LIDER}', 'Lider', 'lider', '${EMPRESA}', null), ('${ADM}', 'Assistente', 'assistente_adm', '${EMPRESA}', null), ('${OPERADOR}', 'Ana', 'operador', '${EMPRESA}', null);
    create function public.fn_user_has_any_role(roles text[]) returns boolean language sql stable
      as $$ select exists (select 1 from public.perfis where id = auth.uid() and perfil = any(roles)) $$;
    create function public.fn_user_escopo(m text) returns int language sql stable
      as $$ select case when auth.uid() in ('${LIDER}', '${ADM}') then 3 else 1 end $$;
    create function public.fn_can_access_empresa(e uuid) returns boolean language sql stable as $$ select true $$;
    create function public.fn_pix_pode_ajustar_saldo() returns boolean language sql stable
      as $$ select public.fn_user_escopo('pix') >= 2 $$;
    create function public.fn_pix_valor_br(v numeric) returns text language sql immutable as $$ select v::text $$;
    create table public.pix_log (acao text, descricao text);
    create function public.fn_pix_log(e uuid, a uuid, nr text, acao text, d text, v numeric, op uuid, opn text, antes jsonb, depois jsonb)
      returns void language sql as $$ insert into public.pix_log values (acao, d) $$;
    create table public.pix_automatico_acordos (
      id uuid primary key, empresa_id uuid, operador_id uuid, operador_nome text, setor_id uuid, nr_cliente text,
      status text, valor numeric(12,2) default 0, pct_comissao numeric, bonus_pct numeric, comissao_fixa numeric, avaliado_por uuid, avaliado_por_nome text, avaliado_em timestamptz,
      pago boolean default false, pago_em timestamptz, pago_por uuid, pago_por_nome text, criado_em timestamptz default now(),
      ajuste_valor numeric(12,2), ajuste_motivo text, ajuste_em timestamptz, ajuste_por uuid, ajuste_por_nome text);
    create table public.pix_automatico_saldos (
      id uuid primary key default gen_random_uuid(), empresa_id uuid, operador_id uuid, operador_nome text, setor_id uuid,
      valor numeric(12,2), motivo text, acordo_id uuid references public.pix_automatico_acordos(id) on delete set null,
      reservado_em timestamptz, atualizado_em timestamptz default now(),
      criado_por uuid, criado_por_nome text, criado_em timestamptz default now(), unique (empresa_id, operador_id));
    create table public.pix_automatico_config (empresa_id uuid, setor_id uuid, pct numeric(6,4));
    create function public.fn_pix_congela_campos_do_operador() returns trigger language plpgsql as $f$ begin return new; end $f$;
    create trigger trg_pix_auto_congela_operador before update on public.pix_automatico_acordos
      for each row execute function public.fn_pix_congela_campos_do_operador();
  `);
  await db.exec(MIG_17_11);
  await db.exec(MIG_09_12);
});
afterAll(async () => { await db.close(); });

async function limpar() {
  await db.exec('delete from public.pix_automatico_saldos; delete from public.pix_automatico_acordos; delete from public.pix_log;');
}

describe('a correção se distribui pelos NRs (20261209120000)', () => {
  beforeEach(limpar);

  it('um NR que cobre o desconto inteiro leva tudo sozinho', async () => {
    await nrs([{ n: 111, comissao: 3.42, dias: 5 }, { n: 222, comissao: 4, dias: 4 }, { n: 333, comissao: 12, dias: 3 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 333: '-10.00' });
    expect((await saldo()).acordo_id).toBe(id(333));
  });

  it('entre os que cobrem, o mais antigo', async () => {
    await nrs([{ n: 111, comissao: 20, dias: 5 }, { n: 222, comissao: 12, dias: 4 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 111: '-10.00' });
  });

  it('nenhum cobre: reparte começando pelo de maior comissão, e o fim vai num que cubra', async () => {
    // O caso da Agatha: −10 e NRs pequenos. 6 + o resto (4) no que cobre 4.
    await nrs([{ n: 111, comissao: 3.42, dias: 5 }, { n: 222, comissao: 6, dias: 4 }, { n: 333, comissao: 4.5, dias: 3 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 222: '-6.00', 333: '-4.00' });
    expect((await saldo()).valor).toBe('-10.00');
  });

  it('não dá: usa todos os NRs e o resto espera o próximo aprovado', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 4, dias: 4 }, { n: 333, comissao: 5, dias: 1, status: 'pendente' }]);
    await definir(-10);
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-4.00' });
    await status(id(333), 'aprovado');
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-4.00', 333: '-3.00' });
  });

  it('o pagamento em lote quita as partes todas e não sobra nada', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-7.00' });
    await pagar([id(111), id(222)]);
    expect(await saldo()).toBeUndefined();
  });

  it('o lote não joga parte em NR que ficou de fora dele', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(-10);
    await nrs([{ n: 333, comissao: 50, dias: 1 }]);   // aprovado depois, fora do lote
    await pagar([id(111), id(222)]);
    expect(await saldo()).toBeUndefined();
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-7.00' });   // só os pagos, que já quitaram
  });

  it('pagar um NR quita a parte dele; a outra continua no outro NR', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(-10);
    await pagar([id(222)]);
    expect((await saldo()).valor).toBe('-3.00');
    expect((await saldo()).acordo_id).toBe(id(111));
    await pagar([id(111)]);
    expect(await saldo()).toBeUndefined();
  });

  it('desfazer o pagamento devolve a parte, e ela fica no mesmo NR', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(-10);
    await pagar([id(222)]);
    await pagar([id(222)], false);
    expect((await saldo()).valor).toBe('-10.00');
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-7.00' });
  });

  it('um aprovado esquecido de meses atrás não recebe', async () => {
    await nrs([{ n: 111, comissao: 50, dias: 60 }, { n: 222, comissao: 6, dias: 4 }, { n: 333, comissao: 4, dias: 3 }]);
    await definir(-8);
    expect(await partes()).toEqual({ 222: '-6.00', 333: '-2.00' });
  });

  it('só o mês atual: o mês passado não recebe, mesmo dentro dos 45 dias', async () => {
    // A Heloisa (09/12): −8,59 num NR de 30/11, fora da lista de dezembro.
    await nrs([{ n: 111, comissao: 50, dias: 35 }, { n: 222, comissao: 8.4, dias: 4 }, { n: 333, comissao: 2.24, dias: 3 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 222: '-8.40', 333: '-1.60' });
  });

  it('o que a empresa deve vai para o NR mais antigo do mês atual', async () => {
    await nrs([{ n: 111, comissao: 13, dias: 39 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(15.84);
    expect(await partes()).toEqual({ 222: '15.84' });
  });

  it('sem NR no mês atual, espera; o próximo aprovado do mês recebe', async () => {
    // A Luciana (09/12): o único NR dela é de 30/11.
    await nrs([{ n: 111, comissao: 10.15, dias: 35 }, { n: 222, comissao: 12, dias: 2, status: 'pendente' }]);
    await definir(-10);
    expect(await partes()).toEqual({});
    expect((await saldo()).acordo_id).toBeNull();
    await status(id(222), 'aprovado');
    expect(await partes()).toEqual({ 222: '-10.00' });
  });

  it('«Corrigir valor» na linha ainda pode pôr num NR de outro mês', async () => {
    await nrs([{ n: 111, comissao: 10.15, dias: 35 }]);
    await definir(-10);
    expect(Number((await aplicar(id(111))).ajuste_valor)).toBe(-10);
  });

  it('os do mês não dão conta: o resto espera, não vai para o antigo', async () => {
    await nrs([{ n: 111, comissao: 50, dias: 60 }, { n: 222, comissao: 3, dias: 4 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 222: '-3.00' });
  });

  it('o que a empresa deve entra inteiro no NR mais antigo', async () => {
    await nrs([{ n: 111, comissao: 1, dias: 5 }, { n: 222, comissao: 50, dias: 4 }]);
    await definir(25);
    expect(await partes()).toEqual({ 111: '25.00' });
  });

  it('somar refaz a distribuição com o total', async () => {
    await nrs([{ n: 111, comissao: 6, dias: 5 }, { n: 222, comissao: 12, dias: 4 }]);
    await definir(-5);
    expect(await partes()).toEqual({ 111: '-5.00' });
    await definir(-5, true);
    expect(await partes()).toEqual({ 222: '-10.00' });
  });

  it('zerar tira a correção de todos os NRs', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(-10);
    await definir(0);
    expect(await saldo()).toBeUndefined();
    expect(await partes()).toEqual({});
  });

  it('um NR com parte sai de aprovado: a parte dele vai para outro', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }, { n: 333, comissao: 20, dias: 3, status: 'pendente' }]);
    await definir(-10);
    await status(id(333), 'aprovado');               // nada livre: não mexe
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-7.00' });
    await status(id(222), 'pendente');
    expect(await partes()).toEqual({ 111: '-3.00', 333: '-7.00' });
  });

  it('retirar deixa a parte livre; «Corrigir valor» põe onde a pessoa escolher', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }, { n: 333, comissao: 20, dias: 3 }]);
    await definir(-10);
    expect(await partes()).toEqual({ 333: '-10.00' });
    await retirar(id(333));
    expect(await partes()).toEqual({});
    expect((await saldo()).acordo_id).toBeNull();
    expect(Number((await aplicar(id(222))).ajuste_valor)).toBe(-7);
    expect(Number((await aplicar(id(111))).ajuste_valor)).toBe(-3);
    await expect(aplicar(id(333))).rejects.toThrow(/PIX_SALDO_RESERVADO/);
  });
});

describe('a redistribuição de agora', () => {
  beforeEach(limpar);

  it('o saldo preso num NR só (regra de 17/11) sai e entra pela regra nova', async () => {
    await nrs([{ n: 111, comissao: 3.42, dias: 5 }, { n: 222, comissao: 25, dias: 4 }]);
    // Como estava: −10 com −3,42 no 111 e os 6,58 de fora.
    await db.exec(`
      select set_config('app.pix_saldo_rpc', '1', false);
      update public.pix_automatico_acordos set ajuste_valor = -3.42, ajuste_em = now() where id = '${id(111)}';
      select set_config('app.pix_saldo_rpc', '', false);
      insert into public.pix_automatico_saldos (empresa_id, operador_id, operador_nome, valor, acordo_id)
        values ('${EMPRESA}', '${OPERADOR}', 'Ana', -10, '${id(111)}');`);
    await db.exec(MIG_09_12);
    expect(await partes()).toEqual({ 222: '-10.00' });
    expect((await saldo()).valor).toBe('-10.00');
    expect((await saldo()).acordo_id).toBe(id(222));
  });

  it('parte já paga não é tocada; só o que falta se redistribui', async () => {
    await nrs([{ n: 111, comissao: 4, dias: 5 }, { n: 222, comissao: 25, dias: 4 }]);
    await db.exec(`
      select set_config('app.pix_saldo_rpc', '1', false);
      update public.pix_automatico_acordos set ajuste_valor = -4, pago = true where id = '${id(111)}';
      select set_config('app.pix_saldo_rpc', '', false);
      insert into public.pix_automatico_saldos (empresa_id, operador_id, operador_nome, valor)
        values ('${EMPRESA}', '${OPERADOR}', 'Ana', -6);`);
    await db.exec(MIG_09_12);
    expect(await partes()).toEqual({ 111: '-4.00', 222: '-6.00' });
  });

  it('roda duas vezes e dá o mesmo', async () => {
    await nrs([{ n: 111, comissao: 3, dias: 5 }, { n: 222, comissao: 7, dias: 4 }]);
    await definir(-10);
    await db.exec(MIG_09_12);
    await db.exec(MIG_09_12);
    expect(await partes()).toEqual({ 111: '-3.00', 222: '-7.00' });
  });
});
