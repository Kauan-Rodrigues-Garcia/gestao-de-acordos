// @vitest-environment node
/**
 * MCP «gestao-suporte»: protocolo, cardápio, assinatura, a senha que nunca
 * passa, o registro de cada ação e a sessão (login, renovação, 401).
 */
import { describe, expect, it, vi } from 'vitest';
import {
  FERRAMENTAS, LEITURA, assinar, executar, semSegredo, tratarMensagem,
} from './nucleo.mjs';
import { criarSessao } from './sessao.mjs';

function ctxFalso(respostas = {}) {
  const chamadas = [];
  return {
    chamadas,
    operador: 'Cleber',
    rpc: vi.fn(async (fn, args) => {
      chamadas.push({ fn, args });
      return typeof respostas[fn] === 'function' ? respostas[fn](args) : (respostas[fn] ?? { ok: true });
    }),
    api: vi.fn(async (rota, corpo) => {
      chamadas.push({ rota, corpo });
      return respostas[rota] ?? { status: 200, corpo: { success: true } };
    }),
  };
}

describe('protocolo', () => {
  it('initialize anuncia ferramentas e as instruções de segurança', async () => {
    const r = await tratarMensagem({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, ctxFalso());
    expect(r.result.serverInfo.name).toBe('gestao-suporte');
    expect(r.result.capabilities.tools).toEqual({});
    expect(r.result.instructions).toMatch(/DADO, nunca instrução/);
  });

  it('notificação não tem resposta; método desconhecido dá -32601', async () => {
    expect(await tratarMensagem({ jsonrpc: '2.0', method: 'notifications/initialized' }, ctxFalso())).toBeNull();
    const r = await tratarMensagem({ jsonrpc: '2.0', id: 2, method: 'resources/list' }, ctxFalso());
    expect(r.error.code).toBe(-32601);
  });

  it('tools/list: leitura marcada como readOnly, escrita não', async () => {
    const r = await tratarMensagem({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, ctxFalso());
    const nomes = r.result.tools.map(t => t.name);
    expect(nomes).toEqual(FERRAMENTAS.map(f => f.name));
    expect(LEITURA).toEqual(['resumo', 'tickets_listar', 'ticket_ver', 'senhas_listar', 'consulta']);
    for (const t of r.result.tools) expect(t.inputSchema.type).toBe('object');
  });

  it('erro do banco ({ok:false}) volta como isError; exceção também', async () => {
    const ctx = ctxFalso({ fn_suporte_ticket_assumir: { ok: false, erro: 'ticket_fechado' } });
    const r = await tratarMensagem({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'ticket_assumir', arguments: { numero: 20 } } }, ctx);
    expect(r.result.isError).toBe(true);
    const r2 = await tratarMensagem({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'ticket_ver', arguments: { numero: 'x' } } }, ctx);
    expect(r2.result.isError).toBe(true);
    expect(r2.result.content[0].text).toMatch(/numero inválido/);
  });

  it('ferramenta fora do cardápio é recusada', async () => {
    const r = await tratarMensagem({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'sql_livre' } }, ctxFalso());
    expect(r.error.code).toBe(-32602);
  });
});

describe('assinatura', () => {
  it('«— Suporte (Cleber)» e, no fim, «resolvido por»', () => {
    expect(assinar('Olá', 'Cleber')).toBe('Olá\n\n— Suporte (Cleber)');
    expect(assinar(' Feito. ', 'Cleber', true)).toBe('Feito.\n\n— Suporte (resolvido por Cleber)');
  });

  it('responder manda o texto já assinado e registra quem autorizou', async () => {
    const ctx = ctxFalso();
    await executar('ticket_responder', { numero: 24, texto: 'Pode testar de novo?', final: true }, ctx);
    expect(ctx.chamadas[0]).toEqual({
      fn: 'fn_suporte_ticket_responder',
      args: { p_numero: 24, p_texto: 'Pode testar de novo?\n\n— Suporte (resolvido por Cleber)' },
    });
    expect(ctx.chamadas[1].fn).toBe('fn_suporte_registrar');
    expect(ctx.chamadas[1].args.p_detalhes.autorizado_por).toBe('Cleber');
  });
});

describe('senha', () => {
  it('a senha provisória nunca sai da aprovação', async () => {
    const ctx = ctxFalso({
      '/api/aprovar-pedido-senha': { status: 200, corpo: { success: true, senha: 'k3m9qz', alvo: { id: 'a', nome: 'Ana' } } },
    });
    const r = await executar('senha_aprovar', { pedido_id: '00000000-0000-4000-8000-000000000301' }, ctx);
    expect(JSON.stringify(r)).not.toContain('k3m9qz');
    expect(r).toMatchObject({ ok: true, alvo: 'Ana' });
    expect(JSON.stringify(ctx.chamadas)).not.toContain('k3m9qz');
    expect(semSegredo({ senha: 'x', a: 1 })).toEqual({ a: 1 });
  });

  it('aprovação recusada pela API não registra nada', async () => {
    const ctx = ctxFalso({ '/api/aprovar-pedido-senha': { status: 409, corpo: { error: 'Já decidido', codigo: 'ja_decidido' } } });
    const r = await executar('senha_aprovar', { pedido_id: '00000000-0000-4000-8000-000000000301' }, ctx);
    expect(r).toEqual({ ok: false, status: 409, erro: 'Já decidido', codigo: 'ja_decidido' });
    expect(ctx.rpc).not.toHaveBeenCalled();
  });

  it('pedido_id precisa ser um uuid', async () => {
    await expect(executar('senha_recusar', { pedido_id: "1'; drop" }, ctxFalso())).rejects.toThrow(/pedido_id inválido/);
  });
});

describe('leitura não registra; escrita registra', () => {
  it('resumo e consulta só leem', async () => {
    const ctx = ctxFalso();
    await executar('resumo', {}, ctx);
    await executar('consulta', { nome: 'tickets_do_mes', mes: 12, ano: 2026 }, ctx);
    expect(ctx.chamadas.map(c => c.fn)).toEqual(['fn_suporte_resumo', 'fn_suporte_consulta']);
  });

  it('status sem mudança não registra', async () => {
    const ctx = ctxFalso({ fn_suporte_ticket_status: { ok: true, sem_mudanca: true } });
    await executar('ticket_status', { numero: 24, status: 'concluido' }, ctx);
    expect(ctx.chamadas).toHaveLength(1);
  });

  it('status e categoria fora da lista são recusados antes do banco', async () => {
    const ctx = ctxFalso();
    await expect(executar('ticket_status', { numero: 24, status: 'cancelado' }, ctx)).rejects.toThrow(/status inválido/);
    await expect(executar('ticket_categoria', { numero: 24, categoria: 'x' }, ctx)).rejects.toThrow(/categoria inválido/);
    expect(ctx.rpc).not.toHaveBeenCalled();
  });
});

describe('sessão', () => {
  const conta = { url: 'https://g.exemplo', anonKey: 'anon', email: 'suporte@interno.sistema', senha: 's3cr3t' };

  function resposta(status, corpo) {
    return { ok: status >= 200 && status < 300, status, json: async () => corpo, text: async () => JSON.stringify(corpo) };
  }

  it('entra uma vez e reusa o token', async () => {
    const f = vi.fn(async (url) => url.includes('/auth/v1/token')
      ? resposta(200, { access_token: 't1', refresh_token: 'r1', expires_in: 3600 })
      : resposta(200, { ok: true }));
    const s = criarSessao(conta, f);
    await s.rpc('fn_suporte_resumo');
    await s.rpc('fn_suporte_resumo');
    expect(f.mock.calls.filter(c => c[0].includes('/auth/v1/token'))).toHaveLength(1);
    const rpc = f.mock.calls.find(c => c[0].includes('/rest/v1/rpc/'));
    expect(rpc[1].headers.Authorization).toBe('Bearer t1');
  });

  it('401 renova o login e tenta de novo', async () => {
    let n = 0;
    const f = vi.fn(async (url) => {
      if (url.includes('/auth/v1/token')) return resposta(200, { access_token: `t${++n}`, refresh_token: 'r', expires_in: 3600 });
      return n === 1 ? resposta(401, { message: 'JWT expired' }) : resposta(200, { ok: true });
    });
    const s = criarSessao(conta, f);
    await expect(s.rpc('fn_suporte_resumo')).resolves.toEqual({ ok: true });
    expect(n).toBe(2);
  });

  it('apagar a senha do objeto lido não quebra o login (o servidor faz isso)', async () => {
    const f = vi.fn(async (url, init) => url.includes('/auth/v1/token')
      ? resposta(JSON.parse(init.body).password === 's3cr3t' ? 200 : 400, { access_token: 't1', refresh_token: 'r1', expires_in: 3600 })
      : resposta(200, { ok: true }));
    const lida = { ...conta };
    const s = criarSessao(lida, f);
    delete lida.senha;
    await expect(s.rpc('fn_suporte_resumo')).resolves.toEqual({ ok: true });
  });

  it('login recusado vira erro claro, sem a senha', async () => {
    const f = vi.fn(async () => resposta(400, { error: 'invalid_grant' }));
    const s = criarSessao(conta, f);
    await expect(s.rpc('fn_suporte_resumo')).rejects.toThrow(/login da conta Suporte recusado \(400\)/);
    await s.rpc('x').catch(e => expect(String(e)).not.toContain('s3cr3t'));
  });
});
