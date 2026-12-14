/**
 * Editor.tsx — um painel aberto na montagem.
 *
 * ## Duas coisas que não podem se confundir: o que eu edito e o que está na TV
 *
 * Tudo o que se mexe aqui é RASCUNHO até «Publicar na TV». A faixa do topo diz,
 * sem ambiguidade, em qual dos estados o painel está:
 *
 *   amarelo  há mudança que a TV ainda não recebeu — falta publicar
 *   azul     publicado, a TV está pegando a versão nova (segundos)
 *   verde    a TV está mostrando exatamente a versão publicada
 *   cinza    publicado, mas nenhuma TV ligada / nenhuma conectada
 *
 * A prévia tem as duas vistas: «Editando» (o rascunho, parado na tela
 * escolhida) e «Na TV agora» (a versão publicada, rodando como na parede).
 *
 * ## Fixar não é editar
 *
 * Parar a TV numa tela e voltar ao rodízio é controle remoto: vai na hora,
 * sem «Publicar», e só vale para tela que já está publicada.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowDown, ArrowUp, CheckCircle2, CircleDashed, ImagePlus, Loader2, Palette, Pause, Pin, PinOff, Play, Plus,
  Radio, Square, Trash2, Tv, TriangleAlert, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import type { AlvoTv, ConexaoTv, NumerosTv, Painel, TelaDoPainel, TemaId, Unidade } from './tipos';
import {
  CATEGORIAS, MAX_TELAS, SEGUNDOS_MAX, SEGUNDOS_MIN, TEMAS, TEMPLATES, TEMPOS_PRONTOS,
  campoVisivel, noRodizio, novaTela, opcao, rotuloTempo, segundosDaTela, segundosDoArquivo, templateDe, type CampoOpcao,
} from './templates';
import { CORES } from './cores';
import { Rodizio } from './Rodizio';
import { numerosDemo } from './demo';
import { montarVisao } from './numeros';
import { Estudio } from './livre/Estudio';
import {
  conectarTv, desconectarTv, enviarMidia, excluirPainel, fixarTela, mudarOpcoesPublicadas, previa, salvarPainel,
} from './servico';
import { RegressivaValores } from './RegressivaValores';
import { AMOSTRA_REGRESSIVA, type MudancaRegressiva } from './regressiva';
import { estadoDaTv, horaCurta, rotuloAlvo, situacaoDoPainel, type EstadoTv } from './apoio';
import { diferencaDoServidor, telaNoInstante } from './relogio';
import { baixarAtalhoDaTv } from './telaCheia';
import { origemParaTv } from '@/lib/despedida/tv';

interface Rascunho {
  nome: string; tema: TemaId; unidade: Unidade; segundos_por_tela: number; telas: TelaDoPainel[];
}

const doPainel = (p: Painel): Rascunho => ({
  nome: p.nome, tema: p.tema, unidade: p.unidade, segundos_por_tela: p.segundos_por_tela, telas: p.telas,
});

/**
 * Igualdade que não liga para a ordem das chaves: o jsonb do banco devolve as
 * opções reordenadas, e sem isto o painel recém-publicado continuaria «sujo».
 */
function estavel(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x as Record<string, unknown>)
        .filter(([, y]) => y !== undefined && y !== null)
        .sort(([a], [b]) => a.localeCompare(b)))
    : x));
}

export function Editor({ painel, alvo, conexoes, aoMudar, aoMudarConexoes }: {
  painel: Painel; alvo: AlvoTv | null; conexoes: ConexaoTv[];
  aoMudar: () => Promise<void> | void; aoMudarConexoes: () => void;
}) {
  const [r, setR] = useState<Rascunho>(() => doPainel(painel));
  const [sel, setSel] = useState(0);
  const [numeros, setNumeros] = useState<NumerosTv | null>(null);
  const [vista, setVista] = useState<'edicao' | 'no_ar'>('edicao');
  const [galeria, setGaleria] = useState(false);
  const [conectando, setConectando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [estudio, setEstudio] = useState(false);
  const [, tique] = useState(0);

  const sujo = estavel(r) !== estavel(doPainel(painel));
  const ehCofen = (numeros?.regra ?? alvo?.regra) === 'cofen';
  const situacao = situacaoDoPainel(sujo, conexoes, painel.atualizado_em);
  const telaFixa = painel.tela_fixa ? painel.telas.find(t => t.id === painel.tela_fixa) ?? null : null;
  const publicadas = useMemo(() => new Set(painel.telas.map(t => t.id)), [painel.telas]);

  // Os números da prévia, no mesmo compasso da TV (30 s, sobre o mesmo cache),
  // e a hora do banco — o rodízio daqui e o da parede contam pelo mesmo relógio.
  const [diferencaMs, setDiferencaMs] = useState(0);
  useEffect(() => {
    let vivo = true;
    const ler = () => previa(painel.id).then(n => {
      if (!vivo) return;
      setNumeros(n);
      const dif = diferencaDoServidor(n?.agora);
      if (dif != null) setDiferencaMs(atual => (Math.abs(atual - dif) > 400 ? dif : atual));
    }, () => {});
    void ler();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void ler(); }, 30_000);
    return () => { vivo = false; clearInterval(t); };
  }, [painel.id]);

  // Depois de publicar ou fixar, a TV confirma em segundos: relê o estado
  // dela em rajada curta, em vez de esperar a volta normal de 5 s.
  const rajada = useRef<ReturnType<typeof setTimeout>[]>([]);
  const acompanharTv = () => {
    rajada.current.forEach(clearTimeout);
    rajada.current = [600, 1500, 3000, 5000, 8000].map(ms => setTimeout(aoMudarConexoes, ms));
  };
  useEffect(() => () => rajada.current.forEach(clearTimeout), []);

  // «Sem sinal desde» depende do relógio, não só das conexões.
  useEffect(() => {
    const t = setInterval(() => tique(x => x + 1), 15_000);
    return () => clearInterval(t);
  }, []);

  const mudar = (parcial: Partial<Rascunho>) => setR(atual => ({ ...atual, ...parcial }));
  const mudarTela = (i: number, parcial: Partial<TelaDoPainel>) =>
    setR(atual => ({ ...atual, telas: atual.telas.map((t, j) => j === i ? { ...t, ...parcial } : t) }));
  const mudarOpcao = (i: number, opcoes: Record<string, unknown>) =>
    setR(atual => ({ ...atual, telas: atual.telas.map((t, j) => j === i ? { ...t, opcoes: { ...t.opcoes, ...opcoes } } : t) }));
  const mudarTelaPorId = (id: string, f: (t: TelaDoPainel) => TelaDoPainel) =>
    setR(atual => ({ ...atual, telas: atual.telas.map(t => t.id === id ? f(t) : t) }));

  /** «Duração do arquivo»: a tela dura o vídeo. Vídeo antigo, sem duração gravada, é medido agora. */
  const escolherTempoDoArquivo = async (id: string) => {
    const t = r.telas.find(x => x.id === id);
    if (!t) return;
    let duracao = typeof t.opcoes.duracao_arquivo === 'number' ? t.opcoes.duracao_arquivo : null;
    const url = opcao<string>(t, 'url');
    if (duracao == null && url) {
      duracao = await medirVideo(url);
      if (duracao == null) { toast.error('Não deu para ler a duração do vídeo. Envie o arquivo de novo.'); return; }
    }
    const seg = segundosDoArquivo(duracao);
    mudarTelaPorId(id, x => ({
      ...x,
      opcoes: { ...x.opcoes, tempo_do_arquivo: true, ...(duracao != null ? { duracao_arquivo: duracao } : {}) },
      ...(seg != null ? { segundos: seg } : {}),
    }));
  };

  /** Vídeo novo: grava a duração e, com «Duração do arquivo», o tempo da tela vai junto. */
  const receberVideo = (id: string, url: string, duracao: number | null) => mudarTelaPorId(id, t => {
    const ligado = t.opcoes.tempo_do_arquivo === true || (t.opcoes.tempo_do_arquivo == null && !t.opcoes.url);
    const seg = segundosDoArquivo(duracao);
    return {
      ...t,
      opcoes: { ...t.opcoes, url, duracao_arquivo: duracao ?? undefined, tempo_do_arquivo: ligado },
      ...(ligado && seg != null ? { segundos: seg } : {}),
    };
  });

  /** Sobe ou desce dentro do mesmo grupo (rodízio ou sob demanda). */
  const vizinho = (telas: TelaDoPainel[], i: number, d: -1 | 1) => {
    const grupo = noRodizio(telas[i]);
    for (let j = i + d; j >= 0 && j < telas.length; j += d) if (noRodizio(telas[j]) === grupo) return j;
    return -1;
  };
  const mover = (i: number, d: -1 | 1) => setR(atual => {
    const j = vizinho(atual.telas, i, d);
    if (j < 0) return atual;
    const telas = [...atual.telas];
    [telas[i], telas[j]] = [telas[j], telas[i]];
    setSel(j);
    return { ...atual, telas };
  });
  const remover = (i: number) => {
    setR(atual => ({ ...atual, telas: atual.telas.filter((_, j) => j !== i) }));
    setSel(s => Math.max(0, s >= i ? s - 1 : s));
  };

  const publicar = async () => {
    if (!r.nome.trim()) { toast.error('Dê um nome ao painel.'); return; }
    setSalvando(true);
    try {
      await salvarPainel({ id: painel.id, ...r, nome: r.nome.trim() });
      toast.success(conexoes.length ? 'Publicado. A TV já está trocando.' : 'Publicado.');
      await aoMudar();
      acompanharTv();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não deu para publicar.');
    } finally {
      setSalvando(false);
    }
  };

  /**
   * Os números da «Contagem manual». Tela publicada: vai para a TV na hora,
   * aplicada sobre a versão do banco, e o rascunho pega o que ficou gravado
   * (com o lançamento de outro líder, se houve). Tela nova: só o rascunho.
   */
  const mudarRegressiva = async (telaId: string, m: MudancaRegressiva): Promise<boolean> => {
    if (!publicadas.has(telaId)) {
      mudarTelaPorId(telaId, t => ({ ...t, opcoes: m(t.opcoes) }));
      return true;
    }
    try {
      const salvas = await mudarOpcoesPublicadas(painel.id, telaId, m);
      mudarTelaPorId(telaId, t => ({
        ...t, opcoes: { ...t.opcoes, valor_inicial: salvas.valor_inicial, lancamentos: salvas.lancamentos },
      }));
      await aoMudar();
      acompanharTv();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não deu para mandar para a TV.');
      return false;
    }
  };

  const fixar = async (telaId: string | null) => {
    try {
      await fixarTela(painel.id, telaId);
      await aoMudar();
      acompanharTv();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não deu para mudar a TV.');
    }
  };

  const painelDaPrevia: Painel = vista === 'edicao' ? { ...painel, ...r, tela_fixa: null } : painel;
  const telaSel = r.telas[sel] ?? null;
  const tplSel = telaSel ? templateDe(telaSel.template) : null;
  const naVolta = r.telas.filter(noRodizio);
  const volta = naVolta.reduce((s, t) => s + segundosDaTela(t, r.segundos_por_tela), 0);
  const visao = useMemo(() => (numeros ? montarVisao(numeros, r.unidade) : null), [numeros, r.unidade]);

  /** Uma linha da lista de telas. A sob demanda troca o tempo e o «Fixar» por «Pôr no ar». */
  /** Quanto tempo a tela fica na TV. No vídeo, a 1ª escolha é «Duração do arquivo» (o vídeo inteiro). */
  const seletorDeTempo = (t: TelaDoPainel) => (t.template === 'video' ? (
    <SeletorTempo
      valor={t.segundos ?? null} padrao={r.segundos_por_tela}
      arquivo={{
        ligado: t.opcoes.tempo_do_arquivo === true,
        segundos: segundosDoArquivo(t.opcoes.duracao_arquivo),
        aoEscolher: () => { void escolherTempoDoArquivo(t.id); },
      }}
      aoMudar={v => mudarTelaPorId(t.id, x => ({ ...x, segundos: v, opcoes: { ...x.opcoes, tempo_do_arquivo: false } }))}
    />
  ) : (
    <SeletorTempo valor={t.segundos ?? null} padrao={r.segundos_por_tela} aoMudar={v => mudarTelaPorId(t.id, x => ({ ...x, segundos: v }))} />
  ));

  const linhaDaTela = (t: TelaDoPainel, i: number) => {
    const fixada = painel.tela_fixa === t.id;
    const publicada = publicadas.has(t.id);
    const demanda = !noRodizio(t);
    return (
      <div key={t.id}
        onClick={() => { setSel(i); setVista('edicao'); }}
        className={`flex flex-wrap items-center gap-2 rounded-xl border p-2.5 cursor-pointer ${i === sel && vista === 'edicao' ? 'border-primary bg-primary/5' : 'hover:bg-accent'}`}>
        <span className="w-6 text-center text-sm font-semibold text-muted-foreground">
          {demanda ? <Radio className="h-4 w-4 mx-auto" /> : naVolta.indexOf(t) + 1}
        </span>
        <div className="flex-1 min-w-[140px]">
          <div className="font-medium truncate flex items-center gap-2">
            {templateDe(t.template)?.nome}
            {fixada && <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white">{demanda ? 'NO AR' : 'FIXA NA TV'}</span>}
            {!publicada && <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white">NOVA</span>}
          </div>
          <div className="text-xs text-muted-foreground truncate">
            {opcao<string>(t, 'titulo') || opcao<string>(t, 'texto') || opcao<string>(t, 'legenda') || templateDe(t.template)?.descricao}
          </div>
        </div>
        <div onClick={e => e.stopPropagation()} className="flex items-center gap-2">
          <select
            className="h-8 rounded-md border bg-background px-2 text-sm"
            value={demanda ? 'demanda' : 'rodizio'}
            title="No rodízio, a tela passa sozinha. Sob demanda, só entra quando você põe no ar — e fica até alguém tirar."
            onChange={e => mudarTela(i, { sob_demanda: e.target.value === 'demanda' ? true : undefined })}
          >
            <option value="rodizio">No rodízio</option>
            <option value="demanda">Sob demanda</option>
          </select>
          {!demanda && seletorDeTempo(t)}
        </div>
        {demanda ? (
          <Button
            variant={fixada ? 'secondary' : 'default'} size="sm"
            disabled={!publicada}
            title={!publicada ? 'Publique primeiro para poder pôr esta tela no ar' : undefined}
            onClick={e => { e.stopPropagation(); void fixar(fixada ? null : t.id); }}
          >
            {fixada ? <><Square className="h-4 w-4 mr-1" />Tirar do ar</> : <><Play className="h-4 w-4 mr-1" />Pôr no ar</>}
          </Button>
        ) : (
          <Button
            variant={fixada ? 'secondary' : 'ghost'} size="sm"
            disabled={!publicada}
            title={publicada ? undefined : 'Publique primeiro para poder fixar esta tela na TV'}
            onClick={e => { e.stopPropagation(); void fixar(fixada ? null : t.id); }}
          >
            {fixada ? <><PinOff className="h-4 w-4 mr-1" />Soltar</> : <><Pin className="h-4 w-4 mr-1" />Fixar</>}
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); mover(i, -1); }} disabled={vizinho(r.telas, i, -1) < 0} aria-label="Subir"><ArrowUp className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); mover(i, 1); }} disabled={vizinho(r.telas, i, 1) < 0} aria-label="Descer"><ArrowDown className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); remover(i); }} aria-label="Tirar"><X className="h-4 w-4" /></Button>
      </div>
    );
  };

  return (
    <div className="space-y-5 min-w-0">
      <FaixaDeSituacao
        situacao={situacao}
        telaFixa={telaFixa ? templateDe(telaFixa.template)?.nome ?? 'uma tela' : null}
        sobDemanda={telaFixa ? !noRodizio(telaFixa) : false}
        salvando={salvando}
        aoPublicar={publicar}
        aoDescartar={() => setR(doPainel(painel))}
        aoConectar={() => setConectando(true)}
        aoSoltar={() => fixar(null)}
      />

      {/* Nome, tema, unidade */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5 flex-1 min-w-[200px]">
          <Label>Nome do painel</Label>
          <Input value={r.nome} maxLength={60} onChange={e => mudar({ nome: e.target.value })} />
        </div>
        {ehCofen && (
          <div className="space-y-1.5">
            <Label>Valores</Label>
            <Segmentado
              valor={r.unidade}
              opcoes={[{ valor: 'ho', rotulo: 'H.O.' }, { valor: 'bruto', rotulo: 'Bruto' }]}
              aoMudar={v => mudar({ unidade: v as Unidade })}
            />
          </div>
        )}
      </div>

      {/* O setor Cofen vem da conciliação; com mais de um setor Cofen ela não
          diz de qual é cada pagamento, e o banco cai no Analítico (20261030230000). */}
      {ehCofen && numeros?.alvo_tipo === 'setor' && numeros.fonte_setor === 'analitico' && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <TriangleAlert className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
          <span>
            O total do setor está vindo do Analítico, e não da conciliação: há mais de um setor Cofen,
            e o relatório de conciliação não diz de qual setor é cada pagamento.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground mr-1">Tema</span>
        {TEMAS.map(t => (
          <button key={t.id} onClick={() => mudar({ tema: t.id })} title={t.nome}
            className={`h-8 pl-1 pr-3 rounded-full border text-xs flex items-center gap-2 ${r.tema === t.id ? 'ring-2 ring-primary' : ''}`}>
            <span className="h-6 w-6 rounded-full" style={{ background: `linear-gradient(135deg, ${CORES[t.id].fundo2}, ${CORES[t.id].fundo})`, boxShadow: `inset 0 0 0 3px ${CORES[t.id].destaque}` }} />
            {t.nome}
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">{alvo ? rotuloAlvo(alvo) : ''}</span>
      </div>

      {/* A prévia, com as duas vistas */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Segmentado
            valor={vista}
            opcoes={[{ valor: 'edicao', rotulo: 'Editando' }, { valor: 'no_ar', rotulo: 'Na TV agora' }]}
            aoMudar={v => setVista(v as 'edicao' | 'no_ar')}
          />
          <span className="text-xs text-muted-foreground">
            {vista === 'edicao'
              ? sujo ? 'Seu rascunho — ainda não está na TV.' : 'Igual ao que está publicado.'
              : telaFixa ? 'A versão publicada, parada na tela fixa.' : 'A versão publicada, rodando como na parede.'}
          </span>
        </div>
        <div className={`relative rounded-xl overflow-hidden border-2 shadow-sm ${vista === 'edicao' && sujo ? 'border-amber-500' : vista === 'no_ar' ? 'border-emerald-500' : 'border-border'}`}>
          <Rodizio
            key={vista}
            painel={painelDaPrevia}
            numeros={numeros}
            fixarEm={vista === 'edicao' ? sel : null}
            diferencaMs={diferencaMs}
            semSom={vista !== 'edicao'}
            style={{ width: '100%', aspectRatio: '16 / 9' }}
          />
          <span className={`absolute top-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white ${vista === 'edicao' ? (sujo ? 'bg-amber-600' : 'bg-slate-600') : 'bg-emerald-600'}`}>
            {vista === 'edicao' ? (sujo ? 'RASCUNHO' : 'PRÉVIA') : 'NO AR'}
          </span>
        </div>

        <ControleDaTv painel={painel} diferencaMs={diferencaMs} aoEscolher={id => { setVista('no_ar'); void fixar(id); }} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        {/* As telas e o tempo */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Telas do rodízio</h2>
            <Button size="sm" onClick={() => setGaleria(true)} disabled={r.telas.length >= MAX_TELAS}
              title={r.telas.length >= MAX_TELAS ? `Até ${MAX_TELAS} telas por painel` : undefined}>
              <Plus className="h-4 w-4 mr-1.5" />Adicionar tela
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Tempo padrão de cada tela</span>
            <SeletorTempo valor={r.segundos_por_tela} aoMudar={v => mudar({ segundos_por_tela: v ?? 20 })} />
            {naVolta.length > 1 && (
              <span className="ml-auto text-xs text-muted-foreground">Uma volta completa: {rotuloTempo(volta)}</span>
            )}
          </div>

          {!r.telas.length && (
            <button onClick={() => setGaleria(true)} className="w-full rounded-xl border border-dashed p-8 text-sm text-muted-foreground hover:bg-accent">
              Nenhuma tela ainda. Clique para escolher na vitrine.
            </button>
          )}
          {!!r.telas.length && !naVolta.length && (
            <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              Nenhuma tela no rodízio. Sem tela no ar, a TV mostra a tela de espera.
            </p>
          )}

          {r.telas.map((t, i) => (noRodizio(t) ? linhaDaTela(t, i) : null))}

          {r.telas.some(t => !noRodizio(t)) && (
            <div className="space-y-2 pt-3">
              <h2 className="font-semibold flex items-center gap-2"><Radio className="h-4 w-4" />Sob demanda</h2>
              <p className="text-xs text-muted-foreground">
                Não entram no rodízio. Vão para a TV quando você clica em «Pôr no ar» e ficam até alguém tirar — bom para
                sorteio, aviso da hora ou abertura de campanha.
              </p>
              {r.telas.map((t, i) => (noRodizio(t) ? null : linhaDaTela(t, i)))}
            </div>
          )}
        </div>

        {/* As opções da tela escolhida */}
        <div className="rounded-xl border p-4 space-y-4 self-start">
          {telaSel && tplSel ? (
            <>
              <div>
                <div className="font-semibold">{tplSel.nome}</div>
                <div className="text-xs text-muted-foreground">{tplSel.descricao}</div>
              </div>
              {tplSel.campos.filter(campo => campoVisivel(telaSel, campo)).map(campo => (
                campo.tipo === 'cena' ? (
                  <div key={campo.chave} className="space-y-2">
                    <Button className="w-full" onClick={() => setEstudio(true)}>
                      <Palette className="h-4 w-4 mr-2" />Abrir o estúdio
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Monte a tela do seu jeito. «Aplicar» traz para cá; a TV recebe quando você publicar.
                    </p>
                  </div>
                ) : campo.tipo === 'lancamentos' ? (
                  <RegressivaValores key={`${campo.chave}-${telaSel.id}`} tela={telaSel} publicada={publicadas.has(telaSel.id)}
                    aoMudar={m => mudarRegressiva(telaSel.id, m)} />
                ) : (
                  <CampoDaTela key={campo.chave} campo={campo} tela={telaSel} painelId={painel.id}
                    aoMudar={v => mudarOpcao(sel, { [campo.chave]: v })}
                    aoEnviarVideo={(url, duracao) => receberVideo(telaSel.id, url, duracao)}
                    equipes={numeros?.equipes ?? []} />
                )
              ))}
              {noRodizio(telaSel) ? (
                <div className="space-y-1.5">
                  <Label>Tempo na TV</Label>
                  <div>{seletorDeTempo(telaSel)}</div>
                  {telaSel.template === 'video' && (
                    <p className="text-xs text-muted-foreground">
                      «Duração do arquivo» passa o vídeo inteiro; um tempo fixo corta (ou repete) o vídeo nesse tempo.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Sob demanda: fica na TV até alguém tirar.</p>
              )}
              {!tplSel.campos.length && <p className="text-sm text-muted-foreground">Esta tela não tem opções.</p>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Escolha uma tela da lista para ajustar.</p>
          )}
        </div>
      </div>

      {/* As TVs */}
      <div className="rounded-xl border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2"><Tv className="h-4 w-4" />TVs deste painel</h2>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={baixarAtalhoDaTv}
              title="Abre a TV em tela cheia sozinha, sem F11. Para sair: Alt+F4.">
              Baixar atalho da TV
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConectando(true)}>Conectar TV</Button>
          </div>
        </div>
        {!conexoes.length && (
          <p className="text-sm text-muted-foreground">
            No PC da TV, abra <code className="px-1 rounded bg-muted">{origemParaTv(window.location.hostname, window.location.origin)}/#/tv</code>.
            Ela mostra um código; clique em «Conectar TV» e digite o código.
          </p>
        )}
        {/* Ninguém aperta F11 nas TVs (18/11/2026): o atalho abre em quiosque. */}
        <p className="text-xs text-muted-foreground">
          Tela cheia sem F11: baixe o atalho, leve ao PC da TV, feche o Chrome e abra o arquivo.
          Para abrir sozinho ao ligar o PC, copie o arquivo para a pasta <code className="px-1 rounded bg-muted">shell:startup</code> (Win+R).
          Para sair do modo tela cheia: Alt+F4.
        </p>
        {conexoes.map(c => {
          const e = estadoDaTv(c, painel.atualizado_em);
          return (
            <div key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <PontoEstado estado={e} />
              <span className="font-medium">{c.nome || 'TV sem nome'}</span>
              <span className="text-muted-foreground">{textoEstado(e, c)}</span>
              <Button variant="ghost" size="sm" className="ml-auto text-destructive" onClick={async () => {
                try { await desconectarTv(c.id); toast.success('TV desconectada. Ela volta para a tela do código.'); await aoMudar(); }
                catch (err) { toast.error(err instanceof Error ? err.message : 'Não deu para desconectar.'); }
              }}>Desconectar</Button>
            </div>
          );
        })}
      </div>

      {/* Barra de publicar */}
      <div className="sticky bottom-0 -mx-1 px-1 py-3 bg-background/90 backdrop-blur flex flex-wrap items-center gap-3 border-t">
        <Button variant="ghost" className="text-destructive" onClick={() => setExcluindo(true)}>
          <Trash2 className="h-4 w-4 mr-1.5" />Excluir painel
        </Button>
        <span className={`ml-auto text-sm ${sujo ? 'text-amber-600 font-medium' : 'text-muted-foreground'}`}>
          {sujo ? 'Há mudanças que ainda não estão na TV' : 'Nada pendente'}
        </span>
        <Button variant="outline" disabled={!sujo || salvando} onClick={() => setR(doPainel(painel))}>Descartar</Button>
        <Button disabled={!sujo || salvando} onClick={publicar}>
          {salvando ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Tv className="h-4 w-4 mr-1.5" />}
          Publicar na TV
        </Button>
      </div>

      <Galeria
        aberto={galeria}
        tema={r.tema}
        numeros={numeros}
        aoFechar={() => setGaleria(false)}
        aoEscolher={tpl => {
          const nova = novaTela(tpl);
          setR(atual => ({ ...atual, telas: [...atual.telas, nova] }));
          setSel(r.telas.length);
          setVista('edicao');
          setGaleria(false);
        }}
      />

      {telaSel?.template === 'livre' && (
        <Estudio
          aberto={estudio}
          inicial={telaSel.opcoes.cena}
          tema={r.tema}
          visao={visao}
          painelId={painel.id}
          aoAplicar={cena => mudarTelaPorId(telaSel.id, t => ({ ...t, opcoes: { ...t.opcoes, cena } }))}
          aoFechar={() => setEstudio(false)}
        />
      )}

      <DialogConectar aberto={conectando} painelId={painel.id} aoFechar={() => setConectando(false)}
        aoConectar={async () => { setConectando(false); await aoMudar(); }} />

      <Dialog open={excluindo} onOpenChange={setExcluindo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir «{painel.nome}»?</DialogTitle>
            <DialogDescription>As TVs conectadas a ele voltam para a tela do código. Não tem como desfazer.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setExcluindo(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={async () => {
              try { await excluirPainel(painel.id); setExcluindo(false); toast.success('Painel excluído.'); await aoMudar(); }
              catch (e) { toast.error(e instanceof Error ? e.message : 'Não deu para excluir.'); }
            }}>Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── A faixa do topo: em que pé está a TV ────────────────────────────────────

function FaixaDeSituacao({ situacao, telaFixa, sobDemanda, salvando, aoPublicar, aoDescartar, aoConectar, aoSoltar }: {
  situacao: ReturnType<typeof situacaoDoPainel>; telaFixa: string | null; sobDemanda: boolean; salvando: boolean;
  aoPublicar: () => void; aoDescartar: () => void; aoConectar: () => void; aoSoltar: () => void;
}) {
  let cor: string, icone: React.ReactNode, titulo: string, texto: string, acoes: React.ReactNode = null;
  switch (situacao.tipo) {
    case 'rascunho':
      cor = 'border-amber-500/50 bg-amber-500/10';
      icone = <TriangleAlert className="h-5 w-5 text-amber-600" />;
      titulo = 'Você está editando — a TV ainda NÃO mostra estas mudanças';
      texto = 'A TV continua com a última versão publicada. Clique em «Publicar na TV» para mandar.';
      acoes = (
        <>
          <Button size="sm" variant="outline" onClick={aoDescartar} disabled={salvando}>Descartar</Button>
          <Button size="sm" onClick={aoPublicar} disabled={salvando}>
            {salvando && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}Publicar na TV
          </Button>
        </>
      );
      break;
    case 'enviando':
      cor = 'border-sky-500/50 bg-sky-500/10';
      icone = <Loader2 className="h-5 w-5 text-sky-600 animate-spin" />;
      titulo = 'Publicado — a TV está pegando a versão nova';
      texto = 'Leva poucos segundos. Não precisa fazer nada.';
      break;
    case 'no_ar':
      cor = 'border-emerald-500/50 bg-emerald-500/10';
      icone = <CheckCircle2 className="h-5 w-5 text-emerald-600" />;
      titulo = 'A TV está mostrando exatamente o que está publicado';
      texto = situacao.total > 1
        ? `${situacao.ligadas} de ${situacao.total} TVs ligadas e em dia.`
        : 'TV ligada e em dia.';
      break;
    case 'tvs_desligadas':
      cor = 'border-border bg-muted/50';
      icone = <CircleDashed className="h-5 w-5 text-muted-foreground" />;
      titulo = 'Publicado, mas nenhuma TV está ligada agora';
      texto = situacao.ultimoSinal
        ? `Último sinal às ${horaCurta(situacao.ultimoSinal)}. Quando a TV ligar, ela já abre na versão publicada.`
        : 'Quando a TV ligar, ela já abre na versão publicada.';
      break;
    default:
      cor = 'border-border bg-muted/50';
      icone = <CircleDashed className="h-5 w-5 text-muted-foreground" />;
      titulo = 'Nenhuma TV conectada a este painel';
      texto = 'Abra /#/tv no PC da TV e conecte pelo código.';
      acoes = <Button size="sm" variant="outline" onClick={aoConectar}>Conectar TV</Button>;
  }

  return (
    <div className={`rounded-xl border p-3 sm:p-4 space-y-2 ${cor}`}>
      <div className="flex flex-wrap items-center gap-3">
        {icone}
        <div className="flex-1 min-w-[220px]">
          <div className="font-semibold text-sm">{titulo}</div>
          <div className="text-xs text-muted-foreground">{texto}</div>
        </div>
        {acoes}
      </div>
      {telaFixa && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-sky-600/10 px-3 py-2 text-sm">
          {sobDemanda ? <Radio className="h-4 w-4 text-sky-600" /> : <Pause className="h-4 w-4 text-sky-600" />}
          <span className="flex-1">
            {sobDemanda
              ? <>No ar, sob demanda: <b>«{telaFixa}»</b>. Fica até alguém tirar.</>
              : <>A TV está <b>parada</b> em «{telaFixa}». O rodízio está pausado.</>}
          </span>
          <Button size="sm" variant="outline" onClick={aoSoltar}>
            {sobDemanda ? <><Square className="h-4 w-4 mr-1.5" />Tirar do ar</> : <><Play className="h-4 w-4 mr-1.5" />Voltar ao rodízio</>}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * O controle remoto: qual tela está na TV agora, e escolher outra.
 *
 * Mostra a versão PUBLICADA — é o que a parede tem. A tela acesa é calculada
 * pelo mesmo relógio do rodízio da TV (`telaNoInstante`), então troca junto com
 * ela. Clicar numa tela para a TV nela, na hora; «Rodízio» solta.
 */
function ControleDaTv({ painel, diferencaMs, aoEscolher }: {
  painel: Painel; diferencaMs: number; aoEscolher: (telaId: string | null) => void;
}) {
  const fixa = painel.tela_fixa && painel.telas.some(t => t.id === painel.tela_fixa) ? painel.tela_fixa : null;
  const inicio = painel.atualizado_em ? Date.parse(painel.atualizado_em) : Date.now();
  const calcular = () => telaNoInstante(painel.telas, painel.segundos_por_tela, inicio, Date.now() + diferencaMs);
  const [agora, setAgora] = useState(() => calcular());

  const naVolta = painel.telas.filter(noRodizio);
  useEffect(() => {
    if (fixa || naVolta.length < 2) return;
    let t: ReturnType<typeof setTimeout>;
    const passo = () => {
      const r = calcular();
      setAgora(r);
      t = setTimeout(passo, Math.min(1000, r.restanteMs + 30));
    };
    passo();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixa, inicio, diferencaMs, painel.telas, painel.segundos_por_tela]);

  if (!painel.telas.length) return null;
  const noAr = fixa ? painel.telas.findIndex(t => t.id === fixa)
    : naVolta.length < 2 ? painel.telas.findIndex(noRodizio) : agora.indice;
  const sobDemanda = painel.telas.filter(t => !noRodizio(t));

  const botao = (t: TelaDoPainel, rotulo: string) => {
    const i = painel.telas.indexOf(t);
    return (
      <button
        key={t.id}
        onClick={() => aoEscolher(fixa === t.id && !noRodizio(t) ? null : t.id)}
        className={`h-9 rounded-full border px-3 text-sm flex items-center gap-2 transition-colors ${
          i === noAr ? (fixa ? 'bg-sky-600 text-white border-sky-600' : 'bg-emerald-600 text-white border-emerald-600') : 'hover:bg-accent'}`}
      >
        {i === noAr && <span className="h-2 w-2 rounded-full bg-white animate-pulse" />}
        {rotulo}
        {fixa === t.id && (noRodizio(t) ? <Pin className="h-3.5 w-3.5" /> : <Radio className="h-3.5 w-3.5" />)}
      </button>
    );
  };

  return (
    <div className="rounded-xl border p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">Na TV agora</span>
        <span className="text-muted-foreground">
          {fixa
            ? '— parada nesta tela. Clique em outra para trocar.'
            : naVolta.length > 1
              ? `— rodízio; próxima troca em ${Math.ceil(agora.restanteMs / 1000)} s. Clique numa tela para deixar só ela.`
              : '— rodízio.'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => aoEscolher(null)}
          className={`h-9 rounded-full border px-3 text-sm flex items-center gap-1.5 ${!fixa ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'}`}
        >
          <Play className="h-3.5 w-3.5" />Rodízio
        </button>
        {naVolta.map((t, k) => botao(t, `${k + 1}. ${templateDe(t.template)?.nome ?? ''}`))}
      </div>
      {!!sobDemanda.length && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1"><Radio className="h-3.5 w-3.5" />Sob demanda</span>
          {sobDemanda.map(t => botao(t, templateDe(t.template)?.nome ?? ''))}
        </div>
      )}
    </div>
  );
}

function PontoEstado({ estado }: { estado: EstadoTv }) {
  const cor = { em_dia: 'bg-emerald-500', atualizando: 'bg-sky-500 animate-pulse', fechada: 'bg-muted-foreground/40', sem_sinal: 'bg-red-500/70' }[estado];
  return <span className={`h-2.5 w-2.5 rounded-full ${cor}`} />;
}

function textoEstado(e: EstadoTv, c: ConexaoTv): string {
  switch (e) {
    case 'em_dia': return 'Ligada · mostrando a versão publicada';
    case 'atualizando': return 'Ligada · recebendo a versão nova…';
    case 'fechada': return `Página fechada${c.saiu_em ? ` às ${horaCurta(c.saiu_em)}` : ''}`;
    case 'sem_sinal': return c.ultimo_sinal ? `Sem sinal desde ${horaCurta(c.ultimo_sinal)} (PC desligado ou sem internet)` : 'Ainda não deu sinal';
  }
}

// ── Peças pequenas ───────────────────────────────────────────────────────────

function Segmentado({ valor, opcoes, aoMudar }: {
  valor: string; opcoes: { valor: string; rotulo: string }[]; aoMudar: (v: string) => void;
}) {
  return (
    <div className="inline-flex rounded-md border overflow-hidden">
      {opcoes.map(o => (
        <button key={o.valor} onClick={() => aoMudar(o.valor)}
          className={`px-3 h-9 text-sm ${valor === o.valor ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

/**
 * Escolha de tempo: os prontos, ou «Outro» com minutos e segundos.
 * Com `padrao`, a primeira opção é «Padrão (20 s)» e devolve `null`.
 * Com `arquivo` (tela de vídeo), a primeira de todas é «Duração do arquivo».
 */
function SeletorTempo({ valor, padrao, arquivo, aoMudar }: {
  valor: number | null; padrao?: number;
  arquivo?: { ligado: boolean; segundos: number | null; aoEscolher: () => void };
  aoMudar: (v: number | null) => void;
}) {
  const [outro, setOutro] = useState(false);
  const [min, setMin] = useState('');
  const [seg, setSeg] = useState('');
  const atual = arquivo?.ligado ? 'arquivo'
    : valor == null ? 'padrao' : TEMPOS_PRONTOS.includes(valor) ? String(valor) : 'custom';

  if (outro) {
    const total = (Number(min) || 0) * 60 + (Number(seg) || 0);
    const ok = total >= SEGUNDOS_MIN && total <= SEGUNDOS_MAX;
    return (
      <div className="inline-flex items-center gap-1">
        <Input className="h-8 w-14 px-2" inputMode="numeric" placeholder="min" value={min} onChange={e => setMin(e.target.value.replace(/\D/g, '').slice(0, 2))} />
        <span className="text-xs">min</span>
        <Input className="h-8 w-14 px-2" inputMode="numeric" placeholder="seg" value={seg} onChange={e => setSeg(e.target.value.replace(/\D/g, '').slice(0, 2))} />
        <span className="text-xs">s</span>
        <Button size="sm" className="h-8" disabled={!ok} onClick={() => { aoMudar(total); setOutro(false); }}>OK</Button>
        <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setOutro(false)}><X className="h-3.5 w-3.5" /></Button>
      </div>
    );
  }

  return (
    <select
      className="h-8 rounded-md border bg-background px-2 text-sm"
      value={atual}
      title="Quanto tempo esta tela fica na TV"
      onChange={e => {
        const v = e.target.value;
        if (v === 'arquivo') arquivo?.aoEscolher();
        else if (v === 'padrao') aoMudar(null);
        else if (v === 'outro') {
          const base = valor ?? padrao ?? 20;
          setMin(String(Math.floor(base / 60)));
          setSeg(String(base % 60));
          setOutro(true);
        } else if (v !== 'custom') aoMudar(Number(v));
      }}
    >
      {arquivo && (
        <option value="arquivo">
          Duração do arquivo{arquivo.segundos != null ? ` (${rotuloTempo(arquivo.segundos)})` : ''}
        </option>
      )}
      {padrao != null && <option value="padrao">Padrão ({rotuloTempo(padrao)})</option>}
      {TEMPOS_PRONTOS.map(s => <option key={s} value={s}>{rotuloTempo(s)}</option>)}
      {atual === 'custom' && valor != null && <option value="custom">{rotuloTempo(valor)}</option>}
      <option value="outro">Outro tempo…</option>
    </select>
  );
}

/** A duração de um vídeo (arquivo local ou URL), em segundos; `null` se não der para ler. */
function medirVideo(origem: File | string): Promise<number | null> {
  return new Promise(resolve => {
    const v = document.createElement('video');
    const src = typeof origem === 'string' ? origem : URL.createObjectURL(origem);
    let pronto = false;
    const fim = (d: number | null) => {
      if (pronto) return;
      pronto = true;
      clearTimeout(espera);
      v.removeAttribute('src');
      v.load();
      if (typeof origem !== 'string') URL.revokeObjectURL(src);
      // WEBM gravado no navegador às vezes diz `Infinity`: sem duração.
      resolve(d != null && Number.isFinite(d) && d > 0 ? Math.round(d * 100) / 100 : null);
    };
    const espera = setTimeout(() => fim(null), 15_000);
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => fim(v.duration);
    v.onerror = () => fim(null);
    v.src = src;
  });
}

// ── Um campo de opção ────────────────────────────────────────────────────────

function CampoDaTela({ campo, tela, painelId, aoMudar, aoEnviarVideo, equipes = [] }: {
  campo: CampoOpcao; tela: TelaDoPainel; painelId: string; aoMudar: (v: unknown) => void;
  /** As equipes do setor do painel, para o campo «equipe» (vêm do pacote de números). */
  equipes?: { id: string; nome: string }[];
  /** Vídeo enviado: a URL e a duração medida no arquivo (para «Duração do arquivo»). */
  aoEnviarVideo?: (url: string, duracao: number | null) => void;
}) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);

  switch (campo.tipo) {
    case 'texto': {
      const v = opcao<string>(tela, campo.chave);
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          {campo.max > 60
            ? <Textarea value={v} maxLength={campo.max} rows={3} onChange={e => aoMudar(e.target.value)} />
            : <Input value={v} maxLength={campo.max} onChange={e => aoMudar(e.target.value)} />}
        </div>
      );
    }
    case 'numero': {
      const v = opcao<number | null>(tela, campo.chave);
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          <Input type="number" min={0} step={100} value={v ?? ''} placeholder="Automático"
            onChange={e => aoMudar(e.target.value === '' ? null : Number(e.target.value))} />
          {campo.dica && <p className="text-xs text-muted-foreground">{campo.dica}</p>}
        </div>
      );
    }
    case 'equipe': {
      const v = opcao<string>(tela, campo.chave);
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={v}
            onChange={e => aoMudar(e.target.value)}>
            <option value="">A equipe do painel</option>
            {equipes.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </select>
          {!equipes.length && <p className="text-xs text-muted-foreground">Carregando as equipes do setor…</p>}
        </div>
      );
    }
    case 'equipes': {
      // Vazio = todas (inclusive as criadas depois). Em «Todas», clicar numa
      // equipe começa a escolha por ela. A última marcada não sai: sem nenhuma,
      // seria «Todas» sem o líder ter pedido. Marcou todas = «Todas».
      const v = opcao<string[]>(tela, campo.chave);
      const todas = v.length === 0;
      const alternar = (id: string) => {
        const novas = v.includes(id) ? v.filter(x => x !== id) : [...v, id];
        if (!novas.length) return;
        aoMudar(equipes.length > 1 && equipes.every(e => novas.includes(e.id)) ? [] : novas);
      };
      const chip = (ativo: boolean) =>
        `h-8 rounded-full border px-3 text-sm ${ativo ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'}`;
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={chip(todas)} onClick={() => aoMudar([])}>Todas</button>
            {equipes.map(e => (
              <button key={e.id} type="button" className={chip(v.includes(e.id))} onClick={() => alternar(e.id)}>
                {e.nome}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {!equipes.length ? 'Carregando as equipes do setor…'
              : todas ? 'Todas as equipes do setor que receberam ou têm meta no mês. Clique nas equipes para escolher à mão.'
              : `${v.length} de ${equipes.length} equipes. As escolhidas aparecem mesmo sem recebimento.`}
          </p>
        </div>
      );
    }
    case 'data': {
      const v = opcao<string>(tela, campo.chave);
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          <Input type="date" value={v} onChange={e => aoMudar(e.target.value)} />
          <p className="text-xs text-muted-foreground">Um dia do mês atual.</p>
        </div>
      );
    }
    case 'faixa': {
      const v = opcao<number>(tela, campo.chave);
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <Label>{campo.rotulo}</Label>
            <span className="tabular-nums text-muted-foreground">{v}{campo.sufixo}</span>
          </div>
          <input type="range" className="w-full accent-primary" min={campo.min} max={campo.max} step={campo.passo} value={v}
            onChange={e => aoMudar(Number(e.target.value))} />
        </div>
      );
    }
    case 'liga':
      return (
        <label className="flex items-center justify-between gap-3 text-sm">
          {campo.rotulo}
          <Switch checked={opcao<boolean>(tela, campo.chave)} onCheckedChange={aoMudar} />
        </label>
      );
    case 'escolha': {
      const v = opcao<string>(tela, campo.chave);
      // Muitas escolhas não cabem em botões lado a lado: vira lista.
      if (campo.escolhas.length > 4) {
        return (
          <div className="space-y-1.5">
            <Label>{campo.rotulo}</Label>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={v}
              onChange={e => aoMudar(e.target.value)}>
              {campo.escolhas.map(e => <option key={e.valor} value={e.valor}>{e.rotulo}</option>)}
            </select>
          </div>
        );
      }
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          <div className="flex rounded-md border overflow-hidden">
            {campo.escolhas.map(e => (
              <button key={e.valor} onClick={() => aoMudar(e.valor)}
                className={`flex-1 h-9 text-sm ${v === e.valor ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}>
                {e.rotulo}
              </button>
            ))}
          </div>
        </div>
      );
    }
    case 'midia': {
      const v = opcao<string>(tela, campo.chave);
      return (
        <div className="space-y-1.5">
          <Label>{campo.rotulo}</Label>
          <input ref={arquivo} type="file" hidden
            accept={campo.aceita === 'imagem' ? 'image/png,image/jpeg,image/webp,image/gif' : 'video/mp4,video/webm'}
            onChange={async e => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setEnviando(true);
              try {
                if (campo.aceita === 'video' && aoEnviarVideo) {
                  const [url, duracao] = await Promise.all([enviarMidia(painelId, f, 'video'), medirVideo(f)]);
                  aoEnviarVideo(url, duracao);
                } else {
                  aoMudar(await enviarMidia(painelId, f, campo.aceita));
                }
              }
              catch (err) { toast.error(err instanceof Error ? err.message : 'Não deu para enviar.'); }
              finally { setEnviando(false); }
            }} />
          <Button variant="outline" className="w-full" disabled={enviando} onClick={() => arquivo.current?.click()}>
            <ImagePlus className="h-4 w-4 mr-2" />
            {enviando ? 'Enviando…' : v ? 'Trocar arquivo' : campo.aceita === 'imagem' ? 'Escolher imagem' : 'Escolher vídeo'}
          </Button>
          <p className="text-xs text-muted-foreground">
            {campo.aceita === 'imagem' ? 'PNG, JPG ou WEBP até 8 MB. Ideal 1920×1080.' : 'MP4 ou WEBM até 40 MB.'}
          </p>
        </div>
      );
    }
    case 'cena':
      // O estúdio abre pelo botão do painel de opções (`Editor`).
      return null;
    case 'lancamentos':
      // Desenhado por `RegressivaValores`, direto no `Editor`.
      return null;
  }
}

// ── A vitrine ────────────────────────────────────────────────────────────────

function Galeria({ aberto, tema, numeros, aoFechar, aoEscolher }: {
  aberto: boolean; tema: TemaId; numeros: NumerosTv | null;
  aoFechar: () => void; aoEscolher: (t: TelaDoPainel['template']) => void;
}) {
  // Sem número real ainda (painel novo, mês sem meta), a vitrine mostra o exemplo.
  const amostra = useMemo(() => {
    if (numeros && numeros.meta > 0) return numeros;
    return numerosDemo();
  }, [numeros]);

  return (
    <Dialog open={aberto} onOpenChange={o => { if (!o) aoFechar(); }}>
      <DialogContent className="max-w-5xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Escolha uma tela</DialogTitle>
          <DialogDescription>Cada tela ocupa a TV inteira. Dá para ajustar o título, o tempo e as opções depois.</DialogDescription>
        </DialogHeader>
        {aberto && CATEGORIAS.map(cat => (
          <div key={cat.id} className="space-y-2">
            <h3 className="text-sm font-semibold text-muted-foreground">{cat.nome}</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TEMPLATES.filter(t => t.categoria === cat.id).map(t => (
                <button key={t.id} onClick={() => aoEscolher(t.id)}
                  className="text-left rounded-xl border overflow-hidden hover:ring-2 hover:ring-primary transition-shadow">
                  <Rodizio
                    painel={{ id: `amostra-${t.id}`, nome: '', tema, unidade: 'bruto', segundos_por_tela: 20, tela_fixa: null, telas: [{ id: t.id, template: t.id, opcoes: t.id === 'regressiva' ? AMOSTRA_REGRESSIVA : {} }] }}
                    numeros={amostra}
                    parado
                    style={{ width: '100%', aspectRatio: '16 / 9' }}
                  />
                  <div className="p-3">
                    <div className="font-medium text-sm">{t.nome}</div>
                    <div className="text-xs text-muted-foreground">{t.descricao}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </DialogContent>
    </Dialog>
  );
}

// ── Conectar uma TV ──────────────────────────────────────────────────────────

function DialogConectar({ aberto, painelId, aoFechar, aoConectar }: {
  aberto: boolean; painelId: string; aoFechar: () => void; aoConectar: () => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => { if (aberto) { setCodigo(''); setNome(''); } }, [aberto]);

  const digitos = codigo.replace(/\D/g, '').slice(0, 6);

  const conectar = async () => {
    setEnviando(true);
    try {
      await conectarTv(digitos, painelId, nome);
      toast.success('TV conectada! Ela mostra o painel em poucos segundos.');
      aoConectar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não deu para conectar.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={o => { if (!o) aoFechar(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Conectar TV</DialogTitle>
          <DialogDescription>
            No PC da TV, abra <b>{origemParaTv(window.location.hostname, window.location.origin)}/#/tv</b>. Digite aqui o código de 6 dígitos que aparecer.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Input
            autoFocus inputMode="numeric" placeholder="000 000" value={digitos}
            onChange={e => setCodigo(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && digitos.length === 6) void conectar(); }}
            className="text-center text-3xl tracking-[0.4em] h-16 font-bold"
          />
          <div className="space-y-1.5">
            <Label>Nome da TV (opcional)</Label>
            <Input value={nome} maxLength={40} onChange={e => setNome(e.target.value)} placeholder="Ex.: TV da entrada" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={aoFechar}>Cancelar</Button>
          <Button onClick={conectar} disabled={enviando || digitos.length !== 6}>Conectar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
