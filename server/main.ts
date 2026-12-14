/**
 * server/main.ts — sobe o servidor do link único (Coolify). Ver `server/app.ts`.
 *
 *   npm run build && npm run build:server && npm run start
 *
 * Porta: `PORT` (padrão 3000). Pasta do site: `DIST_DIR` (padrão `dist/`).
 * As funções de `api/` leem as próprias variáveis (SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY, SUPABASE_PUBLISHABLE_KEY, GIPHY_API_KEY…).
 */
import path from 'node:path';
import { criarServidor, type FuncaoDaApi } from './app';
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

const servidor = criarServidor({ dist, rotas: ROTAS });
servidor.listen(porta, '0.0.0.0', () => {
  console.info(`[servidor] no ar na porta ${porta}, site em ${dist}`);
});

for (const sinal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sinal, () => {
    servidor.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
