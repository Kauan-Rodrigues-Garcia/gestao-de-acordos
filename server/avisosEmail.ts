/**
 * server/avisosEmail.ts — avisos por e-mail de reset de senha, ticket novo
 * (pedido do Cleber, 15/12/2026) e pedido de transferência de setor (16/12).
 *
 * O banco enfileira (migrations 20261215150000_avisos_por_email.sql e
 * 20261216180000_avisos_email_transferencia.sql: gatilhos em `senha_pedidos`,
 * `tickets` e `transferencia_pedidos` gravam em `avisos_email`). Aqui, a cada
 * minuto, o servidor pega um lote com a service_role, manda um e-mail por
 * aviso e fecha. Dois contêineres no ar ao mesmo tempo não duplicam: o lote
 * fica reservado no banco.
 *
 * ## O e-mail
 *
 * Um por pedido, com assunto fixo para filtrar:
 *
 *   [Gestão] Reset de senha: <de quem> (<marca>)
 *   [Gestão] Ticket #<número> (<prioridade>): <assunto> (<marca>)
 *   [Gestão] Transferência: <N pessoas> de <origem> para <destino> (<marca>)
 *
 * O corpo diz quem pediu, de qual setor, a marca, quando (horário de Brasília)
 * e o link da tela (Senhas, Tickets ou Transferências). NUNCA vai senha,
 * token, link de reset, motivo do pedido nem descrição do ticket.
 *
 * Reset que já foi decidido (aprovado, recusado, cancelado) antes de o e-mail
 * sair não vira e-mail: não tem mais nada a fazer. Ticket cancelado e
 * transferência concluída ou cancelada também não.
 *
 * ## Variáveis (no Coolify, no serviço do link único)
 *
 *   AVISOS_EMAIL_PARA    destinatários, separados por vírgula (obrigatória)
 *   SMTP_HOST            servidor de e-mail (obrigatória)
 *   SMTP_PORTA           padrão 465
 *   SMTP_SEGURO          TLS desde o começo; padrão true na 465, false nas outras
 *   SMTP_SEM_TLS         true só para relay na rede interna sem TLS
 *   SMTP_USUARIO         usuário do SMTP
 *   SMTP_SENHA           senha do SMTP (de app, no Gmail/Google Workspace)
 *   SMTP_DE              remetente; padrão o SMTP_USUARIO
 *   APP_URL              endereço do site, para o link (ex.: https://gestaodeacordos.bookplay.com.br)
 *   AVISOS_EMAIL_INTERVALO_S  padrão 60
 *
 * Sem AVISOS_EMAIL_PARA ou SMTP_HOST, nada roda (e o log diz isso uma vez).
 * Também usa SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY, como as funções de `api/`.
 */
import { enviarEmail, listaDeEnderecos, type ConfigSmtp, type Email } from './smtp';

export interface AvisoSenha {
  id: number;
  tipo: 'senha';
  criado_em?: string;
  status?: string;
  solicitante?: string | null;
  solicitante_setor?: string | null;
  alvo?: string | null;
  alvo_cargo?: string | null;
  alvo_setor?: string | null;
  marca?: string | null;
}

export interface AvisoTicket {
  id: number;
  tipo: 'ticket';
  criado_em?: string;
  status?: string;
  numero?: number | null;
  assunto?: string | null;
  categoria?: string | null;
  prioridade?: string | null;
  solicitante?: string | null;
  solicitante_setor?: string | null;
  marca?: string | null;
}

export interface AvisoTransferencia {
  id: number;
  tipo: 'transferencia';
  criado_em?: string;
  status?: string;
  direcao?: 'tirar' | 'trazer' | string | null;
  solicitante?: string | null;
  solicitante_cargo?: string | null;
  solicitante_setor?: string | null;
  origem?: string | null;
  destino?: string | null;
  pessoas?: number | null;
  nomes?: string[] | null;
  marca?: string | null;
}

export interface AvisoSumido {
  id: number;
  tipo: string;
  sumiu: true;
}

export type AvisoPedido = AvisoSenha | AvisoTicket | AvisoTransferencia;
export type Aviso = AvisoPedido | AvisoSumido;

export const PREFIXO_ASSUNTO = '[Gestão]';

/** Rotas do app (HashRouter): `src/lib/index.ts`. */
const ROTA = { senha: '/senhas', ticket: '/tickets', transferencia: '/transferencias' } as const;

function sumiu(a: Aviso): a is AvisoSumido {
  return (a as AvisoSumido).sumiu === true;
}

/**
 * Ainda tem o que fazer? Reset decidido, ticket cancelado e transferência já
 * concluída ou cancelada não avisam. Tipo desconhecido também não.
 */
export function precisaAvisar(a: Aviso): boolean {
  if (sumiu(a)) return false;
  if (a.tipo === 'senha') return a.status === undefined || a.status === 'pendente' || a.status === 'executando';
  if (a.tipo === 'transferencia') return a.status === undefined || a.status === 'pendente';
  if (a.tipo === 'ticket') return a.status !== 'cancelado';
  return false;
}

export function quandoEmBrasilia(iso: string | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(d).replace(',', ' às');
}

function limpo(v: string | null | undefined, max = 120): string {
  return (v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function link(appUrl: string | undefined, rota: string): string | null {
  const base = (appUrl ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) return null;
  return `${base}/#${rota}`;
}

/** O e-mail de um aviso (sem destinatário). */
export function montarAviso(a: AvisoPedido, appUrl?: string): Omit<Email, 'para'> {
  const marca = limpo(a.marca) || 'sem marca';
  const quem = limpo(a.solicitante) || 'alguém';
  const setor = limpo(a.solicitante_setor) || 'sem setor';
  const quando = quandoEmBrasilia(a.criado_em);

  if (a.tipo === 'transferencia') {
    const n = Math.max(0, Number(a.pessoas) || 0);
    const pessoas = n === 1 ? '1 pessoa' : `${n} pessoas`;
    const origem = limpo(a.origem) || 'sem setor';
    const destino = limpo(a.destino) || 'sem setor';
    const nomes = (a.nomes ?? []).map(x => limpo(x, 60)).filter(Boolean).slice(0, 5);
    const resto = n - nomes.length;
    const listaNomes = nomes.length ? `${nomes.join(', ')}${resto > 0 ? ` e mais ${resto}` : ''}` : '';
    const verbo = a.direcao === 'trazer' ? 'trazer' : 'tirar';
    const cargo = limpo(a.solicitante_cargo);
    const url = link(appUrl, ROTA.transferencia);
    return {
      assunto: `${PREFIXO_ASSUNTO} Transferência: ${pessoas} de ${origem} para ${destino} (${marca})`,
      texto: [
        `${quem} (${[cargo, setor].filter(Boolean).join(', ')}) pediu para ${verbo} ${pessoas}: de ${origem} para ${destino}.`,
        ...(listaNomes ? ['', `Quem: ${listaNomes}`] : []),
        '',
        `Marca: ${marca}`,
        `Pedido em: ${quando} (horário de Brasília)`,
        '',
        url ? `Para aprovar ou recusar: ${url}` : 'Para aprovar ou recusar: canal «Transferências» do chat no Gestão de Acordos.',
        '',
        '— Aviso automático do Gestão de Acordos.',
      ].join('\n'),
    };
  }

  if (a.tipo === 'senha') {
    const alvo = limpo(a.alvo) || 'uma pessoa';
    const alvoDetalhe = [limpo(a.alvo_cargo), limpo(a.alvo_setor)].filter(Boolean).join(', ');
    const url = link(appUrl, ROTA.senha);
    return {
      assunto: `${PREFIXO_ASSUNTO} Reset de senha: ${alvo} (${marca})`,
      texto: [
        `${quem} (${setor}) pediu o reset de senha de ${alvo}${alvoDetalhe ? ` (${alvoDetalhe})` : ''}.`,
        '',
        `Marca: ${marca}`,
        `Pedido em: ${quando} (horário de Brasília)`,
        '',
        url ? `Para aprovar ou recusar: ${url}` : 'Para aprovar ou recusar: canal «Senhas» do chat no Gestão de Acordos.',
        '',
        'A senha nova só aparece no sistema, para quem pediu, depois da aprovação.',
        '— Aviso automático do Gestão de Acordos.',
      ].join('\n'),
    };
  }

  const numero = a.numero != null ? `#${a.numero}` : '';
  const prioridade = limpo(a.prioridade) || 'normal';
  const assunto = limpo(a.assunto, 100) || 'sem assunto';
  const url = link(appUrl, ROTA.ticket);
  return {
    assunto: `${PREFIXO_ASSUNTO} Ticket ${numero} (${prioridade}): ${assunto} (${marca})`.replace(/\s+/g, ' '),
    texto: [
      `${quem} (${setor}) abriu o ticket ${numero}: ${assunto}.`.replace(/\s+/g, ' '),
      '',
      `Categoria: ${limpo(a.categoria) || '—'}`,
      `Prioridade: ${prioridade}`,
      `Marca: ${marca}`,
      `Aberto em: ${quando} (horário de Brasília)`,
      '',
      url ? `Para ver o ticket: ${url}` : 'Para ver o ticket: aba «Tickets» do Gestão de Acordos.',
      '',
      '— Aviso automático do Gestão de Acordos.',
    ].join('\n'),
  };
}

export interface ConfigAvisos {
  para: string[];
  smtp: ConfigSmtp;
  supabaseUrl: string;
  serviceKey: string;
  appUrl?: string;
  intervaloMs: number;
}

/** Lê as variáveis. Quando falta algo, `{ faltando }` com o nome da variável. */
export function configDoAmbiente(env: NodeJS.ProcessEnv): ConfigAvisos | { faltando: string } {
  const para = listaDeEnderecos(env.AVISOS_EMAIL_PARA);
  const host = env.SMTP_HOST?.trim();
  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!para.length) return { faltando: 'AVISOS_EMAIL_PARA' };
  if (!host) return { faltando: 'SMTP_HOST' };
  if (!supabaseUrl || !serviceKey) return { faltando: 'SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY' };

  const porta = Number(env.SMTP_PORTA) || 465;
  const seguro = env.SMTP_SEGURO ? env.SMTP_SEGURO === 'true' : porta === 465;
  const usuario = env.SMTP_USUARIO?.trim() || undefined;
  // Usuário sem senha: o servidor recusaria o login e cada aviso gastaria as 5
  // tentativas à toa. Fica desligado até a senha entrar.
  if (usuario && !env.SMTP_SENHA) return { faltando: 'SMTP_SENHA' };
  const de = env.SMTP_DE?.trim() || (usuario ? `Gestão de Acordos <${usuario}>` : '');
  if (!de) return { faltando: 'SMTP_DE' };
  const intervaloS = Number(env.AVISOS_EMAIL_INTERVALO_S) || 60;

  return {
    para,
    smtp: { host, porta, seguro, semTls: env.SMTP_SEM_TLS === 'true', usuario, senha: env.SMTP_SENHA || undefined, de },
    supabaseUrl,
    serviceKey,
    appUrl: env.APP_URL,
    intervaloMs: Math.max(15, Math.min(intervaloS, 3600)) * 1000,
  };
}

type Enviar = (cfg: ConfigSmtp, email: Email) => Promise<void>;

/** Uma rodada: pega o lote, manda, fecha. Devolve quantos e-mails saíram. */
export async function rodada(cfg: ConfigAvisos, enviar: Enviar = enviarEmail, buscar: typeof fetch = fetch): Promise<number> {
  const cab = {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
    'Content-Type': 'application/json',
  };
  const rpc = (nome: string, args: Record<string, unknown>) =>
    buscar(`${cfg.supabaseUrl}/rest/v1/rpc/${nome}`, { method: 'POST', headers: cab, body: JSON.stringify(args) });

  const r = await rpc('fn_aviso_email_pegar_lote', { p_limite: 20 });
  if (!r.ok) {
    const txt = (await r.text().catch(() => '')).slice(0, 200);
    if (r.status === 404 || /could not find the function/i.test(txt)) {
      throw new Error('Migration 20261215150000_avisos_por_email pendente — aplique no banco.');
    }
    throw new Error(`fn_aviso_email_pegar_lote ${r.status}: ${txt}`);
  }
  const lote = ((await r.json()) ?? []) as Aviso[];

  let enviados = 0;
  for (const aviso of lote) {
    let erro: string | null = null;
    if (precisaAvisar(aviso)) {
      try {
        await enviar(cfg.smtp, { para: cfg.para, ...montarAviso(aviso as AvisoPedido, cfg.appUrl) });
        enviados++;
      } catch (e) {
        erro = e instanceof Error ? e.message : String(e);
        console.error(`[avisos-email] aviso ${aviso.id} (${aviso.tipo}) falhou: ${erro}`);
      }
    }
    await rpc('fn_aviso_email_concluir', { p_id: aviso.id, p_erro: erro }).catch((e: unknown) => {
      console.error(`[avisos-email] não fechou o aviso ${aviso.id}:`, e instanceof Error ? e.message : e);
    });
  }
  return enviados;
}

/** Liga o relógio dos avisos. Devolve a função que desliga. */
export function iniciarAvisosEmail(env: NodeJS.ProcessEnv = process.env): () => void {
  const cfg = configDoAmbiente(env);
  if ('faltando' in cfg) {
    console.info(`[avisos-email] desligado (falta ${cfg.faltando}).`);
    return () => undefined;
  }
  console.info(`[avisos-email] ligado: ${cfg.para.length} destinatário(s), a cada ${cfg.intervaloMs / 1000} s.`);

  let rodando = false;
  let ultimoErro = '';
  const tique = async () => {
    if (rodando) return;
    rodando = true;
    try {
      const n = await rodada(cfg);
      if (n) console.info(`[avisos-email] ${n} e-mail(s) enviado(s).`);
      ultimoErro = '';
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // O mesmo erro a cada minuto só entra no log uma vez.
      if (msg !== ultimoErro) console.error('[avisos-email]', msg);
      ultimoErro = msg;
    } finally {
      rodando = false;
    }
  };
  const primeiro = setTimeout(() => void tique(), 10_000);
  const relogio = setInterval(() => void tique(), cfg.intervaloMs);
  primeiro.unref();
  relogio.unref();
  return () => { clearTimeout(primeiro); clearInterval(relogio); };
}
