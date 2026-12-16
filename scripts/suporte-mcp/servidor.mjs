#!/usr/bin/env node
/**
 * servidor.mjs — MCP «gestao-suporte» por stdio (conta Suporte, 16/12/2026).
 *
 * Entra no gestão como a conta Suporte (login normal do Supabase, pelo link
 * único) e oferece o cardápio de `nucleo.mjs`. Nada de service_role: o que a
 * conta faz passa pelas mesmas regras do app e fica no histórico como
 * «Suporte».
 *
 * Credencial: `%USERPROFILE%\.gestao-suporte\conta.json`, escrito por
 * `guardar-conta.ps1`. A senha fica cifrada com DPAPI (só este usuário do
 * Windows, nesta máquina, abre); a abertura é feita pelo PowerShell na hora.
 * Nada é impresso: stdout é o canal do MCP; o diagnóstico vai para stderr.
 */
import { createInterface } from 'node:readline';
import { tratarMensagem } from './nucleo.mjs';
import { criarSessao, lerConta } from './sessao.mjs';

function log(...partes) {
  process.stderr.write(`[gestao-suporte] ${partes.join(' ')}\n`);
}

async function principal() {
  let ctx = null;
  let erroConta = null;
  try {
    const conta = lerConta();
    const sessao = criarSessao(conta);
    ctx = { rpc: sessao.rpc, api: sessao.api, operador: conta.operador };
    delete conta.senha;
  } catch (e) {
    erroConta = e instanceof Error ? e.message : String(e);
    log('sem conta:', erroConta);
  }

  // Sem conta, o servidor sobe mesmo assim e cada ferramenta explica o porquê.
  const ctxSeguro = ctx ?? {
    operador: '',
    rpc: async () => { throw new Error(erroConta); },
    api: async () => { throw new Error(erroConta); },
  };

  // Respostas em andamento: a entrada fechar não pode cortar uma que ainda
  // está esperando o banco.
  const pendentes = new Set();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (linha) => {
    if (!linha.trim()) return;
    let msg;
    try {
      msg = JSON.parse(linha);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }) + '\n');
      return;
    }
    const p = tratarMensagem(msg, ctxSeguro)
      .then(resposta => { if (resposta) process.stdout.write(JSON.stringify(resposta) + '\n'); })
      .catch(e => log('falha ao responder:', e?.message ?? e))
      .finally(() => pendentes.delete(p));
    pendentes.add(p);
  });
  // Sem process.exit: no Windows ele derruba o libuv enquanto o stdin fecha.
  // Com a entrada fechada e as respostas entregues, o Node sai sozinho.
  rl.on('close', async () => {
    await Promise.allSettled([...pendentes]);
    process.exitCode = 0;
  });
}

principal().catch(e => { log('falhou:', e?.message ?? e); process.exit(1); });
