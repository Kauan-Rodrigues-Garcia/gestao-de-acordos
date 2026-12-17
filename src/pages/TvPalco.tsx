/**
 * TvPalco.tsx — a tela que fica na parede (`/tv`). Modo TV 2, 27/10/2026.
 *
 * Roda no PC ligado à TV, o dia inteiro, sem ninguém na frente e SEM LOGIN.
 *
 * ## Como ela entra
 *
 * Na primeira vez, pede um código (`fn_tv_conexao_nova`) e mostra os 6 dígitos
 * em tela cheia. O líder digita o código no Gestão (Modo TV → Conectar TV) e
 * a TV passa a mostrar o painel dele. O que fica no navegador é só um token,
 * que abre os números daquele painel e nada mais. Desconectar no Gestão apaga
 * o token no banco; a TV percebe na próxima leitura e volta para o código.
 *
 * ## As garantias da TV antiga, mantidas
 *
 * 1. Rede caiu: continua mostrando o último painel bom, com um aviso no canto.
 * 2. Tela sempre acesa: `wakeLock`, re-pedido quando a aba volta a aparecer.
 * 3. Faltou luz: o atalho reabre `/tv`, o token está no navegador, e ela volta
 *    sozinha para o mesmo painel.
 * 4. Tela cheia (18/11/2026): qualquer toque ou tecla põe; o atalho da TV
 *    (`ModoTV/telaCheia.tsx`) abre o Chrome em quiosque, sem ninguém tocar.
 *
 * ## Tempo real sem peso
 *
 * Publicar, fixar ou soltar chega na hora: o banco avisa pelo tópico público
 * `tv-painel:<id>` (20261027190000) e a TV relê. Como rede de segurança, a
 * cada 10 s ela faz a pergunta curta (`fn_tv_versao`: «o painel mudou?»), uma
 * busca por índice. Os números ela relê a cada 30 s, e o banco os
 * guarda por 1 minuto (`tv_numeros_cache`): dez TVs no mesmo setor custam um
 * cálculo por minuto. O relatório que entra aparece em até ~1 min e meio.
 *
 * Ao fechar a página, `pagehide` avisa o banco (`fn_tv_sair`), e a montagem
 * mostra «página fechada» sem esperar o sinal de vida vencer.
 *
 * `/tv?demo=1` mostra um painel de mentira, sem banco (`&tema=oceano`).
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Rodizio } from './ModoTV/Rodizio';
import { AvisoTelaCheia } from './ModoTV/AvisoTelaCheia';
import { PalcoTv } from './ModoTV/TelaTv';
import { avisarTokenDaTv } from '@/components/DesafioCobranca/tokenDaTv';
import { CORES } from './ModoTV/cores';
import { numerosDemo, painelDemo, simularRelatorio } from './ModoTV/demo';
import { avisarSaida, pedirCodigo, versaoTv, verTv } from './ModoTV/servico';
import { diferencaDoServidor } from './ModoTV/relogio';
import { supabase } from '@/lib/supabase';
import type { NumerosTv, Painel } from './ModoTV/tipos';
import { BingoTv } from './ModoTV/bingo/BingoTv';
import { useTemaBingo } from './ModoTV/bingo/temas';
import { useBingoNaTv } from './ModoTV/bingo/useBingoNaTv';
import { useBingoDemo } from './ModoTV/bingo/demo';
import type { EstadoBingo, TemaBingoId } from './ModoTV/bingo/tipos';
import { useBatalhaNaTv } from './ModoTV/batalha/useBatalhaNaTv';
import { LOCAL } from './ModoTV/batalha/bancoLocal';
import { CHAVE_TOKEN_TV as CHAVE_TOKEN, PARAM_TOKEN_TV, tokenDaTvValido } from '@/lib/despedida/tv';

/** Só baixa no PC da TV que tem batalha aberta. */
const BatalhaTv = lazy(() => import('./ModoTV/batalha/BatalhaTv'));

/**
 * «O painel mudou?» — rede de segurança do aviso do banco, que é o que chega na
 * hora. Era 3 s (43 mil perguntas por dia na auditoria de RAM de 09/11/2026);
 * com o aviso funcionando ela quase nunca acha nada, então 10 s bastam: canal
 * caído, a mudança aparece em até 10 s em vez de 3.
 */
const PERGUNTA_CURTA_MS = 10_000;
/** Os números, mesmo sem mudança no painel. */
const LEITURA_CONECTADA_MS = 30_000;
const LEITURA_AGUARDANDO_MS = 4_000;

function lerToken(): string | null {
  try { return localStorage.getItem(CHAVE_TOKEN); } catch { return null; }
}
function gravarToken(t: string | null): void {
  try {
    if (t) localStorage.setItem(CHAVE_TOKEN, t);
    else localStorage.removeItem(CHAVE_TOKEN);
  } catch { /* sem armazenamento: pareia de novo a cada abertura */ }
}

type Estado =
  | { tipo: 'iniciando' }
  | { tipo: 'codigo'; codigo: string; expiraEm: string }
  | { tipo: 'painel'; painel: Painel; numeros: NumerosTv | null };

export default function TvPalco() {
  const [params, setParams] = useSearchParams();
  // Virada (dez/2026): a TV que abriu no link antigo chega com o token no
  // endereço (`lib/despedida/tv.ts`). Adota antes da primeira leitura, só se
  // esta TV ainda não foi pareada aqui, e tira o token do endereço.
  const entrar = params.get(PARAM_TOKEN_TV);
  useState(() => { if (tokenDaTvValido(entrar) && !lerToken()) gravarToken(entrar); });
  useEffect(() => {
    if (entrar === null) return;
    const p = new URLSearchParams(params);
    p.delete(PARAM_TOKEN_TV);
    setParams(p, { replace: true });
  }, [entrar]); // eslint-disable-line react-hooks/exhaustive-deps
  if (params.get('demo') === '1' && params.get('bingo') === '1') {
    return <BingoDemo tema={(params.get('tema') as TemaBingoId | null) ?? 'chiclete'} inicio={Number(params.get('pedras')) || 0} />;
  }
  if (LOCAL && params.get('demo') === '1' && params.get('batalha')) return <BatalhaLocal painelId={params.get('batalha')!} />;
  if (params.get('demo') === '1') {
    const tela = Number(params.get('tela'));
    return <TvDemo tema={params.get('tema')} vivo={params.get('vivo') === '1'} fixarEm={Number.isInteger(tela) && tela > 0 ? tela - 1 : null} />;
  }
  return <TvPareada />;
}

function TvDemo({ tema, fixarEm, vivo }: { tema: string | null; fixarEm: number | null; vivo: boolean }) {
  useTelaSempreAcesa();
  const [numeros, setNumeros] = useState(numerosDemo);
  const painel = useMemo(() => painelDemo(tema), [tema]);

  // `&vivo=1`: entra dinheiro a cada 12 s, para ver os números, as barras e o
  // ranking andarem como andam quando chega relatório.
  useEffect(() => {
    if (!vivo) return;
    const t = setInterval(() => setNumeros(n => simularRelatorio(n)), 12_000);
    return () => clearInterval(t);
  }, [vivo]);
  return (
    <div style={{ position: 'fixed', inset: 0, cursor: 'none' }}>
      <Rodizio key={tema ?? ''} painel={painel} numeros={numeros} fixarEm={fixarEm} style={{ position: 'absolute', inset: 0 }} />
      <AvisoTelaCheia />
    </div>
  );
}

/**
 * O Bingo em cima do rodízio (20261030200000): partida aberta no painel passa
 * por cima de tudo, até de tela fixa. Enquanto o tema baixa, o rodízio segue.
 */
function BingoNaParede({ estado, diferencaMs }: { estado: EstadoBingo; diferencaMs?: number }) {
  const tema = useTemaBingo(estado.partida.tema);
  if (!tema) return null;
  return <BingoTv estado={estado} tema={tema} diferencaMs={diferencaMs} style={{ position: 'absolute', inset: 0 }} />;
}

/** `/#/tv?demo=1&bingo=1&tema=bloco&pedras=7`: o Bingo andando sozinho, sem banco. */
function BingoDemo({ tema, inicio }: { tema: TemaBingoId; inicio: number }) {
  useTelaSempreAcesa();
  const estado = useBingoDemo(tema, inicio);
  return (
    <div style={{ position: 'fixed', inset: 0, cursor: 'none', background: CORES.noite.fundo }}>
      <BingoNaParede estado={estado} />
      <AvisoTelaCheia />
    </div>
  );
}

/** Só no `npm run dev`: a TV do painel, com a batalha do banco deste computador. */
function BatalhaLocal({ painelId }: { painelId: string }) {
  const { estado, token, mira, noAr, aplicar } = useBatalhaNaTv(null, painelId);
  return (
    <div style={{ position: 'fixed', inset: 0, background: CORES.noite.fundo }}>
      {estado && token
        ? <Suspense fallback={null}><BatalhaTv estado={estado} token={token} mira={mira} noAr={noAr} aplicar={aplicar} style={{ position: 'absolute', inset: 0 }} /></Suspense>
        : <Rodizio painel={painelDemo(null)} numeros={numerosDemo()} fixarEm={null} style={{ position: 'absolute', inset: 0 }} />}
      <AvisoTelaCheia />
    </div>
  );
}

function TvPareada() {
  useTelaSempreAcesa();
  const [estado, setEstado] = useState<Estado>({ tipo: 'iniciando' });
  const [offline, setOffline] = useState(false);
  const vivo = useRef(true);

  // O que a parede está mostrando agora, para a pergunta curta comparar.
  const versaoNaParede = useRef<string | null>(null);
  const ultimaLeituraCheia = useRef(0);
  // Hora do banco − hora deste PC: o rodízio da TV e o da prévia contam pelo
  // mesmo relógio (`relogio.ts`).
  const [diferencaMs, setDiferencaMs] = useState(0);
  // O aviso do banco chegou: leitura cheia agora, sem esperar a próxima volta.
  const acordar = useRef<() => void>(() => {});

  const ler = useCallback(async (): Promise<number> => {
    try {
      let token = lerToken();
      // O Desafio Cobrança lê os números dele pelo token desta TV.
      avisarTokenDaTv(token);
      if (!token) {
        const novo = await pedirCodigo();
        gravarToken(novo.token);
        token = novo.token;
        versaoNaParede.current = null;
        setEstado({ tipo: 'codigo', codigo: novo.codigo, expiraEm: novo.expira_em });
        setOffline(false);
        return LEITURA_AGUARDANDO_MS;
      }

      // Já com painel: a pergunta curta. Só lê tudo se o painel mudou ou se os
      // números estão com mais de 30 s.
      if (versaoNaParede.current && Date.now() - ultimaLeituraCheia.current < LEITURA_CONECTADA_MS) {
        const v = await versaoTv(token);
        setOffline(false);
        const dif = v.estado === 'conectada' ? diferencaDoServidor(v.agora) : null;
        if (dif != null) setDiferencaMs(atual => (Math.abs(atual - dif) > 400 ? dif : atual));
        if (v.estado === 'conectada' && v.versao === versaoNaParede.current) return PERGUNTA_CURTA_MS;
        if (v.estado === 'desconhecida') { gravarToken(null); versaoNaParede.current = null; return 500; }
      }

      const r = await verTv(token);
      setOffline(false);
      if (r.estado === 'conectada') {
        versaoNaParede.current = r.painel.atualizado_em ?? null;
        ultimaLeituraCheia.current = Date.now();
        const dif = diferencaDoServidor(r.agora);
        // Só troca por diferença que importa: oscilar 50 ms a cada leitura
        // faria o rodízio recalcular à toa.
        if (dif != null) setDiferencaMs(atual => (Math.abs(atual - dif) > 400 ? dif : atual));
        // Número nulo (cálculo falhou) não apaga o que já está na parede.
        setEstado(atual => ({
          tipo: 'painel',
          painel: r.painel,
          numeros: r.numeros ?? (atual.tipo === 'painel' ? atual.numeros : null),
        }));
        return PERGUNTA_CURTA_MS;
      }
      versaoNaParede.current = null;
      if (r.estado === 'aguardando') {
        setEstado({ tipo: 'codigo', codigo: r.codigo, expiraEm: r.expira_em });
        return LEITURA_AGUARDANDO_MS;
      }
      // Desconectada no Gestão, ou código vencido: pede outro.
      gravarToken(null);
      return 500;
    } catch {
      // Rede ou banco fora: segura a última tela boa.
      setOffline(true);
      return LEITURA_CONECTADA_MS / 2;
    }
  }, []);

  useEffect(() => {
    vivo.current = true;
    let t: ReturnType<typeof setTimeout>;
    let lendo = false;
    let deNovo = false;
    const rodar = async () => {
      clearTimeout(t);
      if (lendo) { deNovo = true; return; }
      lendo = true;
      const espera = await ler();
      lendo = false;
      if (!vivo.current) return;
      if (deNovo) { deNovo = false; void rodar(); return; }
      t = setTimeout(rodar, espera);
    };
    acordar.current = () => {
      // Força a leitura CHEIA: a versão nova vem nela.
      ultimaLeituraCheia.current = 0;
      void rodar();
    };
    void rodar();
    return () => { vivo.current = false; clearTimeout(t); acordar.current = () => {}; };
  }, [ler]);

  /*
   * O aviso do banco (`fn_tv_avisar_tvs`, 20261027190000): publicou, fixou,
   * soltou, excluiu ou desconectou — a TV relê na hora. Tópico PÚBLICO porque
   * a TV não tem sessão; o que trafega é só a versão. `supabase.channel` direto
   * e não `assinarTabela`: o helper do app só fala com canal privado. Se o
   * canal cair, a pergunta curta de 10 s segura.
   */
  const painelId = estado.tipo === 'painel' ? estado.painel.id : null;
  const { estado: bingo, aoAviso: avisoBingo } = useBingoNaTv(painelId ? lerToken() : null, painelId);
  const avisoBingoRef = useRef(avisoBingo);
  avisoBingoRef.current = avisoBingo;
  // A Batalha Naval (20261217160000) passa na frente do rodízio e do bingo.
  const { estado: batalha, token: tokenDaTv, mira, noAr, aplicar: aplicarBatalha, aoAviso: avisoBatalha } = useBatalhaNaTv(painelId ? lerToken() : null, painelId);
  useEffect(() => {
    if (!painelId) return;
    const canal = supabase
      .channel(`tv-painel:${painelId}`)
      .on('broadcast', { event: 'mudou' }, () => acordar.current())
      // O Bingo (20261030200000): a pedra vem dentro do aviso.
      .on('broadcast', { event: 'bingo' }, (m: { payload?: Record<string, unknown> }) => avisoBingoRef.current(m.payload ?? {}))
      .on('broadcast', { event: 'batalha' }, (m: { payload?: Record<string, unknown> }) => avisoBatalha(m.payload ?? {}))
      .subscribe();
    return () => { void supabase.removeChannel(canal); };
  }, [painelId, avisoBatalha]);

  // Fechou a aba, desligou o PC pelo botão: a montagem fica sabendo na hora.
  useEffect(() => {
    const aoSair = () => { const t = lerToken(); if (t) avisarSaida(t); };
    window.addEventListener('pagehide', aoSair);
    return () => window.removeEventListener('pagehide', aoSair);
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, cursor: batalha ? 'default' : 'none', background: CORES.noite.fundo }}>
      {/* Com jogo no ar o rodízio sai de cena: o PC da TV não desenha os dois. */}
      {estado.tipo === 'painel' && !bingo && !batalha && (
        <Rodizio painel={estado.painel} numeros={estado.numeros} diferencaMs={diferencaMs} style={{ position: 'absolute', inset: 0 }} />
      )}
      {estado.tipo === 'painel' && bingo && !batalha && <BingoNaParede estado={bingo} diferencaMs={diferencaMs} />}
      {estado.tipo === 'painel' && batalha && tokenDaTv && (
        <Suspense fallback={null}>
          <BatalhaTv estado={batalha} token={tokenDaTv} mira={mira} noAr={noAr} aplicar={aplicarBatalha} style={{ position: 'absolute', inset: 0 }} />
        </Suspense>
      )}
      {estado.tipo === 'codigo' && <TelaCodigo codigo={estado.codigo} expiraEm={estado.expiraEm} />}
      {estado.tipo === 'iniciando' && (
        <PalcoTv tema="noite" style={{ position: 'absolute', inset: 0 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, color: CORES.noite.suave }}>
            Ligando a TV…
          </div>
        </PalcoTv>
      )}
      {/* Ninguém aperta F11 na TV: o primeiro toque ou tecla põe em tela cheia. */}
      <AvisoTelaCheia />
      {offline && (
        <div style={{
          position: 'absolute', right: 24, bottom: 20, display: 'flex', alignItems: 'center', gap: 10,
          background: 'rgba(0,0,0,.55)', borderRadius: 999, padding: '8px 18px',
          color: '#e8a33d', fontSize: 18, fontWeight: 600,
        }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#e8a33d' }} />
          Reconectando…
        </div>
      )}
    </div>
  );
}

function TelaCodigo({ codigo, expiraEm }: { codigo: string; expiraEm: string }) {
  const c = CORES.noite;
  const [, tique] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tique(x => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const restam = Math.max(0, Math.floor((new Date(expiraEm).getTime() - Date.now()) / 1000));
  const mm = String(Math.floor(restam / 60)).padStart(2, '0');
  const ss = String(restam % 60).padStart(2, '0');

  return (
    <PalcoTv tema="noite" style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 44, color: c.suave, fontWeight: 600 }}>Conecte esta TV a um painel</div>
        <div style={{ fontSize: 300, fontWeight: 800, letterSpacing: 40, margin: '40px 0 30px', paddingLeft: 40, color: c.texto }}>
          {codigo.slice(0, 3)}<span style={{ color: c.destaque }}>{codigo.slice(3)}</span>
        </div>
        <div style={{ fontSize: 40, color: c.texto, textAlign: 'center', lineHeight: 1.5 }}>
          No Gestão, abra <b style={{ color: c.destaque }}>Modo TV</b>, escolha o painel e clique em <b style={{ color: c.destaque }}>Conectar TV</b>.
        </div>
        <div style={{ fontSize: 30, color: c.suave, marginTop: 40 }}>O código troca sozinho em {mm}:{ss}</div>
      </div>
    </PalcoTv>
  );
}

/** A tela não apaga: o navegador solta o bloqueio ao esconder a aba, então re-pede na volta. */
function useTelaSempreAcesa() {
  useEffect(() => {
    interface Sentinela { release: () => Promise<void> }
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinela> } };
    if (!nav.wakeLock) return;
    let trava: Sentinela | null = null;
    let vivo = true;
    const pedir = async () => {
      try { trava = await nav.wakeLock!.request('screen'); } catch { /* sem suporte ou aba oculta */ }
    };
    void pedir();
    const aoVoltar = () => { if (vivo && document.visibilityState === 'visible') void pedir(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', aoVoltar);
      void trava?.release().catch(() => {});
    };
  }, []);
}
