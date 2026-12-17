import type { Plugin } from 'vite';

/**
 * Plugin de DESENVOLVIMENTO: o banco da Batalha Naval quando o gestão roda no
 * localhost. Um Postgres dentro do processo do Vite, com a migration real: várias
 * abas jogam a mesma partida, e a posição dos barcos não chega ao navegador nem
 * aqui. `apply: 'serve'`: não existe no build. Quem chama é
 * `src/pages/ModoTV/batalha/bancoLocal.ts`.
 *
 *   POST /__lab/batalha/rpc     { uid, nome, args, eu }
 *   GET  /__lab/batalha/sinais  ?desde=N&topicos=a,b  (no lugar do Realtime)
 *   POST /__lab/batalha/zerar
 */
export function labBatalha(): Plugin {
  return {
    name: 'lab-batalha',
    apply: 'serve',
    configureServer(server) {
      type Banco = typeof import('./lab-batalha-banco');
      let pronto: Promise<{ m: Banco; db: Awaited<ReturnType<Banco['criarBancoDaBatalha']>> }> | null = null;
      const abrir = () => {
        pronto ??= (async () => {
          const m = await import('./lab-batalha-banco');
          return { m, db: await m.criarBancoDaBatalha(server.config.root) };
        })();
        return pronto;
      };

      server.middlewares.use('/__lab/batalha', async (req, res) => {
        const url = new URL(req.url ?? '/', 'http://lab');
        const responder = (status: number, corpo: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(corpo ?? null));
        };
        try {
          if (url.pathname === '/zerar') { pronto = null; await abrir(); responder(200, { ok: true }); return; }
          const { m, db } = await abrir();
          if (url.pathname === '/sinais') {
            responder(200, await m.sinaisDesde(db, Number(url.searchParams.get('desde')) || 0, (url.searchParams.get('topicos') ?? '').split(',')));
            return;
          }
          if (url.pathname === '/rpc' && req.method === 'POST') {
            const partes: Buffer[] = [];
            for await (const c of req) partes.push(c as Buffer);
            const { uid, nome, args, eu } = JSON.parse(Buffer.concat(partes).toString('utf8'));
            await m.receber(db, eu ?? null, args?.p_painel ?? null);
            responder(200, await m.chamar(db, uid, nome, args));
            return;
          }
          responder(404, { erro: 'não existe' });
        } catch (e) {
          responder(400, { erro: e instanceof Error ? e.message : String(e) });
        }
      });
    },
  };
}
