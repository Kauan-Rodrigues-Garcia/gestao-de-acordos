/**
 * Laboratório da virada — `npm run dev` e abrir /lab-virada.html.
 *
 * Sem login e sem banco: `?aba=analitico` (a roda-gigante, padrão),
 * `?aba=acordos` (a ceia no chalé) ou `?aba=dashboard` (o céu da virada).
 * `?tema=dark`, `?leve=1` (modo leve), `?agenda=fechado` (a roda fora do
 * horário).
 *
 * A foto da cabine e o livro (01/12/2026): `?eu=1` é o Cleber e `?eu=2` é a
 * Ana — os dois na CABINE 4 em todas as voltas. Abra as duas abas lado a
 * lado: cada uma clica na câmera da cabine, a foto sai nas duas, e cada uma
 * manda para o livro. As abas conversam pelo navegador (`BroadcastChannel`),
 * e o livro mora no `localStorage`. Uma aba só: `?eu=1&par=auto` (a Ana
 * clica e manda sozinha, um pouquinho depois de você). `?aba=fotos` mostra os
 * quatro modelos lado a lado (`&frase=N` troca as frases). `?aba=variacoes`: as
 * variações de foto para o Cleber escolher (02/12/2026).
 *
 * A variedade e o livro grande (02/12/2026, tarde): `?aba=variedade` mostra o
 * rodízio (as fotos nº 1, 2, 3… na ordem em que saem) e todos os fundos de
 * cada modelo. `?livro=N` refaz o livro de mentira com N fotos de outras
 * duplas (com curtidas), para testar passar página, procurar e filtrar.
 *
 * A roda esperando a fila (02/12/2026): `?fila=vazia` (nenhum par: a roda
 * fica parada, com o bilhete «Esperando a fila») e `?fila=chega` (vazia, e
 * 8 s depois chega um par: a roda dá a partida e volta a girar).
 */
import { createRoot } from 'react-dom/client';
import { ChevronLeft, ChevronRight, MessageSquare, Plus, RefreshCw } from 'lucide-react';
import { Toaster } from 'sonner';
import '@/index.css';
import { CamadaNatal, FundoNatal } from '../CenaNatal';
import { TemaNatalContext, avisarAcordoSalvo, cenaDaRota, temFundo } from '../tema';
import { AGENDA_LIVRE, definirAgendaParaLaboratorio } from '../trem/agenda';
import type { Sorteado } from '../trem/passageiros';
import { relogioNatal } from '../musica';
import { escolherVirada } from './fase';
import { CABINES, chaveDaVolta, viagemDaCabine, voltas } from './roda/giro';
import { semearCabinesParaLaboratorio } from './roda/cabines';
import { FaixaDaRoda } from './FaixaDaRoda';
import { FotoDaRodaGlobal } from './FotoDaRodaGlobal';
import { TopoNevado } from '../BonecoDeNeve';
import { BolaDaSaudacao } from '../BolaDaSaudacao';
import { MarcaNatal } from '../MarcaNatal';
import { RelogioDaVirada } from './relogio/RelogioDaVirada';
import { useState } from 'react';
import { FUNDOS as FUNDOS_DA_FOTO, FotoDaDupla, IDS_ATIVOS, MODELOS, MODELOS_TODOS, NOME_DO_MODELO, POSES_DO_MODELO, RODIZIO, VARIACOES, VARIEDADE_DESDE, escolhaDaFotoTirada, variacaoDoFundo, type DadosDaFoto } from './foto/modelos';
import { abrirCanalDaCabine, topicoDaCabine, usarCanalDoNavegador } from './foto/canal';
import { enviarComoOutroNoLaboratorio, usarLivroDoNavegador } from './foto/livro';
import type { Mensagem } from './foto/combinado';

const busca = new URLSearchParams(location.search);
if (busca.get('tema') === 'dark') document.documentElement.classList.add('dark');
escolherVirada('sim');
const aba = busca.get('aba') ?? 'analitico';
const leve = busca.get('leve') === '1';

definirAgendaParaLaboratorio(busca.get('agenda') === 'fechado'
  ? { ...AGENDA_LIVRE, abreMin: 8 * 60, fechaMin: 8 * 60 + 1 }
  : AGENDA_LIVRE);

// ── As cabines de mentira ────────────────────────────────────────────────────

const SETORES = ['Play 1', 'Play 2', 'Play 5', 'Conecta Play', 'Play Mix Marília', 'Play Night'];
const NOMES = ['Ana Paula', 'Bruno Lima', 'Carla Mendes', 'Diego Alves', 'Elaine Rocha', 'Fábio Nunes', 'Gabriela Torres', 'Henrique Prado',
  'Isabela Faria', 'João Victor', 'Karina Dias', 'Lucas Moreira', 'Mariana Costa', 'Nicolas Reis', 'Olívia Santos', 'Pedro Henrique'];
const PELES = ['#F1C7A5', '#E0AC86', '#C68863', '#9C6644', '#7A4A2E'];
const CABELOS = ['#2B1B12', '#5A3420', '#8A5A2B', '#C99A4E', '#1B1B1B'];
const FUNDOS = ['#BFD7EA', '#F5D0C5', '#D7E8C9', '#E6D3F2', '#FCE7B2', '#C9E4F0'];

/** Um retrato de mentira (SVG): fundo, ombros, rosto e cabelo. */
function retrato(i: number): string {
  const pele = PELES[i % PELES.length], cabelo = CABELOS[(i * 3) % CABELOS.length], fundo = FUNDOS[(i * 5) % FUNDOS.length];
  const longo = i % 2 === 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${fundo}"/>`
    + (longo ? `<path d="M14 40 Q12 16 32 14 Q52 16 50 40 Z" fill="${cabelo}"/>` : '')
    + `<path d="M10 64 Q12 46 32 46 Q52 46 54 64 Z" fill="${['#3F5BD8', '#E0464B', '#2FAE78', '#8E5BD6'][i % 4]}"/>`
    + `<rect x="27" y="36" width="10" height="12" fill="${pele}"/><ellipse cx="32" cy="30" rx="12" ry="14" fill="${pele}"/>`
    + `<path d="M19 28 Q20 14 32 14 Q44 14 45 28 Q40 20 32 21 Q24 20 19 28 Z" fill="${cabelo}"/>`
    + `<circle cx="27.5" cy="30" r="1.5" fill="#2B1B12"/><circle cx="36.5" cy="30" r="1.5" fill="#2B1B12"/>`
    + `<path d="M28 36 Q32 39 36 36" stroke="#8A3B2B" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const pessoa = (k: number): Sorteado => ({ id: `p${k}`, nome: NOMES[k % NOMES.length], setor: null, foto: retrato(k) });

const n0 = Math.floor(voltas(relogioNatal()));
const fila = new URLSearchParams(location.search).get('fila');
function semearTudo(vazia: boolean) {
  for (let n = n0 - 3; n <= n0 + 40; n++) {
    semearCabinesParaLaboratorio(chaveDaVolta(n), Array.from({ length: CABINES }, (_, i) => {
      if (vazia) return [];
      const k = (n * CABINES + i) * 2;
      const setor = SETORES[(n + i) % SETORES.length];
      // De vez em quando uma cabine vazia (não havia par para ela: só par completo embarca).
      // `+ n * 5`: os nomes de mentira mudam de uma volta para a outra (sem isso a dupla que desce e a que sobe tinham o mesmo nome).
      return (n + i) % 7 === 3 ? [] : [pessoa(k + n * 5), pessoa(k + 1 + n * 5)].map(p => ({ ...p, setor }));
    }));
  }
}
semearTudo(fila === 'vazia' || fila === 'chega');
if (fila === 'chega') window.setTimeout(() => semearTudo(false), 8000);
// O Cleber e a Ana: os dois na cabine 4 (índice 3) em todas as voltas.
const CLEBER: Sorteado = { id: 'lab-cleber', nome: 'Cleber Junior', setor: 'Play 2', foto: retrato(4) };
const ANA: Sorteado = { id: 'lab-ana', nome: 'Ana Paula', setor: 'Play 2', foto: retrato(7) };
const CABINE_DA_DUPLA = 3;
const qualEu = busca.get('eu');
const MEU_ID = qualEu === '1' ? CLEBER.id : qualEu === '2' ? ANA.id : null;
if (MEU_ID) {
  for (let n = n0 - 3; n <= n0 + 40; n++) {
    const chave = chaveDaVolta(n);
    const cab = Array.from({ length: CABINES }, (_, i) => {
      const k = (n * CABINES + i) * 2;
      const setor = SETORES[(n + i) % SETORES.length];
      return (i === CABINE_DA_DUPLA ? [CLEBER, ANA] : (n + i) % 7 === 3 ? [pessoa(k)] : [pessoa(k), pessoa(k + 1)]).map(p => ({ ...p, setor: i === CABINE_DA_DUPLA ? 'Play 2' : setor }));
    });
    semearCabinesParaLaboratorio(chave, cab);
  }
}
usarCanalDoNavegador();
// O livro no navegador, com umas fotos de outras duplas para ter páginas.
// `?livro=N`: refaz com N fotos (da variedade, numeradas, com curtidas).
const fotosDoLivroDeMentira = Number(busca.get('livro') ?? 0);
if (fotosDoLivroDeMentira > 0) localStorage.removeItem('virada:livro:local');
usarLivroDoNavegador(MEU_ID, demo => {
  const quantas = fotosDoLivroDeMentira || 7;
  for (let k = 0; k < quantas; k++) {
    const setor = SETORES[k % SETORES.length];
    const a = { ...pessoa(20 + k * 2), setor, id: `livro-a${k}` }, b = { ...pessoa(21 + k * 2), setor, id: `livro-b${k}` };
    const quando = fotosDoLivroDeMentira ? VARIEDADE_DESDE + k * 600_000 : Date.now() - (k + 1) * 3_600_000;
    demo.push({ semente: 1000 + k * 37, cabine: k % CABINES, chave: chaveDaVolta(n0 - 5 - k), quando, pessoas: [a, b], numero: fotosDoLivroDeMentira ? k + 1 : null });
  }
}, MEU_ID === CLEBER.id ? CLEBER.nome : MEU_ID === ANA.id ? ANA.nome : undefined, MEU_ID === CLEBER.id ? CLEBER.foto : MEU_ID === ANA.id ? ANA.foto : null);
// As curtidas de mentira: umas pessoas curtiram umas fotos.
if (fotosDoLivroDeMentira > 0) {
  try {
    const linhas = JSON.parse(localStorage.getItem('virada:livro:local') ?? '[]') as { curtidas?: { id: string; nome: string; foto: string | null }[] }[];
    linhas.forEach((l, k) => { l.curtidas = Array.from({ length: (k * 7) % 13 }, (_, i) => ({ id: `fa${i}`, nome: NOMES[(k + i) % NOMES.length], foto: i % 4 === 3 ? null : retrato(k + i) })); });
    localStorage.setItem('virada:livro:local', JSON.stringify(linhas));
  } catch { /* nada */ }
}

/** `?par=auto`: a Ana de mentira, na mesma aba — responde o «oi», clica depois de você e manda para o livro. */
function ligarParAutomatico(eu: Sorteado, par: Sorteado) {
  let topico = '';
  let canal: ReturnType<typeof abrirCanalDaCabine> | null = null;
  const abrir = () => {
    const chave = chaveDaVolta(viagemDaCabine(relogioNatal(), CABINE_DA_DUPLA));
    const t = topicoDaCabine(chave, CABINE_DA_DUPLA);
    if (t === topico) return;
    canal?.fechar();
    topico = t;
    const c = abrirCanalDaCabine(t, (m: Mensagem) => {
      if (m.de !== eu.id) return;
      if (m.tipo === 'oi' && !m.resposta) c.enviar({ tipo: 'oi', de: par.id, quero: null, resposta: true });
      if (m.tipo === 'quero') window.setTimeout(() => c.enviar({ tipo: 'quero', de: par.id, em: Date.now() }), 1500);
      if (m.tipo === 'enviei') {
        window.setTimeout(() => {
          const [x, y] = [eu, par].sort((p, q) => (p.id < q.id ? -1 : 1));
          enviarComoOutroNoLaboratorio({ semente: m.semente, cabine: CABINE_DA_DUPLA, chave, quando: Date.now(), pessoas: [x, y] }, par.id);
          c.enviar({ tipo: 'enviei', de: par.id, semente: m.semente });
        }, 2500);
      }
    }, () => c.enviar({ tipo: 'oi', de: par.id, quero: null }));
    canal = c;
  };
  abrir();
  window.setInterval(abrir, 2000);
}
if (MEU_ID && busca.get('par') === 'auto') ligarParAutomatico(MEU_ID === CLEBER.id ? CLEBER : ANA, MEU_ID === CLEBER.id ? ANA : CLEBER);

// ── A vitrine das fotos da cabine (`?aba=fotos`, `&frase=N` troca as frases) ──

function Vitrine() {
  const desvio = Number(busca.get('frase') ?? 0);
  const a = { ...pessoa(4), nome: 'Cleber Junior', setor: 'Play 2' }, b = { ...pessoa(7), nome: 'Ana Paula', setor: 'Play 2' };
  return (
    <div className="grid grid-cols-2 gap-4 p-4">
      {MODELOS.map((m, k) => {
        // uma semente que cai em cada modelo (o resto da divisão por 4), com a frase `desvio`
        const semente = k + 28 * desvio;
        const dados: DadosDaFoto = { semente, cabine: 3, chave: 0, quando: Date.now(), pessoas: [a, b] };
        return <div key={m} className="overflow-hidden rounded-xl border"><FotoDaDupla dados={dados} hrefs={[a.foto, b.foto]} prefixo={`v${k}`} className="block h-auto w-full" /></div>;
      })}
    </div>
  );
}

// ── A escolha das variações (`?aba=variacoes`, 02/12/2026) ──────────────────────
/*
 * Cleber: «faz variações, fundos novos, poses novas, mas cria uma página pra eu
 * escolher quais eu quero». Cada variação com uma dupla de exemplo; marca as
 * que quer e «Copiar minha escolha» leva os ids (é só colar no chat). A
 * marcação fica neste navegador (localStorage) para não perder no F5.
 */
const CHAVE_ESCOLHA = 'virada:fotos:escolha';

function EscolhaDasVariacoes() {
  const [marcadas, setMarcadas] = useState<Set<string>>(() => {
    try { const v = JSON.parse(localStorage.getItem(CHAVE_ESCOLHA) ?? 'null'); if (Array.isArray(v)) return new Set(v as string[]); } catch { /* nada */ }
    return new Set(IDS_ATIVOS);
  });
  const [copiou, setCopiou] = useState(false);
  const [frase, setFrase] = useState(0);
  const guardar = (n: Set<string>) => { setMarcadas(n); try { localStorage.setItem(CHAVE_ESCOLHA, JSON.stringify([...n])); } catch { /* nada */ } };
  const alternar = (id: string) => { const n = new Set(marcadas); if (n.has(id)) n.delete(id); else n.add(id); guardar(n); };
  const texto = `Fotos escolhidas (${marcadas.size}): ${VARIACOES.filter(v => marcadas.has(v.id)).map(v => v.id).join(', ')}`;
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); setCopiou(true); window.setTimeout(() => setCopiou(false), 2500); } catch { window.prompt('Copie:', texto); } };
  const a = { ...pessoa(4), nome: 'Cleber Junior', setor: 'Play 2' }, b = { ...pessoa(7), nome: 'Ana Paula', setor: 'Play 2' };
  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="sticky top-0 z-10 -mx-6 mb-6 flex flex-wrap items-center gap-3 border-b bg-background/95 px-6 py-3 backdrop-blur">
        <div className="mr-auto">
          <h1 className="text-xl font-bold">Fotos da roda-gigante: escolha as variações</h1>
          <p className="text-sm text-muted-foreground">Marque as que podem sair nas fotos. Cada foto sorteia uma das marcadas. As 4 primeiras são as de hoje.</p>
        </div>
        <button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={() => setFrase(f => f + 1)}>Trocar as frases</button>
        <button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={() => guardar(new Set(VARIACOES.map(v => v.id)))}>Marcar todas</button>
        <button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={() => guardar(new Set())}>Desmarcar todas</button>
        <span className="text-sm font-semibold">{marcadas.size} de {VARIACOES.length} marcadas</span>
        <button type="button" disabled={!marcadas.size} className="rounded-md bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50" onClick={() => void copiar()}>
          {copiou ? 'Copiado! Cole no chat' : 'Copiar minha escolha'}
        </button>
      </div>
      {MODELOS.map(m => (
        <section key={m} className="mb-8">
          <h2 className="mb-3 text-lg font-bold">{NOME_DO_MODELO[m]}</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {VARIACOES.filter(v => v.modelo === m).map((v, k) => {
              const ligada = marcadas.has(v.id);
              const dados: DadosDaFoto = { semente: 7 * (frase + k) * 4 + 4, cabine: 3, chave: 0, quando: Date.now(), pessoas: [a, b] };
              return (
                <label key={v.id} className={`block cursor-pointer overflow-hidden rounded-xl border-2 transition ${ligada ? 'border-primary shadow-lg' : 'border-border opacity-60'}`}>
                  <FotoDaDupla dados={dados} hrefs={[a.foto, b.foto]} prefixo={`e-${v.id}`} variacao={v} className="block h-auto w-full" />
                  <div className="flex items-center gap-3 px-3 py-2">
                    <input type="checkbox" className="h-5 w-5" checked={ligada} onChange={() => alternar(v.id)} />
                    <span className="font-semibold">{v.nome}</span>
                    <code className="ml-auto text-xs text-muted-foreground">{v.id}</code>
                  </div>
                </label>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ── A variedade (`?aba=variedade`, 02/12/2026, tarde) ────────────────────────
/*
 * O rodízio: as fotos nº 1, 2, 3… na ordem em que vão sair (os fundos dão uma
 * volta inteira antes de repetir; fotos seguidas nunca têm o mesmo modelo).
 * `&volta=N` mostra a N-ésima volta (o mesmo fundo com outras poses e frase).
 * Embaixo, todos os fundos de cada modelo.
 */
function Variedade() {
  const [volta, setVolta] = useState(Number(busca.get('volta') ?? 0));
  const a = { ...pessoa(4), nome: 'Cleber Junior', setor: 'Play 2' }, b = { ...pessoa(7), nome: 'Ana Paula', setor: 'Play 2' };
  const foto = (numero: number): DadosDaFoto => ({ semente: 4242 + numero * 31, cabine: numero % CABINES, chave: 0, quando: VARIEDADE_DESDE + 1, pessoas: [a, b], numero });
  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="sticky top-0 z-10 -mx-6 mb-6 flex flex-wrap items-center gap-3 border-b bg-background/95 px-6 py-3 backdrop-blur">
        <div className="mr-auto">
          <h1 className="text-xl font-bold">Fotos da roda-gigante: a variedade</h1>
          <p className="text-sm text-muted-foreground">{MODELOS_TODOS.length} modelos, {RODIZIO.length} fundos em rodízio. Volta {volta + 1}: fotos nº {volta * RODIZIO.length + 1} a {(volta + 1) * RODIZIO.length}.</p>
        </div>
        <button type="button" className="rounded-md border px-3 py-1.5 text-sm" disabled={volta === 0} onClick={() => setVolta(v => Math.max(0, v - 1))}>Volta anterior</button>
        <button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={() => setVolta(v => v + 1)}>Próxima volta</button>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {RODIZIO.map((_, i) => {
          const n = volta * RODIZIO.length + i + 1;
          const d = foto(n);
          return (
            <figure key={n} className="overflow-hidden rounded-xl border">
              <FotoDaDupla dados={d} hrefs={[a.foto, b.foto]} prefixo={`r${n}`} className="block h-auto w-full" />
              <figcaption className="flex gap-2 px-3 py-1.5 text-xs"><b>nº {n}</b><span className="text-muted-foreground">{escolhaDaFotoTirada(d).variacao.nome}</span></figcaption>
            </figure>
          );
        })}
      </div>
      {MODELOS_TODOS.map(m => (
        <section key={m} className="mt-10">
          <h2 className="mb-3 text-lg font-bold">{NOME_DO_MODELO[m]} · {FUNDOS_DA_FOTO[m].length} fundos</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {FUNDOS_DA_FOTO[m].map((f, k) => {
              const pares = POSES_DO_MODELO[m];
              const i = (k * 3) % pares.length;
              const v = variacaoDoFundo(f, pares[i], m === 'tirinha' ? [0, 1, 2].map(j => pares[(i + j * 3) % pares.length]) : undefined);
              return (
                <figure key={f.id} className="overflow-hidden rounded-xl border">
                  <FotoDaDupla dados={foto(1 + k)} hrefs={[a.foto, b.foto]} prefixo={`f-${f.id}`} variacao={v} className="block h-auto w-full" />
                  <figcaption className="px-3 py-1.5 text-xs font-semibold">{f.nome} <code className="text-muted-foreground">{f.id}</code></figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ── As abas de mentira ───────────────────────────────────────────────────────

function Botao({ children, primario }: { children: React.ReactNode; primario?: boolean }) {
  return (
    <span className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm ${primario ? 'bg-primary text-primary-foreground' : 'border border-success/40 text-success'}`}>{children}</span>
  );
}

function Acordos() {
  return (
    <>
      <div data-natal-cabecalho className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Acordos</h1>
          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded border"><ChevronLeft className="h-3 w-3" /></span>
            <span className="min-w-[100px] text-center font-semibold">dezembro de 2026</span>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded border"><ChevronRight className="h-3 w-3" /></span>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">1951 acordo(s) no total</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Botao><MessageSquare className="h-3.5 w-3.5" /> Lembretes do dia (60)</Botao>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border"><RefreshCw className="h-3.5 w-3.5" /></span>
          <Botao primario><Plus className="h-4 w-4" /> Novo Acordo</Botao>
        </div>
      </div>
      <div data-natal-chao className="mb-4 flex items-center gap-1 border-b">
        {['Todos', 'Verificar', 'Pagos / Quitados', 'Não Pagos'].map((t, i) => (
          <span key={t} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${i === 0 ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>{t}</span>
        ))}
      </div>
      <div className="mb-4 flex h-14 items-center gap-2 rounded-xl border bg-card px-4 text-xs">
        <button type="button" className="rounded border px-2 py-1" onClick={avisarAcordoSalvo}>salvar acordo (o rojão)</button>
      </div>
    </>
  );
}

/** O alto do Analítico de mentira, com as marcas que a roda mede. */
function CabecalhoAnalitico() {
  return (
    <div className="mb-4 space-y-4">
      <header data-roda-cabecalho className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-11 w-11 shrink-0 rounded-2xl bg-primary/12 ring-1 ring-primary/20" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold leading-tight">Analítico</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Quanto entrou, de quem e quando — pelo relatório do ERP</p>
          </div>
        </div>
        {/* o alternador de visão, como na página de verdade */}
        <div className="flex items-center gap-1 rounded-lg border p-1 text-xs">
          <span className="rounded-md px-3 py-1.5 text-muted-foreground">Minha visão</span>
          <span className="rounded-md bg-muted px-3 py-1.5 font-semibold">Visão geral</span>
        </div>
      </header>
      <nav data-roda-abas className="flex gap-1 border-b">
        {['Recebimentos', 'Desafios'].map((t, i) => (
          <span key={t} className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium ${i === 0 ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>{t}</span>
        ))}
      </nav>
      <div data-roda-chao className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {['Mês', 'Dia', 'Período'].map(t => <span key={t} className="rounded-lg border px-3 py-1.5 text-xs">{t}</span>)}
          <span className="rounded-lg border px-2 py-1.5 text-xs">‹</span>
          <span className="px-3 py-1.5 text-sm font-semibold">Dezembro 2026</span>
          <span className="rounded-lg border px-2 py-1.5 text-xs">›</span>
          <span className="px-2 py-1.5 text-xs text-muted-foreground">Mês atual</span>
        </div>
        <div className="flex items-center gap-2"><span className="flex h-8 w-44 items-center rounded-lg border px-3 text-xs">Todos os setores</span></div>
      </div>
    </div>
  );
}

/**
 * O relógio da virada (02/12/2026): `?aba=relogio` mostra o menu com o
 * «Feliz 2027» de verdade (clique no 2027). `&falta=N` abre um relógio de
 * teste com a meia-noite daqui a N segundos (para ver o «Feliz Ano Novo!»).
 */
function LabRelogio() {
  const falta = Number(busca.get('falta'));
  const [teste, setTeste] = useState(false);
  const [alvo, setAlvo] = useState(0);
  return (
    <div className="flex h-screen bg-background text-foreground">
      <aside className="w-60 shrink-0 border-r bg-sidebar p-4">
        <div className="flex items-center gap-2.5">
          <img src="/logo-bookplay.png" alt="" className="h-8 w-8 object-contain" />
          <MarcaNatal nome="Gestão de Acordos" leve={leve} />
        </div>
        <div className="mt-6 space-y-2">
          {['Dashboard', 'Acordos', 'Analítico', 'Pix Automático'].map(t => <div key={t} className="rounded-md px-3 py-2 text-sm text-sidebar-foreground/80">{t}</div>)}
        </div>
      </aside>
      <main className="flex-1 p-8">
        <p className="text-sm text-muted-foreground">Clique no «2027» do menu.</p>
        {falta > 0 && (
          <button type="button" className="mt-4 rounded-md border px-3 py-1.5 text-sm" onClick={() => { setAlvo(Date.now() + falta * 1000); setTeste(true); }}>
            Abrir com a meia-noite daqui a {falta} s
          </button>
        )}
        {teste && <RelogioDaVirada alvo={alvo} leve={leve} aoFechar={() => setTeste(false)} />}
      </main>
    </div>
  );
}

function Lab() {
  if (aba === 'relogio') return <LabRelogio />;
  if (aba === 'fotos') return <Vitrine />;
  if (aba === 'variacoes') return <EscolhaDasVariacoes />;
  if (aba === 'variedade') return <Variedade />;
  const caminho = aba === 'acordos' ? '/acordos' : aba === 'dashboard' ? '/' : '/analitico';
  const cena = aba === 'analitico' ? null : cenaDaRota(caminho, 'detalhado');
  return (
    <TemaNatalContext.Provider value="detalhado">
      <div className="flex h-screen flex-col bg-background text-foreground">
        <div className="h-14 shrink-0 border-b bg-card" />
        <div className="relative flex min-h-0 flex-1">
          {cena && temFundo(cena) && <FundoNatal cena={cena} leve={leve} />}
          <main className={`relative isolate flex-1 overflow-y-auto ${cena && temFundo(cena) ? 'z-[1] bg-transparent' : 'bg-background'}`}>
            {cena && <CamadaNatal cena={cena} leve={leve} />}
            {aba === 'analitico' && <FaixaDaRoda meuId={MEU_ID} leve={leve} />}
            <FotoDaRodaGlobal meuId={MEU_ID} semFila />
            <div className="p-6">
              <div className="mx-auto max-w-[1400px]">
                {aba === 'acordos' ? <Acordos /> : aba === 'analitico' ? <CabecalhoAnalitico /> : (
                  <>
                    {/* A saudação, com o sol de férias no lugar da bola. */}
                    <h1 className="mb-10 flex items-center gap-1.5 text-2xl font-bold"><span>Bom dia, Cleber!</span><BolaDaSaudacao /></h1>
                    {/* O card do recorte, com a praia (na virada). */}
                    <div className="relative mb-4 flex h-16 items-center gap-2 rounded-xl border bg-card px-4 text-xs text-muted-foreground">
                      <TopoNevado />
                      Recorte: setor · equipe · operador
                    </div>
                  </>
                )}
                <div className="grid grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map(i => <div key={i} className="h-24 rounded-xl border bg-card" />)}
                </div>
                <div className="mt-4 h-[600px] rounded-xl border bg-card" />
              </div>
            </div>
          </main>
        </div>
      </div>
      <Toaster position="top-center" />
    </TemaNatalContext.Provider>
  );
}

createRoot(document.getElementById('lab')!).render(<Lab />);
