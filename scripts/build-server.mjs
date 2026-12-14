// Empacota o servidor do link único (server/main.ts + api/) num arquivo só,
// sem dependência em tempo de execução: dist-server/server.mjs.
// Uso: npm run build:server   (depois do `npm run build`, que gera o dist/).
import { build } from 'esbuild';

await build({
  entryPoints: ['server/main.ts'],
  outfile: 'dist-server/server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: true,
  logLevel: 'info',
  // Pacote CommonJS que use `require` dentro do bundle ESM.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
