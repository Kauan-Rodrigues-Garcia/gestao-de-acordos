// @vitest-environment node
/**
 * Avisos por e-mail: o texto (assunto fixo, sem segredo), a rodada (pega o
 * lote, manda, fecha) e o cliente SMTP contra um servidor de mentira.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server, type AddressInfo } from 'node:net';
import { configDoAmbiente, montarAviso, precisaAvisar, rodada, type Aviso, type ConfigAvisos } from './avisosEmail';
import { codificarCabecalho, enviarEmail, listaDeEnderecos } from './smtp';

const senha: Aviso = {
  id: 1, tipo: 'senha', criado_em: '2026-12-15T13:05:00Z', status: 'pendente',
  solicitante: 'Ana Líder', solicitante_setor: 'Play 5', alvo: 'João Operador',
  alvo_cargo: 'operador', alvo_setor: 'Play 5', marca: 'BookPlay',
};
const ticket: Aviso = {
  id: 2, tipo: 'ticket', criado_em: '2026-12-15T13:05:00Z', status: 'aberto', numero: 42,
  assunto: 'Acordo não aparece', categoria: 'erro', prioridade: 'alta',
  solicitante: 'Bia', solicitante_setor: 'Marília 1', marca: 'PaguePlay',
};

const transferencia: Aviso = {
  id: 5, tipo: 'transferencia', criado_em: '2026-12-16T15:00:00Z', status: 'pendente', direcao: 'tirar',
  solicitante: 'Carla Gerente', solicitante_cargo: 'gerencia', solicitante_setor: 'Play 1',
  origem: 'Play 1', destino: 'Play 2', pessoas: 7,
  nomes: ['Ana', 'Bruno', 'Caio', 'Duda', 'Edu'], marca: 'BookPlay',
};

describe('montarAviso', () => {
  it('transferência: quantas pessoas, de onde para onde, até 5 nomes e link do canal', () => {
    const e = montarAviso(transferencia as never, 'https://gestao.exemplo.com.br');
    expect(e.assunto).toBe('[Gestão] Transferência: 7 pessoas de Play 1 para Play 2 (BookPlay)');
    expect(e.texto).toContain('Carla Gerente (gerencia, Play 1) pediu para tirar 7 pessoas: de Play 1 para Play 2.');
    expect(e.texto).toContain('Quem: Ana, Bruno, Caio, Duda, Edu e mais 2');
    expect(e.texto).toContain('https://gestao.exemplo.com.br/#/transferencias');
    expect(e.texto).toContain('16/12/2026 às 12:00');
  });

  it('transferência de uma pessoa, trazendo, sem link', () => {
    const e = montarAviso({ ...transferencia, direcao: 'trazer', pessoas: 1, nomes: ['Ana'] } as never);
    expect(e.assunto).toBe('[Gestão] Transferência: 1 pessoa de Play 1 para Play 2 (BookPlay)');
    expect(e.texto).toContain('pediu para trazer 1 pessoa');
    expect(e.texto).toContain('Quem: Ana\n');
    expect(e.texto).toContain('canal «Transferências»');
  });

  it('reset de senha: assunto fixo, link da tela de Senhas, horário de Brasília', () => {
    const e = montarAviso(senha as never, 'https://gestao.exemplo.com.br/');
    expect(e.assunto).toBe('[Gestão] Reset de senha: João Operador (BookPlay)');
    expect(e.texto).toContain('Ana Líder (Play 5) pediu o reset de senha de João Operador (operador, Play 5).');
    expect(e.texto).toContain('https://gestao.exemplo.com.br/#/senhas');
    expect(e.texto).toContain('15/12/2026 às 10:05');
  });

  it('ticket: número, prioridade e assunto no assunto do e-mail', () => {
    const e = montarAviso(ticket as never, 'https://gestao.exemplo.com.br');
    expect(e.assunto).toBe('[Gestão] Ticket #42 (alta): Acordo não aparece (PaguePlay)');
    expect(e.texto).toContain('https://gestao.exemplo.com.br/#/tickets');
  });

  it('sem APP_URL válido, aponta a tela pelo nome', () => {
    expect(montarAviso(senha as never, 'javascript:alert(1)').texto).toContain('canal «Senhas»');
  });

  it('quebra de linha no nome não vira cabeçalho novo', () => {
    const e = montarAviso({ ...senha, alvo: 'X\r\nBcc: a@b.c' } as never);
    expect(e.assunto).not.toMatch(/[\r\n]/);
  });
});

describe('precisaAvisar', () => {
  it('reset decidido e ticket cancelado não avisam; pedido apagado também não', () => {
    expect(precisaAvisar(senha)).toBe(true);
    expect(precisaAvisar({ ...senha, status: 'aprovado' } as Aviso)).toBe(false);
    expect(precisaAvisar(ticket)).toBe(true);
    expect(precisaAvisar({ ...ticket, status: 'cancelado' } as Aviso)).toBe(false);
    expect(precisaAvisar({ id: 3, tipo: 'senha', sumiu: true })).toBe(false);
  });

  it('transferência só avisa pendente; tipo desconhecido não avisa', () => {
    expect(precisaAvisar(transferencia)).toBe(true);
    expect(precisaAvisar({ ...transferencia, status: 'concluido' } as Aviso)).toBe(false);
    expect(precisaAvisar({ ...transferencia, status: 'cancelado' } as Aviso)).toBe(false);
    expect(precisaAvisar({ id: 9, tipo: 'outra_coisa', status: 'pendente' } as unknown as Aviso)).toBe(false);
  });
});

describe('configDoAmbiente', () => {
  it('desligado sem destinatário ou sem SMTP', () => {
    expect(configDoAmbiente({})).toEqual({ faltando: 'AVISOS_EMAIL_PARA' });
    expect(configDoAmbiente({ AVISOS_EMAIL_PARA: 'a@b.com' })).toEqual({ faltando: 'SMTP_HOST' });
  });
  it('usuário sem senha fica desligado (não gasta as tentativas)', () => {
    expect(configDoAmbiente({
      AVISOS_EMAIL_PARA: 'a@b.com', SMTP_HOST: 'smtp.x', SMTP_USUARIO: 'u@x.com',
      SUPABASE_URL: 'http://sb', SUPABASE_SERVICE_ROLE_KEY: 'k',
    })).toEqual({ faltando: 'SMTP_SENHA' });
  });
  it('465 é TLS direto; remetente cai no usuário', () => {
    const c = configDoAmbiente({
      AVISOS_EMAIL_PARA: 'a@b.com, Nome <c@d.com>; lixo', SMTP_HOST: 'smtp.x', SMTP_USUARIO: 'u@x.com', SMTP_SENHA: 's',
      SUPABASE_URL: 'http://127.0.0.1:3000/', SUPABASE_SERVICE_ROLE_KEY: 'k',
    }) as ConfigAvisos;
    expect(c.para).toEqual(['a@b.com', 'c@d.com']);
    expect(c.smtp).toMatchObject({ porta: 465, seguro: true, de: 'Gestão de Acordos <u@x.com>' });
    expect(c.supabaseUrl).toBe('http://127.0.0.1:3000');
  });
});

describe('rodada', () => {
  it('manda o que precisa, fecha tudo e guarda o erro do que falhou', async () => {
    const chamadas: Array<{ nome: string; corpo: unknown }> = [];
    const buscar = (async (url: string, init: { body: string }) => {
      const nome = url.split('/').pop() ?? '';
      chamadas.push({ nome, corpo: JSON.parse(init.body) });
      const lote: Aviso[] = [senha, { ...ticket, status: 'cancelado' } as Aviso, { ...senha, id: 4 } as Aviso];
      return new Response(nome === 'fn_aviso_email_pegar_lote' ? JSON.stringify(lote) : '', { status: 200 });
    }) as unknown as typeof fetch;
    const enviados: string[] = [];
    const enviar = async (_c: unknown, e: { assunto: string }) => {
      if (enviados.length === 1) throw new Error('caiu');
      enviados.push(e.assunto);
    };
    const cfg = configDoAmbiente({
      AVISOS_EMAIL_PARA: 'a@b.com', SMTP_HOST: 'h', SMTP_USUARIO: 'u@x.com', SMTP_SENHA: 's',
      SUPABASE_URL: 'http://sb', SUPABASE_SERVICE_ROLE_KEY: 'k',
    }) as ConfigAvisos;
    expect(await rodada(cfg, enviar as never, buscar)).toBe(1);
    expect(chamadas.filter(c => c.nome === 'fn_aviso_email_concluir').map(c => c.corpo)).toEqual([
      { p_id: 1, p_erro: null },
      { p_id: 2, p_erro: null },
      { p_id: 4, p_erro: 'caiu' },
    ]);
  });
});

describe('smtp', () => {
  let servidor: Server;
  let porta: number;
  const recebido: string[] = [];

  beforeAll(async () => {
    servidor = createServer(s => {
      let dados = false;
      let buffer = '';
      s.write('220 teste\r\n');
      s.on('data', d => {
        buffer += d.toString();
        let i: number;
        while ((i = buffer.indexOf('\r\n')) >= 0) {
          const linha = buffer.slice(0, i);
          buffer = buffer.slice(i + 2);
          recebido.push(linha);
          if (dados) {
            if (linha === '.') { dados = false; s.write('250 ok\r\n'); }
            continue;
          }
          if (linha.startsWith('EHLO')) s.write('250-teste\r\n250 AUTH PLAIN LOGIN\r\n');
          else if (linha.startsWith('AUTH PLAIN')) s.write('235 ok\r\n');
          else if (linha.startsWith('MAIL') || linha.startsWith('RCPT')) s.write('250 ok\r\n');
          else if (linha === 'DATA') { dados = true; s.write('354 vai\r\n'); }
          else if (linha === 'QUIT') { s.write('221 tchau\r\n'); s.end(); }
          else s.write('500 ?\r\n');
        }
      });
    });
    await new Promise<void>(ok => servidor.listen(0, '127.0.0.1', () => ok()));
    porta = (servidor.address() as AddressInfo).port;
  });
  afterAll(() => new Promise<void>(ok => servidor.close(() => ok())));

  it('recusa mandar sem TLS, a não ser que seja permitido', async () => {
    await expect(enviarEmail(
      { host: '127.0.0.1', porta, seguro: false, de: 'a@b.com' },
      { para: ['c@d.com'], assunto: 'x', texto: 'y' },
    )).rejects.toThrow(/TLS/);
  });

  it('conversa até o fim e codifica o assunto com acento', async () => {
    recebido.length = 0;
    await enviarEmail(
      { host: '127.0.0.1', porta, seguro: false, semTls: true, usuario: 'u', senha: 's', de: 'Gestão <a@b.com>' },
      { para: ['c@d.com'], assunto: '[Gestão] Ticket #1', texto: 'linha\n.ponto' },
    );
    expect(recebido).toContain('MAIL FROM:<a@b.com>');
    expect(recebido).toContain('RCPT TO:<c@d.com>');
    expect(recebido).toContain(`Subject: ${codificarCabecalho('[Gestão] Ticket #1')}`);
    expect(recebido.at(-1)).toBe('QUIT');
  });

  it('listaDeEnderecos ignora o que não é endereço', () => {
    expect(listaDeEnderecos(' x@y.com ;; nada, <z@w.com.br>')).toEqual(['x@y.com', 'z@w.com.br']);
  });
});
