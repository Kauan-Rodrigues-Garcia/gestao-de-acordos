/**
 * server/main.ts — sobe o servidor do link único (Coolify). Ver `server/app.ts`.
 *
 *   npm run build && npm run build:server && npm run start
 *
 * Porta: `PORT` (padrão 3000). Pasta do site: `DIST_DIR` (padrão `dist/`).
 *
 * Supabase pelo mesmo endereço (ver `ROTAS_SUPABASE` em app.ts):
 *   SUPABASE_PROXY_ALVO  para onde repassar, ex.: http://192.168.4.104
 *   SUPABASE_PROXY_HOST  Host que o Traefik espera, ex.: supabase-acordos.bookplay.local
 * Com o repasse ligado e sem SUPABASE_URL, as funções de `api/` usam o próprio
 * servidor (http://127.0.0.1:PORT) para chegar no Supabase.
 * As funções de `api/` leem as próprias variáveis (SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY, SUPABASE_PUBLISHABLE_KEY, GIPHY_API_KEY…).
 *
 * Avisos por e-mail (reset de senha e ticket novo): `server/avisosEmail.ts`.
 * Só ligam com AVISOS_EMAIL_PARA e SMTP_HOST; as outras variáveis estão lá.
 */
import path from 'node:path';
import { criarServidor, type FuncaoDaApi } from './app';
import { iniciarAvisosEmail } from './avisosEmail';
import alterarSenha from '../api/alterar-senha';
import aprovarPedidoSenha from '../api/aprovar-pedido-senha';
import clima from '../api/clima';
import criarUsuario from '../api/criar-usuario';
import gifs from '../api/gifs';
import impersonarUsuario from '../api/impersonar-usuario';
import localizarIps from '../api/localizar-ips';

/** Uma linha por arquivo de `api/`. Arquivo novo lá precisa entrar aqui. */
export const ROTAS: Readonly<Record<string, FuncaoDaApi>> = {
  'alterar-senha': alterarSenha,
  'aprovar-pedido-senha': aprovarPedidoSenha,
  clima,
  'criar-usuario': criarUsuario,
  gifs,
  'impersonar-usuario': impersonarUsuario,
  'localizar-ips': localizarIps,
};

const porta = Number(process.env.PORT) || 3000;
const dist = process.env.DIST_DIR || path.resolve(process.cwd(), 'dist');

const alvoSupabase = process.env.SUPABASE_PROXY_ALVO?.trim();
const supabase = alvoSupabase
  ? { alvo: alvoSupabase.replace(/\/+$/, ''), host: process.env.SUPABASE_PROXY_HOST?.trim() || undefined }
  : null;
if (supabase && !process.env.SUPABASE_URL) process.env.SUPABASE_URL = `http://127.0.0.1:${porta}`;

const servidor = criarServidor({ dist, rotas: ROTAS, supabase });
servidor.listen(porta, '0.0.0.0', () => {
  console.info(`[servidor] no ar na porta ${porta}, site em ${dist}${supabase ? `, Supabase repassado para ${supabase.alvo}` : ''}`);
});

const pararAvisos = iniciarAvisosEmail(process.env);

for (const sinal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sinal, () => {
    pararAvisos();
    servidor.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
