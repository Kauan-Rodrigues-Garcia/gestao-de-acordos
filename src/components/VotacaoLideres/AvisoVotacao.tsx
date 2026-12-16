/**
 * AvisoVotacao — quando o card da Votação da Liderança aparece (04/11/2026).
 *
 * Montado no `Layout`, para todo mundo logado. Pergunta ao banco:
 *   - `fn_votacao_lideranca_minha`: há votação aberta em que eu participo e
 *     ainda não votei? → card «Votar agora», que abre a votação de verdade;
 *   - `fn_votacao_lideranca_meus_resultados`: saiu resultado em que participei
 *     e eu ainda não vi? → card «Ver resultado».
 *   - só para o cargo diretoria (09/11/2026), `fn_votacao_lideranca_listar`:
 *     votação encerrada esperando a apuração → card «Abrir a apuração», que
 *     abre `ApuracaoDiretoria` (empates e «Liberar o resultado»). O super_admin
 *     faz isso por Configurações e não recebe o card.
 *   - o gerente (cargo gerencia) que administra os Destaques do setor
 *     (16/12/2026, o banco só lista os dele): com a votação aberta, card
 *     «Acompanhar», que abre o painel ao vivo (`PainelAoVivoDestaques`: a
 *     parcial, quem falta e «Encerrar»);
 *     encerrada, o mesmo «Abrir a apuração» da diretoria, com «Reabrir».
 *
 * Quem não participa de nada não vê nada. Banco sem a migration: o card não
 * aparece e não pergunta de novo até recarregar a página.
 *
 * Cuidado com o banco (a lição da Caça às Bruxas, 15/10/2026): pergunta a cada
 * 5 min com folga sorteada, e na volta à aba espera um tempo sorteado, para as
 * telas não chegarem todas juntas. Desde 05/11/2026: aba escondida não
 * pergunta (a volta à aba põe em dia), e a volta não pergunta de novo se a
 * última leitura foi há menos de 2 min.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import {
  encerrarVotacao, enviarVotos, faltaMigration, lerMeusResultados, lerMinhasVotacoes, lerResultado, listarVotacoes, mensagemDoErro,
  montarDoRetrato, regrasDoRetrato, resultadosDoRetrato, type ResultadoLiberado, type RetratoDaVotacao, type VotacaoNaLista,
} from './banco';
import { CardDaVotacao } from './CardDaVotacao';

// As telas grandes só carregam quando alguém clica: o card está em toda tela.
const TelaVotacao = lazy(() => import('./TelaVotacao').then(m => ({ default: m.TelaVotacao })));
const TelaResultado = lazy(() => import('./TelaResultado').then(m => ({ default: m.TelaResultado })));
const ApuracaoDiretoria = lazy(() => import('./ApuracaoDiretoria').then(m => ({ default: m.ApuracaoDiretoria })));
const PainelAoVivoDestaques = lazy(() => import('./PainelAoVivoDestaques').then(m => ({ default: m.PainelAoVivoDestaques })));

const INTERVALO_MS = 5 * 60_000;
const FOLGA_MS = 60_000;
const VOLTA_MS = 20_000;
/** Leitura mais recente que isto: a volta à aba não pergunta de novo. */
const RECENTE_MS = 2 * 60_000;

const ler = (chave: string) => { try { return localStorage.getItem(chave); } catch { return null; } };
const gravar = (chave: string, v: string) => { try { localStorage.setItem(chave, v); } catch { /* sem armazenamento: só nesta tela */ } };
const chaveVisto = (id: string) => `votacao-lideres:resultado-visto:${id}`;
const chaveMinimizado = (id: string) => `votacao-lideres:minimizado:${id}`;
/** O card de acompanhar minimiza à parte do de votar (a mesma votação). */
const idDoCard = (id: string, tipo: string) => (tipo === 'acompanhar' ? `${id}:acompanhar` : id);

/**
 * `acimaDoRodape`: só no app do celular (11/11/2026 — o card não existia lá e
 * os líderes não viam a votação). Ver `CardDaVotacao`.
 */
export function AvisoVotacao({ recuoEsquerda, acimaDoRodape }: { recuoEsquerda: number; acimaDoRodape?: number }) {
  const { perfil } = useAuth();
  const eu = perfil?.id ?? null;
  const ehDiretoria = perfil?.perfil === 'diretoria';
  // 16/12/2026: o gerente administra os Destaques do setor dele (o banco filtra).
  const ehGerente = perfil?.perfil === 'gerencia';
  const administra = ehDiretoria || ehGerente;
  const [abertas, setAbertas] = useState<RetratoDaVotacao[]>([]);
  const [resultados, setResultados] = useState<ResultadoLiberado[]>([]);
  const [vistos, setVistos] = useState<Set<string>>(new Set());
  const [minimizados, setMinimizados] = useState<Set<string>>(new Set());
  const [votando, setVotando] = useState<RetratoDaVotacao | null>(null);
  const [vendo, setVendo] = useState<{ titulo: string; retrato: RetratoDaVotacao } | null>(null);
  /** Só a diretoria: votações encerradas esperando a apuração. */
  const [aApurar, setAApurar] = useState<VotacaoNaLista[]>([]);
  const [apurando, setApurando] = useState<VotacaoNaLista | null>(null);
  /** Só o gerente dos Destaques: a votação aberta que ele acompanha. */
  const [aAcompanhar, setAAcompanhar] = useState<VotacaoNaLista[]>([]);
  const [acompanhando, setAcompanhando] = useState<VotacaoNaLista | null>(null);
  const semMigration = useRef(false);
  const ultimaLeitura = useRef(0);

  /** `forcar`: lê mesmo que a última leitura seja recente (depois de votar). */
  const carregar = useCallback(async (forcar = false) => {
    if (!eu || semMigration.current) return;
    if (!forcar && Date.now() - ultimaLeitura.current < RECENTE_MS) return;
    ultimaLeitura.current = Date.now();
    try {
      const [a, r, l] = await Promise.all([
        lerMinhasVotacoes(), lerMeusResultados(), administra ? listarVotacoes() : Promise.resolve([] as VotacaoNaLista[]),
      ]);
      setAbertas(a ?? []);
      setResultados(r ?? []);
      // Guardada (12/11/2026) não cobra a diretoria: está de lado de propósito.
      setAApurar((l ?? []).filter(v => v.estado === 'encerrada' && !v.guardada_em));
      setAAcompanhar(ehDiretoria ? [] : (l ?? []).filter(v => v.estado === 'aberta' && v.tipo === 'destaques'));
    } catch (e) {
      if (faltaMigration(e)) semMigration.current = true;
    }
  }, [eu, ehDiretoria, administra]);

  useEffect(() => {
    if (!eu) return;
    void carregar();
    let timer = 0;
    // Aba escondida não pergunta: ninguém está olhando, e a volta à aba põe em dia.
    const agendar = () => {
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void carregar();
        agendar();
      }, INTERVALO_MS + Math.random() * FOLGA_MS);
    };
    agendar();
    let volta = 0;
    const visivel = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(volta);
      volta = window.setTimeout(() => { void carregar(); }, Math.random() * VOLTA_MS);
    };
    document.addEventListener('visibilitychange', visivel);
    return () => { window.clearTimeout(timer); window.clearTimeout(volta); document.removeEventListener('visibilitychange', visivel); };
  }, [eu, carregar]);

  // O que mostrar: primeiro votar (se ainda não votou), depois resultado não visto.
  const aVotar = abertas.find(v => !v.enviado_em) ?? null;
  const aVer = resultados.find(r => !vistos.has(r.id) && ler(chaveVisto(r.id)) !== '1') ?? null;
  const apurar = aApurar[0] ?? null;
  const acompanhar = aAcompanhar[0] ?? null;
  const alvo = aVotar ? { tipo: 'votar' as const, id: aVotar.votacao.id, titulo: aVotar.votacao.titulo, tipoDaVotacao: regrasDoRetrato(aVotar).tipo }
    : apurar ? { tipo: 'apurar' as const, id: apurar.id, titulo: apurar.titulo, tipoDaVotacao: apurar.tipo ?? 'lideranca' }
    : acompanhar ? { tipo: 'acompanhar' as const, id: acompanhar.id, titulo: acompanhar.titulo, tipoDaVotacao: acompanhar.tipo ?? 'destaques' }
    : aVer ? { tipo: 'resultado' as const, id: aVer.id, titulo: aVer.titulo, tipoDaVotacao: aVer.tipo ?? 'lideranca' } : null;
  const idCard = alvo ? idDoCard(alvo.id, alvo.tipo) : '';
  const minimizado = !!alvo && (minimizados.has(idCard) || ler(chaveMinimizado(idCard)) === '1');

  const minimizar = (sim: boolean) => {
    if (!alvo) return;
    gravar(chaveMinimizado(idCard), sim ? '1' : '0');
    setMinimizados(m => { const n = new Set(m); if (sim) n.add(idCard); else n.delete(idCard); return n; });
  };
  const marcarVisto = (id: string) => { gravar(chaveVisto(id), '1'); setVistos(v => new Set(v).add(id)); };

  const abrir = async () => {
    if (!alvo) return;
    if (alvo.tipo === 'votar' && aVotar) { setVotando(aVotar); return; }
    if (alvo.tipo === 'apurar' && apurar) { setApurando(apurar); return; }
    if (alvo.tipo === 'acompanhar' && acompanhar) { setAcompanhando(acompanhar); return; }
    try {
      const retrato = await lerResultado(alvo.id);
      setVendo({ titulo: alvo.titulo, retrato });
      marcarVisto(alvo.id);
    } catch (e) {
      toast.error('Não deu para abrir o resultado', { description: mensagemDoErro(e) });
    }
  };

  const votacao = useMemo(() => (votando ? { ...montarDoRetrato(votando), ...regrasDoRetrato(votando) } : null), [votando]);
  const resultado = useMemo(() => {
    if (!vendo) return null;
    const { cedula, pessoas } = montarDoRetrato(vendo.retrato);
    return { cedula, pessoas, resultados: resultadosDoRetrato(vendo.retrato, cedula), tipo: regrasDoRetrato(vendo.retrato).tipo };
  }, [vendo]);

  if (!eu) return null;
  return (
    <Suspense fallback={null}>
      {alvo && !votando && !vendo && !apurando && !acompanhando && (
        <CardDaVotacao tipo={alvo.tipo} tipoDaVotacao={alvo.tipoDaVotacao} titulo={alvo.titulo} minimizado={minimizado} recuoEsquerda={recuoEsquerda} acimaDoRodape={acimaDoRodape}
          detalhe={alvo.tipo === 'acompanhar' && acompanhar ? `${acompanhar.votaram} de ${acompanhar.eleitores ?? acompanhar.participantes} já votaram` : undefined}
          onAbrir={() => { void abrir(); }} onMinimizar={() => minimizar(true)} onExpandir={() => minimizar(false)}
          onDispensar={alvo.tipo === 'resultado' ? () => marcarVisto(alvo.id) : undefined} />
      )}
      {votando && votacao && (
        <TelaVotacao modo="real" cedula={votacao.cedula} pessoas={votacao.pessoas} eleitorId={eu} semente={0}
          tipo={votacao.tipo} umPorCandidato={votacao.umPorCandidato} umTitulo={votacao.umTitulo} nomeEleitor={perfil?.nome ?? undefined}
          titulo={votando.votacao.titulo}
          rascunhoChave={`votacao-lideres:rascunho-voto:${votando.votacao.id}:${eu}`}
          onEnviar={async (meus, comecouEm) => {
            try { await enviarVotos(votando.votacao.id, meus, comecouEm); }
            catch (e) { throw new Error(mensagemDoErro(e)); }
            setAbertas(a => a.map(v => (v.votacao.id === votando.votacao.id ? { ...v, enviado_em: new Date().toISOString() } : v)));
          }}
          onFechar={() => { setVotando(null); void carregar(true); }} />
      )}
      {apurando && (
        <ApuracaoDiretoria votacaoId={apurando.id} titulo={apurando.titulo}
          onFechar={() => { setApurando(null); void carregar(true); }}
          onLiberado={() => { setApurando(null); void carregar(true); }}
          onReaberto={!ehDiretoria && apurando.tipo === 'destaques' ? () => { setApurando(null); void carregar(true); } : undefined} />
      )}
      {acompanhando && (
        <PainelAoVivoDestaques votacaoId={acompanhando.id} titulo={acompanhando.titulo}
          onFechar={() => { setAcompanhando(null); void carregar(true); }}
          onEncerrar={async () => {
            await encerrarVotacao(acompanhando.id);
            toast.success('Votação encerrada', { description: 'Agora é a apuração: decida os empates e libere o resultado.' });
            setAcompanhando(null);
            void carregar(true);
          }} />
      )}
      {vendo && resultado && (
        <TelaResultado titulo={vendo.titulo} cedula={resultado.cedula} resultados={resultado.resultados} pessoas={resultado.pessoas}
          tipo={resultado.tipo} onFechar={() => setVendo(null)} />
      )}
    </Suspense>
  );
}
