/**
 * server/smtp.ts — um cliente SMTP mínimo, só com o Node (15/12/2026).
 *
 * O servidor do link único é um arquivo só, sem dependência em tempo de
 * execução (scripts/build-server.mjs). Para mandar os avisos por e-mail
 * (server/avisosEmail.ts) basta o básico do SMTP, então ele está aqui em vez
 * de um pacote novo:
 *
 *   - porta 465: TLS desde o começo (SMTP_SEGURO=true, o padrão para a 465);
 *   - porta 587/25: começa aberto e sobe para TLS com STARTTLS quando o
 *     servidor oferece. Sem STARTTLS e sem SMTP_SEGURO, só manda se
 *     SMTP_SEM_TLS=true (rede interna), para a senha não andar aberta;
 *   - AUTH PLAIN ou LOGIN, quando há usuário e senha.
 *
 * Texto puro em UTF-8, corpo em base64 (não precisa de dot-stuffing) e assunto
 * em RFC 2047. Uma conexão por e-mail: são poucos por dia.
 */
import { connect as tcpConnect, type Socket } from 'node:net';
import { connect as tlsConnect, type TLSSocket } from 'node:tls';
import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';

export interface ConfigSmtp {
  host: string;
  porta: number;
  /** TLS desde o começo (465). */
  seguro: boolean;
  /** Aceita mandar sem TLS nenhum (só para relay na rede interna). */
  semTls?: boolean;
  usuario?: string;
  senha?: string;
  /** Remetente, ex.: `Gestão de Acordos <avisos@bookplay.com.br>`. */
  de: string;
  /** Tempo máximo de cada resposta do servidor, em ms. */
  tempoLimiteMs?: number;
}

export interface Email {
  para: string[];
  assunto: string;
  texto: string;
}

export class ErroSmtp extends Error {}

/** `Nome <a@b>` → `a@b`; `a@b` → `a@b`. */
export function enderecoDe(texto: string): string {
  const m = /<([^>]+)>/.exec(texto);
  return (m ? m[1] : texto).trim();
}

const ENDERECO = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;

/** Lista separada por vírgula ou ponto e vírgula → endereços válidos. */
export function listaDeEnderecos(texto: string | undefined): string[] {
  return (texto ?? '')
    .split(/[,;]/)
    .map(s => enderecoDe(s))
    .filter(s => ENDERECO.test(s));
}

/** Cabeçalho em RFC 2047 quando tem algo fora do ASCII. */
export function codificarCabecalho(texto: string): string {
  const limpo = texto.replace(/[\r\n]+/g, ' ');
  if (/^[\x20-\x7e]*$/.test(limpo)) return limpo;
  return `=?UTF-8?B?${Buffer.from(limpo, 'utf8').toString('base64')}?=`;
}

/** O nome do remetente também pode ter acento: `Gestão <a@b>`. */
function cabecalhoDe(de: string): string {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(de);
  if (!m || !m[1]) return enderecoDe(de);
  const nome = m[1].replace(/^"|"$/g, '');
  return `${codificarCabecalho(nome)} <${m[2].trim()}>`;
}

/** A mensagem inteira (cabeçalhos + corpo), com CRLF e linhas de base64 de 76. */
export function montarMensagem(cfg: Pick<ConfigSmtp, 'de'>, email: Email, agora = new Date()): string {
  const dominio = enderecoDe(cfg.de).split('@')[1] || 'localhost';
  const corpo = Buffer.from(email.texto.replace(/\r?\n/g, '\r\n'), 'utf8').toString('base64');
  const linhas = corpo.match(/.{1,76}/g) ?? [''];
  return [
    `From: ${cabecalhoDe(cfg.de)}`,
    `To: ${email.para.join(', ')}`,
    `Subject: ${codificarCabecalho(email.assunto)}`,
    `Date: ${agora.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${randomUUID()}@${dominio}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'Auto-Submitted: auto-generated',
    '',
    ...linhas,
  ].join('\r\n');
}

/** Lê respostas do servidor, uma de cada vez (inclusive as de várias linhas). */
class Conversa {
  private buffer = '';
  private esperando: ((r: { codigo: number; texto: string } | Error) => void) | null = null;
  private erro: Error | null = null;
  socket: Socket | TLSSocket;
  private readonly tempoLimiteMs: number;

  constructor(socket: Socket | TLSSocket, tempoLimiteMs: number) {
    this.socket = socket;
    this.tempoLimiteMs = tempoLimiteMs;
    this.ligar(socket);
  }

  ligar(socket: Socket | TLSSocket): void {
    this.socket = socket;
    socket.setEncoding('utf8');
    socket.on('data', (d: string) => { this.buffer += d; this.tentar(); });
    socket.on('error', (e: Error) => this.falhar(e));
    socket.on('close', () => this.falhar(new ErroSmtp('O servidor de e-mail fechou a conexão.')));
  }

  private falhar(e: Error): void {
    if (!this.erro) this.erro = e;
    const cb = this.esperando;
    this.esperando = null;
    cb?.(e);
  }

  private tentar(): void {
    if (!this.esperando) return;
    const linhas = this.buffer.split('\r\n');
    for (let i = 0; i < linhas.length - 1; i++) {
      // A última linha da resposta tem espaço (ou nada) depois do código: `250 ok`.
      if (/^\d{3}(?: |$)/.test(linhas[i])) {
        const resposta = linhas.slice(0, i + 1);
        this.buffer = linhas.slice(i + 1).join('\r\n');
        const cb = this.esperando;
        this.esperando = null;
        cb({ codigo: Number(linhas[i].slice(0, 3)), texto: resposta.join('\n') });
        return;
      }
    }
  }

  resposta(): Promise<{ codigo: number; texto: string }> {
    if (this.erro) return Promise.reject(this.erro);
    return new Promise((ok, falha) => {
      const timer = setTimeout(() => {
        this.esperando = null;
        falha(new ErroSmtp('O servidor de e-mail demorou demais para responder.'));
        this.socket.destroy();
      }, this.tempoLimiteMs);
      this.esperando = r => {
        clearTimeout(timer);
        if (r instanceof Error) falha(r); else ok(r);
      };
      this.tentar();
    });
  }

  async comando(linha: string | null, esperado: number[], mostrar = linha ?? 'saudação'): Promise<string> {
    if (linha !== null) this.socket.write(`${linha}\r\n`);
    const r = await this.resposta();
    if (!esperado.includes(r.codigo)) {
      throw new ErroSmtp(`SMTP ${mostrar.split(' ')[0]}: ${r.texto.slice(0, 200)}`);
    }
    return r.texto;
  }
}

function abrir(cfg: ConfigSmtp): Promise<Socket | TLSSocket> {
  return new Promise((ok, falha) => {
    const s = cfg.seguro
      ? tlsConnect({ host: cfg.host, port: cfg.porta, servername: cfg.host }, () => ok(s))
      : tcpConnect({ host: cfg.host, port: cfg.porta }, () => ok(s));
    s.once('error', falha);
    s.setTimeout(cfg.tempoLimiteMs ?? 20_000, () => s.destroy(new ErroSmtp('Tempo esgotado ao conectar no servidor de e-mail.')));
  });
}

function subirTls(socket: Socket, host: string): Promise<TLSSocket> {
  return new Promise((ok, falha) => {
    socket.removeAllListeners('data');
    socket.removeAllListeners('error');
    socket.removeAllListeners('close');
    const s = tlsConnect({ socket, servername: host }, () => ok(s));
    s.once('error', falha);
  });
}

/** Manda um e-mail. Lança ErroSmtp com a resposta do servidor quando falha. */
export async function enviarEmail(cfg: ConfigSmtp, email: Email): Promise<void> {
  if (!email.para.length) throw new ErroSmtp('Nenhum destinatário.');
  const tempo = cfg.tempoLimiteMs ?? 20_000;
  const socket = await abrir(cfg);
  socket.setTimeout(0);
  const c = new Conversa(socket, tempo);
  const eu = hostname() || 'localhost';
  try {
    await c.comando(null, [220]);
    let ehlo = await c.comando(`EHLO ${eu}`, [250]);
    let comTls = cfg.seguro;

    if (!comTls && /STARTTLS/i.test(ehlo)) {
      await c.comando('STARTTLS', [220]);
      c.ligar(await subirTls(c.socket as Socket, cfg.host));
      comTls = true;
      ehlo = await c.comando(`EHLO ${eu}`, [250]);
    }
    if (!comTls && !cfg.semTls) {
      throw new ErroSmtp('O servidor de e-mail não oferece TLS. Use a porta 465 (SMTP_SEGURO=true) ou, só em rede interna, SMTP_SEM_TLS=true.');
    }

    if (cfg.usuario && cfg.senha) {
      if (/AUTH[^\n]*\bPLAIN\b/i.test(ehlo)) {
        const plain = Buffer.from(`\0${cfg.usuario}\0${cfg.senha}`, 'utf8').toString('base64');
        await c.comando(`AUTH PLAIN ${plain}`, [235], 'AUTH PLAIN');
      } else {
        await c.comando('AUTH LOGIN', [334]);
        await c.comando(Buffer.from(cfg.usuario, 'utf8').toString('base64'), [334], 'AUTH usuário');
        await c.comando(Buffer.from(cfg.senha, 'utf8').toString('base64'), [235], 'AUTH senha');
      }
    }

    await c.comando(`MAIL FROM:<${enderecoDe(cfg.de)}>`, [250]);
    for (const para of email.para) await c.comando(`RCPT TO:<${para}>`, [250, 251]);
    await c.comando('DATA', [354]);
    await c.comando(`${montarMensagem(cfg, email)}\r\n.`, [250], 'DATA corpo');
    await c.comando('QUIT', [221]).catch(() => undefined);
  } finally {
    c.socket.destroy();
  }
}
