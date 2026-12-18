/**
 * Laboratório da Retrospectiva 2026 — `npm run dev` e abrir
 * http://localhost:8080/lab-retrospectiva.html. Sem login e sem banco: nada
 * grava, e o vídeo é o de `public/retrospectiva/` (só neste computador).
 *
 *   (nada)      a capa, como abre para todo mundo (só minimiza, não fecha)
 *   ?mini       começa minimizada, de 0:42
 *   ?fim        direto na caixa de texto do fim
 *   ?baixando   o vídeo ainda não estava no computador: prepara no clique
 *   ?nome=Ana   o nome de quem assiste (padrão Kauan; `?nome=` sem nome)
 *   ?painel     a configuração, com ações de mentira que andam de verdade
 *   ?pilula     só o botão que fica no pé do Gestão
 */
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import '@/index.css';
import { PlayerRetrospectiva } from './PlayerRetrospectiva';
import { PilulaRetrospectiva } from './AvisoRetrospectiva';
import { PainelRetrospectivaVisual, type AcoesDoPainel } from './PainelRetrospectiva';
import type { PainelRetro } from './banco';

const VIDEO_LOCAL = '/retrospectiva/retrospectiva-2026.mp4';
const busca = new URLSearchParams(location.search);
const nome = busca.has('nome') ? (busca.get('nome') ?? '') : 'Kauan';
const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

const agora = () => new Date().toISOString();
const SETORES = ['Play 1', 'Play 2', 'Receptivo', 'Jornada', 'Conecta Play', 'Marília Digital'].map((n, i) => ({ id: `s${i}`, nome: n }));
const VAZIO: PainelRetro = {
  agora: agora(), liberado_em: null, video: null, carregar_desde: null, janela_min: 30, setores_marcados: null, setores: SETORES,
  publico: 312, prontos: 0, carregando: 0, com_erro: 0, abriram: 0, ate_o_fim: 0, faltam: [], respostas: [],
};
const FALTAM: PainelRetro['faltam'] = [
  { nome: 'Pessoa de exemplo 1', setor: 'Play 1', partes: 9, erro: null, em: agora() },
  { nome: 'Pessoa de exemplo 2', setor: 'Receptivo', partes: 3, erro: 'sem_espaco', em: agora() },
  { nome: 'Pessoa de exemplo 3', setor: 'Jornada', partes: null, erro: null, em: null },
];

async function montarDoArquivo(aoAndar: (f: number) => void): Promise<string> {
  if (busca.has('baixando')) for (let i = 1; i <= 20; i++) { await espera(200); aoAndar(i / 20); }
  const r = await fetch(VIDEO_LOCAL);
  if (!r.ok || !r.headers.get('content-type')?.startsWith('video/')) throw new Error('Falta public/retrospectiva/retrospectiva-2026.mp4');
  return URL.createObjectURL(await r.blob());
}

function Player({ podeFechar = false, onFechar }: { podeFechar?: boolean; onFechar: () => void }) {
  return (
    <PlayerRetrospectiva
      nome={nome} montar={montarDoArquivo} jaCarregado={!busca.has('baixando')} podeFechar={podeFechar}
      inicio={busca.has('mini') ? { t: 42, mini: true, canto: null } : null} comecarNoFim={busca.has('fim')}
      onEnviar={async t => { console.info('[lab] texto para 2027 (não grava):', t); await espera(600); }}
      onFechar={onFechar}
    />
  );
}

function LabPainel() {
  const [painel, setPainel] = useState(VAZIO);
  const [vendo, setVendo] = useState(false);
  const acoes = useMemo<AcoesDoPainel>(() => {
    const mudar = (p: Partial<PainelRetro>) => setPainel(a => ({ ...a, ...p, agora: agora() }));
    return {
      atualizar: async () => setPainel(a => (a.carregar_desde && a.prontos < a.publico
        ? { ...a, agora: agora(), prontos: Math.min(a.publico, a.prontos + 78), carregando: 20, com_erro: 1, faltam: FALTAM } : { ...a, agora: agora() })),
      assistir: () => setVendo(true),
      enviar: async (arquivo, aoAndar) => {
        for (let i = 1; i <= 20; i++) { await espera(80); aoAndar(i / 20); }
        mudar({ video: { versao: 'v', partes: 20, bytes: arquivo.size, parte_bytes: 4194304, arquivo: arquivo.name, duracao_s: 184, enviado_em: agora() } });
      },
      carregar: async (ligar, janela_min, setores_marcados) => mudar(ligar ? { carregar_desde: agora(), janela_min, setores_marcados } : { carregar_desde: null, prontos: 0 }),
      liberar: async (sim, quando) => mudar({ liberado_em: sim ? quando ?? agora() : null }),
    };
  }, []);
  return (
    <>
      <PainelRetrospectivaVisual painel={painel} acoes={acoes} />
      {vendo && <Player podeFechar onFechar={() => setVendo(false)} />}
    </>
  );
}

function Lab() {
  const [aberto, setAberto] = useState(!busca.has('pilula'));
  const [cliques, setCliques] = useState(0);
  if (busca.has('painel')) return <div className="mx-auto min-h-screen max-w-4xl bg-background p-6"><LabPainel /></div>;
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      <h1 className="text-xl font-semibold">Gestão de mentira</h1>
      <p className="text-sm text-muted-foreground">Prévia da Retrospectiva 2026, sem banco. Minimize o vídeo e use a página.</p>
      <button type="button" className="mt-4 rounded-md border border-border px-3 py-2 text-sm" onClick={() => setCliques(c => c + 1)}>Trabalhar ({cliques})</button>
      <input className="ml-3 h-9 rounded-md border border-border bg-background px-3 text-sm" placeholder="Digite à vontade" />
      {!aberto && <PilulaRetrospectiva rotulo="assistir" onAbrir={() => setAberto(true)} />}
      {aberto && <Player onFechar={() => setAberto(false)} />}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Lab /><Toaster richColors position="top-right" /></StrictMode>);
