#!/usr/bin/env node
/**
 * tamanho-do-pacote.mjs — teto para o que o navegador baixa ao abrir o gestão.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Roda depois do `npm run build` (CI e local). Lê o dist/index.html, soma o
 * que ele carrega logo na abertura — os <script> e os modulepreload de
 * /assets/ (JS) e as folhas de estilo (CSS) — em gzip, e compara com o teto
 * de scripts/tamanho-do-pacote.json.
 *
 * - Passou do teto → reprova. Quem fez a PR decide: tirar o peso (import
 *   dinâmico, lazy) ou, se o peso é justo, subir o teto no JSON na mesma PR,
 *   com o motivo na descrição. A revisão vê o número mudar.
 * - Ficou mais de 10% abaixo do teto → passa, mas avisa para baixar o teto:
 *   folga parada vira peso novo sem ninguém ver (mesma ideia das catracas).
 *
 * Os pedaços que só carregam ao abrir uma tela (lazy) não contam aqui.
 *
 * Uso: node scripts/tamanho-do-pacote.mjs [pasta-do-build]   (padrão: dist)
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(process.argv[2] ?? 'dist');
const TETO = JSON.parse(readFileSync(path.join(AQUI, 'tamanho-do-pacote.json'), 'utf8'));

const html = readFileSync(path.join(DIST, 'index.html'), 'utf8');
const arquivos = [...new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map(m => m[1]))];
if (arquivos.length === 0) {
  console.error('tamanho-do-pacote: o index.html não chama nada de /assets/. O build está certo?');
  process.exit(1);
}

const kb = bytes => Math.round(bytes / 1024);
const soma = { js: 0, css: 0 };
const linhas = [];
for (const arquivo of arquivos) {
  const gz = gzipSync(readFileSync(path.join(DIST, arquivo)), { level: 9 }).length;
  const tipo = arquivo.endsWith('.css') ? 'css' : 'js';
  soma[tipo] += gz;
  linhas.push([kb(gz), arquivo]);
}
linhas.sort((a, b) => b[0] - a[0]);
console.log('Carregado na abertura (gzip):');
for (const [k, a] of linhas) console.log(`  ${String(k).padStart(5)} KB  ${a}`);

let reprovou = false;
for (const tipo of ['js', 'css']) {
  const chave = `${tipo}InicialGzipKB`;
  const teto = TETO[chave];
  const atual = kb(soma[tipo]);
  if (atual > teto) {
    reprovou = true;
    console.error(`\n✗ ${tipo.toUpperCase()} inicial: ${atual} KB, acima do teto de ${teto} KB.`);
    console.error('  Tire o peso da abertura (import dinâmico/lazy) ou, se for justo, suba');
    console.error(`  "${chave}" em scripts/tamanho-do-pacote.json nesta PR, com o motivo.`);
  } else if (atual < teto * 0.9) {
    console.log(`\n! ${tipo.toUpperCase()} inicial: ${atual} KB, bem abaixo do teto de ${teto} KB.`);
    console.log(`  Baixe "${chave}" para ${Math.ceil(atual * 1.05)} no JSON: folga parada vira peso novo.`);
  } else {
    console.log(`\n✓ ${tipo.toUpperCase()} inicial: ${atual} KB (teto ${teto} KB).`);
  }
}
process.exit(reprovou ? 1 : 0);
