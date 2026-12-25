-- ============================================================================
-- Excluir, esvaziar e restaurar acordo: nada some sem cópia, ninguém apaga a
-- lixeira dos outros, e o NR não fica livre com parcela viva (25/12/2026)
-- ============================================================================
--
-- Achados da análise de 23/12/2026 (os graves que perdem dado).
--
-- 1. ESVAZIAR APAGAVA A LIXEIRA DA EMPRESA INTEIRA. A regra de apagar pedia só
--    a chave `lixeira_limpar`, ligada para todos os cargos. Agora ler e apagar
--    seguem o alcance da aba Lixeira, como os nomes das permissões já dizem:
--    o que é da pessoa (dono ou quem excluiu); a equipe; o setor; todos.
--    O item vencido continua legível e apagável por qualquer um da empresa: é
--    assim que a limpeza dos 3 dias, feita ao abrir a tela, alcança todos.
--
-- 2. EXCLUIR ERAM DOIS PEDIDOS SOLTOS DO NAVEGADOR (copiar, depois apagar). Se a
--    cópia falhava, apagava assim mesmo; se o apagar não pegava linha, sobrava
--    um item fantasma. `fn_acordos_excluir` faz os dois juntos, por acordo: ou
--    copia e apaga, ou não faz nada e diz por quê. Roda com as permissões de
--    quem chama (SECURITY INVOKER): ninguém passa a excluir o que não podia.
--
-- 3. O NR FICAVA LIVRE COM PARCELAS VIVAS. `nr_registros` aponta para UMA
--    parcela (a última gravada). Excluir essa parcela, ou ela virar «não pago»,
--    soltava o NR mesmo com outras parcelas do mesmo dono em pé. Agora o
--    registro passa para outra parcela viva. Transferência continua soltando.
--
-- 4. RESTAURAR ERA RECUSADO POR MOTIVO FALSO. Qualquer acordo com o mesmo NR
--    barrava, até um «não pago» de meses atrás, com a frase «foi registrado
--    enquanto estava na lixeira». Agora vale a régua de quem tabula um acordo
--    novo (20261210120000), e cada recusa tem o motivo certo.
--
-- Não escreve em nenhuma linha ao ser aplicada: só funções, um gatilho novo e
-- duas policies. Reaplicável.
--
-- APLICAR ANTES DO DEPLOY da mesma leva: a tela nova exclui por
-- `fn_acordos_excluir`. A tela antiga continua funcionando com esta migration.
-- ============================================================================

begin;

set local lock_timeout = '15s';
set local statement_timeout = '60s';

-- ── 1. O alcance da Lixeira ─────────────────────────────────────────────────

-- As pessoas de quem eu respondo na Lixeira, além de mim. Vazio para quem vê
-- só o próprio. O escopo «todos» não passa por aqui (é resolvido na policy).
-- Clone e setor alternativo contam pelas equipes (`equipe_membros`).
create or replace function public.fn_lixeira_pessoas_no_alcance()
returns uuid[]
language sql
stable
security definer
set search_path to ''
as $function$
  select case public.fn_user_escopo('lixeira')
    when 2 then (
      select coalesce(array_agg(distinct x.pessoa), '{}'::uuid[])
        from public.fn_setores_do_operador(auth.uid()) as s(setor_id)
        cross join lateral unnest(public.fn_pessoas_no_alcance_do_setor(s.setor_id)) as x(pessoa))
    when 1 then (
      select coalesce(array_agg(distinct x.pessoa), '{}'::uuid[])
        from (
          select p.id as pessoa from public.perfis p
           where p.equipe_id in (select public.fn_equipes_de_alcance(auth.uid()))
          union
          select m.pessoa_id from public.equipe_membros m
           where m.equipe_id in (select public.fn_equipes_de_alcance(auth.uid()))
        ) x
       where x.pessoa is not null)
    else '{}'::uuid[]
  end;
$function$;

-- Os setores de quem responde por setor. Serve para o acordo cujo dono já saiu
-- do setor (ou foi excluído): vale o setor gravado na cópia.
create or replace function public.fn_lixeira_setores_no_alcance()
returns uuid[]
language sql
stable
security definer
set search_path to ''
as $function$
  select case when public.fn_user_escopo('lixeira') = 2
    then array(select public.fn_setores_do_operador(auth.uid()))
    else '{}'::uuid[]
  end;
$function$;

revoke all on function public.fn_lixeira_pessoas_no_alcance() from public, anon;
revoke all on function public.fn_lixeira_setores_no_alcance() from public, anon;
grant execute on function public.fn_lixeira_pessoas_no_alcance() to authenticated, service_role;
grant execute on function public.fn_lixeira_setores_no_alcance() to authenticated, service_role;

-- As contas de alcance vão entre `(select ...)`: uma vez por consulta, não por linha.
alter policy lixeira_acordos_select_empresa on public.lixeira_acordos
  using (
    ((select public.fn_user_acesso_multiempresa())
      or empresa_id in (select perfis.empresa_id from public.perfis where perfis.id = (select auth.uid())))
    and (
      expira_em < now()
      or operador_id = (select auth.uid())
      or excluido_por_id = (select auth.uid())
      or (select public.fn_user_is_super_admin())
      or (select public.fn_user_escopo('lixeira')) >= 3
      or operador_id = any ((select public.fn_lixeira_pessoas_no_alcance())::uuid[])
      or nullif(dados_completos->>'setor_id', '')::uuid = any ((select public.fn_lixeira_setores_no_alcance())::uuid[])
    )
  );

alter policy lixeira_delete on public.lixeira_acordos
  using (
    (select public.fn_can_access_empresa(lixeira_acordos.empresa_id))
    and (
      expira_em < now()
      or (
        (select public.fn_user_tem('lixeira_limpar'))
        and (
          operador_id = (select auth.uid())
          or excluido_por_id = (select auth.uid())
          or (select public.fn_user_is_super_admin())
          or (select public.fn_user_escopo('lixeira')) >= 3
          or operador_id = any ((select public.fn_lixeira_pessoas_no_alcance())::uuid[])
          or nullif(dados_completos->>'setor_id', '')::uuid = any ((select public.fn_lixeira_setores_no_alcance())::uuid[])
        )
      )
    )
  );

-- ── 2. Excluir com cópia, tudo ou nada ──────────────────────────────────────

create or replace function public.fn_acordos_excluir(p_ids uuid[])
returns table (acordo_id uuid, excluido boolean, erro text)
language plpgsql
security invoker
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_id     uuid;
  v_acordo public.acordos%rowtype;
begin
  if auth.uid() is null then raise exception 'SEM_SESSAO: entre de novo.'; end if;
  if cardinality(p_ids) > 100 then
    raise exception 'LOTE_GRANDE: no maximo 100 acordos por vez.';
  end if;

  -- Lido por `fn_nr_reaponta_parcela_viva`: aqui a exclusão é de verdade, não
  -- uma transferência, então o NR continua com quem ainda tem parcela.
  perform set_config('app.acordo_exclusao_manual', 'on', true);

  for v_id in select distinct x from unnest(p_ids) as x where x is not null loop
    acordo_id := v_id;
    excluido  := false;
    erro      := null;
    begin
      select * into v_acordo from public.acordos a where a.id = v_id;
      if not found then
        raise exception 'ACORDO_NAO_ENCONTRADO: este acordo ja saiu da lista ou nao esta no seu alcance.';
      end if;

      -- Dono e quem excluiu: `trg_lixeira_acordos_carimbar` preenche.
      insert into public.lixeira_acordos
        (acordo_id, empresa_id, operador_id, nome_cliente, nr_cliente, valor, vencimento,
         tipo, status, observacoes, instituicao, dados_completos, motivo)
      values
        (v_acordo.id, v_acordo.empresa_id, v_acordo.operador_id, v_acordo.nome_cliente,
         v_acordo.nr_cliente, v_acordo.valor, v_acordo.vencimento, v_acordo.tipo,
         v_acordo.status, v_acordo.observacoes, v_acordo.instituicao,
         to_jsonb(v_acordo), 'exclusao_manual');

      delete from public.acordos a where a.id = v_id;
      -- Vê o acordo mas não pode excluir: a permissão devolve zero linhas, sem erro.
      if not found then
        raise exception 'ACORDO_SEM_ALCANCE: voce ve este acordo, mas nao pode exclui-lo.';
      end if;
      excluido := true;
    exception when others then
      -- Desfaz a cópia junto: o bloco inteiro volta atrás.
      erro := sqlerrm;
    end;
    return next;
  end loop;

  perform set_config('app.acordo_exclusao_manual', 'off', true);
end;
$function$;

comment on function public.fn_acordos_excluir(uuid[]) is
  'Exclui acordos copiando cada um para a lixeira na mesma transacao. Sem copia, nao exclui. Permissoes de quem chama. Ver 20261225100000.';

revoke all on function public.fn_acordos_excluir(uuid[]) from public, anon;
grant execute on function public.fn_acordos_excluir(uuid[]) to authenticated;

-- ── 3. O NR passa para outra parcela viva ───────────────────────────────────

create or replace function public.fn_nr_reaponta_parcela_viva()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_campo text;
  v_valor text;
begin
  if tg_op = 'DELETE' then
    -- Só quando a parcela saiu de verdade: pela exclusão da tela, ou pelo
    -- próprio dono cortando parcelas. Transferência (importação, autorização,
    -- operador desligado) apaga o acordo justamente para SOLTAR o NR.
    if not (
      coalesce(current_setting('app.acordo_exclusao_manual', true), '') = 'on'
      or (old.operador_id = auth.uid()
          and coalesce(current_setting('request.path', true), '') not like '/rpc/%')
    ) then
      return null;
    end if;
  end if;

  v_campo := public.fn_nr_campo_chave(old.nr_cliente, old.instituicao);
  v_valor := public.fn_acordo_chave_valor(old.nr_cliente, old.instituicao);
  if v_campo is null or v_valor is null then return null; end if;

  insert into public.nr_registros
    (empresa_id, nr_value, campo, operador_id, operador_nome, acordo_id, atualizado_em)
  select a.empresa_id, v_valor, v_campo, a.operador_id,
         coalesce(p.nome, p.email, 'Operador'), a.id, now()
    from public.acordos a
    left join public.perfis p on p.id = a.operador_id
   where a.empresa_id  = old.empresa_id
     and a.operador_id = old.operador_id
     and a.id <> old.id
     and a.status <> 'nao_pago'
     and coalesce(a.tipo_vinculo, 'direto') <> 'extra'
     and ((v_campo = 'nr_cliente'  and a.nr_cliente  = v_valor)
       or (v_campo = 'instituicao' and a.instituicao = v_valor
           and btrim(coalesce(a.nr_cliente, '')) = ''))
   order by a.vencimento desc nulls last
   limit 1
  -- Alguém já segura (o NR não estava nesta parcela, ou outra pessoa entrou).
  on conflict (empresa_id, nr_value, campo) do nothing;

  return null;
end;
$function$;

revoke all on function public.fn_nr_reaponta_parcela_viva() from public, anon, authenticated;

comment on function public.fn_nr_reaponta_parcela_viva() is
  'Parcela excluida ou nao paga: se o dono ainda tem outra parcela viva do mesmo NR, o registro passa para ela. Ver 20261225100000.';

-- O nome importa: gatilhos AFTER rodam em ordem alfabética. Precisa vir depois
-- de `trg_sync_nr_registros` (que solta o NR) e antes de `trg_vinculo_par_del`
-- (que pergunta se o NR está livre para promover o EXTRA).
drop trigger if exists trg_sync_nr_registros_reaponta_del on public.acordos;
create trigger trg_sync_nr_registros_reaponta_del
  after delete on public.acordos
  for each row
  when (old.status <> 'nao_pago' and coalesce(old.tipo_vinculo, 'direto') <> 'extra')
  execute function public.fn_nr_reaponta_parcela_viva();

drop trigger if exists trg_sync_nr_registros_reaponta_upd on public.acordos;
create trigger trg_sync_nr_registros_reaponta_upd
  after update of status on public.acordos
  for each row
  when (old.status <> 'nao_pago' and new.status = 'nao_pago'
        and coalesce(old.tipo_vinculo, 'direto') <> 'extra'
        and new.operador_id is not distinct from old.operador_id)
  execute function public.fn_nr_reaponta_parcela_viva();

-- ── 4. Restaurar, com o motivo certo ────────────────────────────────────────
-- Corpo de 20260928220000. Mudam: quem pode (o alcance da seção 1) e os
-- conflitos (a régua do NR no mês, a parcela repetida e o acordo refeito).

create or replace function public.fn_lixeira_restaurar(p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_eu        uuid := auth.uid();
  v_eu_nome   text;
  v_eu_foto   text;
  v_item      public.lixeira_acordos;
  v_snap      jsonb;
  v_pode      boolean;
  v_campo     text;
  v_valor     text;
  v_grupo     uuid;
  v_dono      text;
  v_refeito_em timestamptz;
  v_cols      text;
  v_id        uuid;
  v_rotulo    text;
begin
  if v_eu is null then raise exception 'LIXEIRA_SEM_SESSAO: entre de novo.'; end if;

  select * into v_item from public.lixeira_acordos where id = p_item_id for update;
  if not found then
    raise exception 'LIXEIRA_ITEM_NAO_ENCONTRADO: este item ja saiu da lixeira.';
  end if;
  if not public.fn_can_access_empresa(v_item.empresa_id) then
    raise exception 'LIXEIRA_SEM_ACESSO: item de outra empresa.';
  end if;

  if v_item.motivo in ('transferencia_nr', 'autorizacao_solicitada', 'troca_extra') then
    raise exception 'LIXEIRA_TRANSFERENCIA: este acordo foi transferido para %. Transferencia nao se desfaz pela lixeira.',
      coalesce(v_item.transferido_para_nome, 'outra pessoa');
  end if;
  if v_item.expira_em < now() then
    raise exception 'LIXEIRA_EXPIRADO: o prazo de 3 dias deste item acabou.';
  end if;
  if not public.fn_user_tem('lixeira_restaurar') then
    raise exception 'LIXEIRA_SEM_PERMISSAO: voce nao tem a permissao de restaurar da lixeira.';
  end if;

  -- Quem pode: quem excluiu, ou quem responde pelo dono do acordo no escopo
  -- da aba Lixeira. É o mesmo alcance da leitura (seção 1).
  v_pode := v_item.excluido_por_id = v_eu
         or public.fn_user_is_super_admin()
         or public.fn_user_escopo('lixeira') >= 3
         or v_item.operador_id = any (public.fn_lixeira_pessoas_no_alcance())
         or nullif(v_item.dados_completos->>'setor_id', '')::uuid = any (public.fn_lixeira_setores_no_alcance());
  v_pode := coalesce(v_pode, false);
  if not v_pode then
    raise exception 'LIXEIRA_NAO_FOI_VOCE: so restaura quem excluiu, ou a lideranca de quem e o acordo.';
  end if;

  v_snap := v_item.dados_completos;
  if v_snap is null or nullif(v_snap->>'id', '') is null then
    raise exception 'LIXEIRA_SEM_SNAPSHOT: este item nao guardou o acordo completo.';
  end if;
  if exists (select 1 from public.acordos a where a.id = (v_snap->>'id')::uuid) then
    raise exception 'LIXEIRA_JA_VOLTOU: este acordo ja esta de volta na lista.';
  end if;

  -- O NR foi retomado enquanto estava na lixeira? Pela mesma chave que o
  -- registro de NR usa (`fn_nr_campo_chave`). Outras parcelas do MESMO acordo
  -- não contam.
  v_campo := public.fn_nr_campo_chave(v_snap->>'nr_cliente', v_snap->>'instituicao');
  v_valor := case v_campo
               when 'nr_cliente'  then trim(v_snap->>'nr_cliente')
               when 'instituicao' then trim(v_snap->>'instituicao')
             end;
  v_rotulo := case v_campo when 'instituicao' then 'Codigo ' else 'NR ' end || coalesce(v_valor, '?');

  v_grupo := nullif(v_snap->>'acordo_grupo_id', '')::uuid;

  -- A parcela com este número já foi lançada de novo no mesmo acordo.
  if v_grupo is not null and exists (
       select 1 from public.acordos a
        where a.acordo_grupo_id = v_grupo
          and a.numero_parcela = nullif(v_snap->>'numero_parcela', '')::integer) then
    raise exception 'LIXEIRA_PARCELA_OCUPADA: a parcela % do % ja foi lancada de novo.',
      v_snap->>'numero_parcela', v_rotulo;
  end if;

  if v_campo is not null and coalesce(v_snap->>'status', '') <> 'nao_pago' then
    -- Outra pessoa segura o NR HOJE. É a mesma régua de quem tabula um acordo
    -- novo (20261210120000): acordo de outro mês, «não pago» ou EXTRA não segura.
    -- EXTRA volta sem perguntar, porque EXTRA nunca segura o NR.
    if coalesce(v_snap->>'tipo_vinculo', 'direto') <> 'extra' then
      v_dono := public.fn_nr_dono_conflitante(
        v_item.empresa_id, v_valor, v_campo, v_item.operador_id, v_grupo);
      if v_dono is not null then
        raise exception 'LIXEIRA_NR_OCUPADO: o % esta com % hoje. Restaurar deixaria duas pessoas com ele.',
          v_rotulo, v_dono;
      end if;
    end if;

    -- A própria pessoa lançou o acordo de novo DEPOIS de excluir este.
    select a.criado_em into v_refeito_em
      from public.acordos a
     where a.empresa_id  = v_item.empresa_id
       and a.operador_id = v_item.operador_id
       and public.fn_nr_campo_chave(a.nr_cliente, a.instituicao) = v_campo
       and (case v_campo when 'nr_cliente' then trim(a.nr_cliente) else trim(a.instituicao) end) = v_valor
       and a.status <> 'nao_pago'
       and a.criado_em > v_item.excluido_em
       and not (a.acordo_grupo_id is not null and a.acordo_grupo_id is not distinct from v_grupo)
     order by a.criado_em
     limit 1;
    if found then
      raise exception 'LIXEIRA_REFEITO: o % foi lancado de novo em % pelo proprio operador. Restaurar duplicaria.',
        v_rotulo, to_char(v_refeito_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI');
    end if;
  end if;

  -- Volta como era — mesmo id, mesmo operador, mesmo status. Só as colunas que
  -- o retrato tem: coluna criada depois da exclusão fica com o padrão dela.
  select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into v_cols
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'acordos'
     and v_snap ? c.column_name
     and c.is_generated = 'NEVER';

  execute format(
    'insert into public.acordos (%1$s) select %1$s from jsonb_populate_record(null::public.acordos, $1) returning id',
    v_cols)
    into v_id
    using v_snap;

  delete from public.lixeira_acordos where id = p_item_id;

  -- O dono é avisado quando outra pessoa devolveu o acordo a ele.
  if v_item.operador_id is not null and v_item.operador_id <> v_eu
     and exists (select 1 from public.perfis p where p.id = v_item.operador_id) then
    select p.nome, p.foto_url into v_eu_nome, v_eu_foto from public.perfis p where p.id = v_eu;
    insert into public.notificacoes
      (usuario_id, empresa_id, titulo, mensagem, lida, rota, autor_id, autor_nome, autor_foto)
    values
      (v_item.operador_id, v_item.empresa_id, 'Acordo restaurado da lixeira',
       coalesce(v_eu_nome, 'A liderança') || ' restaurou o seu acordo do ' || v_rotulo
         || coalesce(' (' || nullif(trim(v_item.nome_cliente), '') || ')', '') || '. Ele voltou para a sua lista.',
       false, '/acordos', v_eu, v_eu_nome, v_eu_foto);
  end if;

  return jsonb_build_object('acordo_id', v_id, 'operador_nome', v_item.operador_nome, 'rotulo', v_rotulo);
end;
$function$;

comment on function public.fn_lixeira_restaurar(uuid) is
  'Restaura um acordo da lixeira com regra: transferencia nao volta; so quem excluiu ou a lideranca do dono; nunca por cima de NR que outra pessoa segura hoje. Ver 20260928220000 e 20261225100000.';

revoke all on function public.fn_lixeira_restaurar(uuid) from public, anon;
grant execute on function public.fn_lixeira_restaurar(uuid) to authenticated;

commit;

-- Conferência (só leitura):
--   select policyname, cmd, qual from pg_policies
--    where tablename = 'lixeira_acordos' and policyname in ('lixeira_acordos_select_empresa', 'lixeira_delete');
--   select tgname from pg_trigger where tgrelid = 'public.acordos'::regclass and not tgisinternal order by 1;
