/**
 * sessao.mjs — credencial e sessão da conta Suporte (MCP «gestao-suporte»).
 *
 * Credencial: `%USERPROFILE%\\.gestao-suporte\\conta.json`, escrito por
 * `guardar-conta.ps1`. A senha fica cifrada com DPAPI (só este usuário do
 * Windows, nesta máquina, abre); quem abre é o PowerShell, na hora.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ARQUIVO_CONTA = process.env.GESTAO_SUPORTE_CONTA || join(homedir(), '.gestao-suporte', 'conta.json');

/** Lê o conta.json e abre a senha (DPAPI) pelo PowerShell. */
export function lerConta(arquivo = ARQUIVO_CONTA) {
  let conta;
  try {
    conta = JSON.parse(readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`conta não configurada (${arquivo}). Rode scripts/suporte-mcp/guardar-conta.ps1.`);
  }
  for (const campo of ['url', 'anon_key', 'email', 'senha_dpapi']) {
    if (!conta[campo]) throw new Error(`conta.json sem «${campo}»`);
  }
  const ps = spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    '$s = [Console]::In.ReadToEnd().Trim() | ConvertTo-SecureString; ' +
    '$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); ' +
    'try { [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)) } ' +
    'finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }',
  ], { input: conta.senha_dpapi, encoding: 'utf8', windowsHide: true, timeout: 20000 });
  if (ps.status !== 0 || !ps.stdout) {
    throw new Error('não abriu a senha (DPAPI): o conta.json é de outro usuário do Windows ou está corrompido');
  }
  return {
    url: String(conta.url).replace(/\/+$/, ''),
    anonKey: conta.anon_key,
    email: conta.email,
    senha: ps.stdout,
    operador: conta.operador || 'Cleber',
  };
}

/** Sessão da conta: login, renovação e as duas portas (rpc e api). */
export function criarSessao(contaLida, fetchImpl = fetch) {
  // Cópia própria: quem chamou pode apagar a senha do objeto original depois.
  const conta = { url: contaLida.url, anonKey: contaLida.anonKey, email: contaLida.email, senha: contaLida.senha };
  let token = null;
  let refresh = null;
  let expiraEm = 0;

  async function entrar(tipo) {
    const corpo = tipo === 'refresh_token'
      ? { refresh_token: refresh }
      : { email: conta.email, password: conta.senha };
    const r = await fetchImpl(`${conta.url}/auth/v1/token?grant_type=${tipo}`, {
      method: 'POST',
      headers: { apikey: conta.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
    if (!r.ok) {
      if (tipo === 'refresh_token') return entrar('password');
      throw new Error(`login da conta Suporte recusado (${r.status})`);
    }
    const j = await r.json();
    token = j.access_token;
    refresh = j.refresh_token;
    expiraEm = Date.now() + (Number(j.expires_in) || 3600) * 1000 - 60_000;
  }

  async function garantir() {
    if (!token) await entrar('password');
    else if (Date.now() > expiraEm) await entrar(refresh ? 'refresh_token' : 'password');
  }

  async function comToken(fazer) {
    await garantir();
    let r = await fazer(token);
    if (r.status === 401) {
      token = null;
      await garantir();
      r = await fazer(token);
    }
    return r;
  }

  return {
    async rpc(fn, args = {}) {
      const r = await comToken(t => fetchImpl(`${conta.url}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: { apikey: conta.anonKey, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
      }));
      const texto = await r.text();
      let corpo = null;
      try { corpo = texto ? JSON.parse(texto) : null; } catch { corpo = texto; }
      if (!r.ok) {
        const msg = corpo && typeof corpo === 'object' ? corpo.message || corpo.hint || JSON.stringify(corpo) : String(corpo);
        throw new Error(`${fn}: ${r.status} ${msg}`);
      }
      return corpo;
    },
    async api(rota, corpo) {
      const r = await comToken(t => fetchImpl(`${conta.url}${rota}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
      }));
      const texto = await r.text();
      let j = null;
      try { j = texto ? JSON.parse(texto) : null; } catch { j = { error: texto.slice(0, 300) }; }
      return { status: r.status, corpo: j };
    },
  };
}
