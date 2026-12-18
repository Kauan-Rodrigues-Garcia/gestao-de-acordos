/**
 * video-para-web.mjs — a versão leve de um vídeo, para tocar no Gestão.
 *
 *   node scripts/video-para-web.mjs <entrada.mp4> [saida.mp4] [--60]
 *
 * H.264 1080p a 30 quadros (`--60` mantém 60), com teto de bitrate: o filme
 * pronto do Remotion sai em 60 quadros e ~9,5 Mbps, pesado para o computador
 * fraco e para a rede. Usa o ffmpeg do PATH e metade dos processadores.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { cpus } from 'node:os';

const args = process.argv.slice(2);
const sessenta = args.includes('--60');
const [entrada, saida = entrada?.replace(/\.mp4$/i, ' (web).mp4')] = args.filter(a => a !== '--60');
if (!entrada || !existsSync(entrada)) { console.error('Uso: node scripts/video-para-web.mjs <entrada.mp4> [saida.mp4] [--60]'); process.exit(1); }
if (saida === entrada) { console.error('A saída não pode ser o próprio arquivo de entrada.'); process.exit(1); }

const teto = sessenta ? 5500 : 4000;
const r = spawnSync('ffmpeg', [
  '-y', '-hide_banner', '-loglevel', 'error', '-stats', '-i', entrada,
  '-vf', `scale='min(1920,iw)':-2,fps=${sessenta ? 60 : 30}`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-maxrate', `${teto}k`, '-bufsize', `${teto * 2}k`,
  '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-threads', String(Math.max(1, Math.floor(cpus().length / 2))),
  '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', saida,
], { stdio: 'inherit' });
if (r.error) { console.error('Não achei o ffmpeg no PATH.'); process.exit(1); }
if (r.status !== 0) process.exit(r.status ?? 1);
const mb = f => `${Math.round(statSync(f).size / 1e6)} MB`;
console.info(`${mb(entrada)} → ${mb(saida)}: ${saida}`);
