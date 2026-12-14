/**
 * Configurar Cantina — a cantina se arruma sozinha (fase 3, 14/12/2026).
 *
 * Quem atende a cantina entra com o login dela e, sem ninguém do TI no meio:
 *   - liga e desliga o «recebendo pedidos», muda horário, preparo, prazo de
 *     cancelamento e o tamanho das faixas de retirada;
 *   - escreve o aviso do dia que aparece no topo da aba de quem pede;
 *   - monta o cardápio: item novo, preço, foto, sabores, horário do item,
 *     ordem, e liga/desliga o que acabou.
 *
 * Enquanto a aba de pedir não for liberada para a operação
 * (`lib/cantinaLiberacao.ts`), o topo mostra os primeiros passos e lembra de
 * avisar o pessoal do gestão quando estiver tudo pronto.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown, ArrowUp, Camera, Check, ChefHat, Clock, Eye, Loader2, Megaphone, Pencil, Plus, Rocket,
  Search, SlidersHorizontal, Store, UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { ROUTE_PATHS } from '@/lib/index';
import { cn } from '@/lib/utils';
import {
  CATEGORIAS, formatarPreco, fotoDeExemplo, fotoDoItem, janelaDoItem, relogioSP,
  type ConfigCantina, type ItemConfigCantina,
} from '@/lib/cantina';
import { CardItem } from '../CardItem';
import { ImagemItem } from '../visual';
import { EditorItem } from './EditorItem';
import { useConfiguracao } from './useConfiguracao';
import { SoQuemAtende } from '../SoQuemAtende';

const CAMPO = 'rounded-xl border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40';
const FAIXAS = [5, 10, 15, 20, 30, 60] as const;

function normalizar(v: string): string {
  return v.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

// ── Primeiros passos ─────────────────────────────────────────────────────────

function PrimeirosPassos({ itens, config }: { itens: ItemConfigCantina[]; config: ConfigCantina }) {
  const ativos = itens.filter(i => i.ativo);
  const comFoto = ativos.filter(i => !!i.foto_url).length;
  const passos = [
    { feito: ativos.length > 0, titulo: 'Cardápio com preços certos', detalhe: `${ativos.length} ${ativos.length === 1 ? 'item ligado' : 'itens ligados'}. Confira nome, preço e horário de cada um.` },
    { feito: ativos.length > 0 && comFoto === ativos.length, titulo: 'Fotos de verdade', detalhe: `${comFoto} de ${ativos.length} com foto da cantina. As outras mostram exemplo ou desenho.` },
    { feito: !!(config.aviso_titulo || config.aviso_texto), titulo: 'Aviso para o pessoal', detalhe: 'Uma frase de boas-vindas ou as regras de retirada e cobrança.' },
    { feito: false, titulo: 'Avisar a equipe do gestão', detalhe: 'Tudo certo? Avise quem passou o seu login: eles liberam a aba Cantina para a operação inteira.' },
  ];
  const feitos = passos.filter(p => p.feito).length;
  return (
    <section className="relative overflow-hidden rounded-3xl border bg-card p-4 sm:p-5 shadow-sm">
      <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" aria-hidden />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            <Rocket className="h-4 w-4" /> Antes de abrir para todo mundo
          </p>
          <h2 className="mt-1 text-lg font-bold">Deixe a cantina com a sua cara</h2>
          <p className="text-sm text-muted-foreground">
            Por enquanto só você vê o cardápio. A operação passa a ver quando a aba for liberada.
          </p>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold tabular-nums">{feitos}/{passos.length - 1} prontos</span>
      </div>
      <ol className="relative mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {passos.map((p, i) => (
          <motion.li
            key={p.titulo}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
            className={cn('flex gap-3 rounded-2xl border p-3', p.feito ? 'bg-emerald-500/5 border-emerald-500/30' : 'bg-background')}
          >
            <span className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold',
              p.feito ? 'bg-emerald-500 text-white' : 'bg-muted text-muted-foreground',
            )}>
              {p.feito ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight">{p.titulo}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{p.detalhe}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

// ── Funcionamento ────────────────────────────────────────────────────────────

function Funcionamento({
  config, onSalvar,
}: { config: ConfigCantina; onSalvar: (m: Partial<ConfigCantina>) => Promise<boolean> }) {
  const [f, setF] = useState(config);
  const [salvando, setSalvando] = useState(false);
  const mudou = (['abre_as', 'fecha_as', 'preparo_min', 'cancelamento_min', 'faixa_min', 'aviso_titulo', 'aviso_texto'] as const)
    .some(k => (f[k] ?? '') !== (config[k] ?? ''));
  const mudar = <K extends keyof ConfigCantina>(k: K, v: ConfigCantina[K]) => setF(x => ({ ...x, [k]: v }));

  async function salvar() {
    setSalvando(true);
    const ok = await onSalvar({
      abre_as: f.abre_as, fecha_as: f.fecha_as, preparo_min: f.preparo_min,
      cancelamento_min: f.cancelamento_min, faixa_min: f.faixa_min,
      aviso_titulo: f.aviso_titulo ?? '', aviso_texto: f.aviso_texto ?? '',
    });
    setSalvando(false);
    if (ok) toast.success('Funcionamento salvo.');
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5 shadow-sm">
        <h3 className="flex items-center gap-2 font-bold"><Clock className="h-5 w-5 text-primary" /> Horários e regras</h3>

        <div className="space-y-1.5">
          <p className="text-sm font-semibold">Retiradas</p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            das <input type="time" value={f.abre_as} onChange={e => mudar('abre_as', e.target.value)} className={cn(CAMPO, 'h-10')} />
            às <input type="time" value={f.fecha_as} onChange={e => mudar('fecha_as', e.target.value)} className={cn(CAMPO, 'h-10')} />
          </div>
          <p className="text-xs text-muted-foreground">O primeiro e o último horário em que alguém pode passar para buscar.</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-semibold">Horários de retirada a cada</p>
          <div className="flex flex-wrap gap-1.5">
            {FAIXAS.map(n => (
              <button key={n} type="button" onClick={() => mudar('faixa_min', n)}
                className={cn('h-9 rounded-full border px-3.5 text-sm font-medium tabular-nums transition-colors',
                  f.faixa_min === n ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-accent')}>
                {n} min
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Com {f.faixa_min} min, quem pede escolhe {f.abre_as}, {exemploFaixa(f.abre_as, f.faixa_min, 1)}, {exemploFaixa(f.abre_as, f.faixa_min, 2)}…
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Tempo de preparo</span>
            <div className="flex items-center gap-2 text-sm">
              <input type="number" min={0} max={240} value={f.preparo_min}
                onChange={e => mudar('preparo_min', Math.max(0, Math.min(240, Number(e.target.value) || 0)))}
                className={cn(CAMPO, 'h-10 w-24 tabular-nums')} /> minutos
            </div>
            <span className="block text-xs text-muted-foreground">Pedido feito agora só pode ser retirado depois disso.</span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Cancelar até</span>
            <div className="flex items-center gap-2 text-sm">
              <input type="number" min={0} max={240} value={f.cancelamento_min}
                onChange={e => mudar('cancelamento_min', Math.max(0, Math.min(240, Number(e.target.value) || 0)))}
                className={cn(CAMPO, 'h-10 w-24 tabular-nums')} /> min antes
            </div>
            <span className="block text-xs text-muted-foreground">Depois disso, só a cantina cancela.</span>
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5 shadow-sm">
        <h3 className="flex items-center gap-2 font-bold"><Megaphone className="h-5 w-5 text-primary" /> Aviso no topo do cardápio</h3>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Título</span>
          <input value={f.aviso_titulo ?? ''} maxLength={80} onChange={e => mudar('aviso_titulo', e.target.value)}
            placeholder="Ex.: Bom dia! Hoje tem bolo de pote." className={cn(CAMPO, 'h-11 w-full')} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Texto</span>
          <textarea value={f.aviso_texto ?? ''} maxLength={400} rows={3} onChange={e => mudar('aviso_texto', e.target.value)}
            placeholder="Regras de retirada, cobrança, novidades…" className={cn(CAMPO, 'w-full resize-none py-2.5')} />
          <span className="block text-right text-xs text-muted-foreground tabular-nums">{(f.aviso_texto ?? '').length}/400</span>
        </label>
        {(f.aviso_titulo || f.aviso_texto) && (
          <div className="flex gap-2.5 rounded-xl border bg-muted/40 px-3 py-2.5">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 text-[13px] leading-snug">
              {f.aviso_titulo && <p className="font-semibold">{f.aviso_titulo}</p>}
              {f.aviso_texto && <p className="mt-0.5 text-muted-foreground">{f.aviso_texto}</p>}
            </div>
          </div>
        )}
      </section>

      <div className="lg:col-span-2 flex justify-end gap-2">
        {mudou && <Button variant="ghost" onClick={() => setF(config)} disabled={salvando}>Desfazer</Button>}
        <Button onClick={() => { void salvar(); }} disabled={!mudou || salvando}>
          {salvando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Salvar funcionamento
        </Button>
      </div>
    </div>
  );
}

function exemploFaixa(abre: string, faixa: number, n: number): string {
  const [h, m] = abre.split(':').map(Number);
  const t = h * 60 + m + faixa * n;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

// ── Cardápio ─────────────────────────────────────────────────────────────────

function LinhaItem({
  item, primeiro, ultimo, podeOrdenar, onEditar, onAtivo, onMover,
}: {
  item: ItemConfigCantina; primeiro: boolean; ultimo: boolean; podeOrdenar: boolean;
  onEditar: () => void; onAtivo: () => void; onMover: (p: -1 | 1) => void;
}) {
  const exemplo = fotoDeExemplo(item);
  return (
    <motion.li
      layout
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
      className={cn('flex items-center gap-3 rounded-2xl border bg-card p-2.5 pr-3 shadow-sm', !item.ativo && 'bg-muted/40')}
    >
      {podeOrdenar && (
        <div className="flex flex-col">
          <button type="button" disabled={primeiro} onClick={() => onMover(-1)} aria-label="Subir"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25">
            <ArrowUp className="h-4 w-4" />
          </button>
          <button type="button" disabled={ultimo} onClick={() => onMover(1)} aria-label="Descer"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25">
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
      )}
      <button type="button" onClick={onEditar} className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl">
        <ImagemItem categoria={item.categoria} foto={fotoDoItem(item)} nome={item.nome} className={cn('absolute inset-0 h-full w-full', !item.ativo && 'grayscale opacity-60')} tamanhoIcone="w-6 h-6" />
        {exemplo && (
          <span className="absolute inset-x-0 bottom-0 bg-amber-500/90 py-px text-center text-[9px] font-bold uppercase tracking-wide text-white">exemplo</span>
        )}
        {!item.foto_url && !exemplo && (
          <span className="absolute bottom-1 right-1 rounded-full bg-black/55 p-0.5 text-white"><Camera className="h-3 w-3" /></span>
        )}
      </button>
      <button type="button" onClick={onEditar} className="min-w-0 flex-1 text-left">
        <p className={cn('truncate font-semibold', !item.ativo && 'text-muted-foreground')}>
          <span className="mr-1.5 text-xs font-medium text-muted-foreground tabular-nums">#{item.codigo}</span>{item.nome}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {CATEGORIAS.find(c => c.id === item.categoria)?.rotulo}
          {item.pedido_de ? ` · pedidos ${item.pedido_de}–${item.pedido_ate}` : ' · horário da cantina'}
          {item.opcoes.length > 0 && ` · ${item.opcoes.length} ${item.opcoes.length === 1 ? 'opção' : 'opções'}`}
        </p>
      </button>
      <span className="hidden sm:block w-24 text-right font-bold tabular-nums">{formatarPreco(item.preco)}</span>
      <div className="flex items-center gap-2">
        <Switch checked={item.ativo} onCheckedChange={onAtivo} aria-label={item.ativo ? `Desligar ${item.nome}` : `Ligar ${item.nome}`} />
        <Button variant="ghost" size="icon" onClick={onEditar} aria-label={`Editar ${item.nome}`}><Pencil className="h-4 w-4" /></Button>
      </div>
    </motion.li>
  );
}

// ── Página ───────────────────────────────────────────────────────────────────

type Aba = 'cardapio' | 'funcionamento';

export default function ConfigurarCantina() {
  return <SoQuemAtende><Configuracao /></SoQuemAtende>;
}

function Configuracao() {
  const c = useConfiguracao();
  const [aba, setAba] = useState<Aba>('cardapio');
  const [busca, setBusca] = useState('');
  const [editando, setEditando] = useState<ItemConfigCantina | null | 'novo'>(null);
  const [previa, setPrevia] = useState(false);
  const [mudandoAberta, setMudandoAberta] = useState(false);

  const itens = useMemo(() => c.dados?.itens ?? [], [c.dados]);
  const filtrados = useMemo(() => {
    const t = normalizar(busca.trim());
    return t ? itens.filter(i => normalizar(`${i.codigo} ${i.nome} ${i.descricao ?? ''}`).includes(t)) : itens;
  }, [itens, busca]);

  if (!c.dados) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
        {c.erro ? (
          <>
            <UtensilsCrossed className="h-10 w-10" />
            <p className="text-sm">{c.erro}</p>
            <Button variant="outline" onClick={() => { void c.recarregar(); }}>Tentar de novo</Button>
          </>
        ) : <Loader2 className="h-6 w-6 animate-spin" />}
      </div>
    );
  }

  const { config, liberada } = c.dados;
  const agoraMin = relogioSP(Date.parse(c.dados.agora)).minutos;
  const ativos = itens.filter(i => i.ativo);

  async function alternarAberta(v: boolean) {
    setMudandoAberta(true);
    await c.gravarConfig({ aberta: v });
    setMudandoAberta(false);
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-5 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight">
            <SlidersHorizontal className="h-6 w-6 text-primary" /> Configurar a Cantina
          </h1>
          <p className="text-sm text-muted-foreground">
            {ativos.length} {ativos.length === 1 ? 'item' : 'itens'} no cardápio · retiradas das {config.abre_as} às {config.fecha_as}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className={cn(
            'flex h-10 items-center gap-2.5 rounded-xl border px-3 text-sm font-semibold transition-colors',
            config.aberta ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground',
          )}>
            {mudandoAberta ? <Loader2 className="h-4 w-4 animate-spin" /> : (
              <span className={cn('h-2.5 w-2.5 rounded-full', config.aberta ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/50')} />
            )}
            {config.aberta ? 'Recebendo pedidos' : 'Pedidos pausados'}
            <Switch checked={config.aberta} disabled={mudandoAberta} onCheckedChange={v => { void alternarAberta(v); }} aria-label="Recebendo pedidos" />
          </label>
          <Button variant="outline" onClick={() => setPrevia(true)}><Eye className="mr-1.5 h-4 w-4" /> Ver como o colaborador</Button>
          <Button variant="ghost" asChild><Link to={ROUTE_PATHS.CANTINA_PAINEL}><ChefHat className="mr-1.5 h-4 w-4" /> Painel</Link></Button>
        </div>
      </header>

      {!liberada && <PrimeirosPassos itens={itens} config={config} />}

      <div className="inline-flex rounded-2xl border bg-muted/50 p-1">
        {([['cardapio', 'Cardápio', UtensilsCrossed], ['funcionamento', 'Funcionamento e aviso', Clock]] as const).map(([id, rotulo, Icone]) => (
          <button key={id} type="button" onClick={() => setAba(id)}
            className={cn('relative inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors',
              aba === id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {aba === id && <motion.span layoutId="aba-config-cantina" className="absolute inset-0 rounded-xl bg-background shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <Icone className="relative h-4 w-4" /><span className="relative">{rotulo}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={aba} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
          {aba === 'funcionamento' ? (
            <Funcionamento config={config} onSalvar={c.gravarConfig} />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar item"
                    className={cn(CAMPO, 'h-10 w-full pl-9')} />
                </div>
                <Button onClick={() => setEditando('novo')}><Plus className="mr-1.5 h-4 w-4" /> Novo item</Button>
              </div>
              <p className="text-xs text-muted-foreground">
                As setas mudam a ordem do cardápio. A chave liga e desliga o item na hora (acabou? desligue).
                {busca && ' Para mudar a ordem, limpe a busca.'}
              </p>
              {filtrados.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed py-14 text-center text-muted-foreground">
                  <Store className="h-9 w-9" />
                  <p className="text-sm">{busca ? 'Nenhum item com esse nome.' : 'O cardápio está vazio. Comece pelo primeiro item.'}</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {filtrados.map((item, i) => (
                    <LinhaItem
                      key={item.id}
                      item={item}
                      primeiro={i === 0}
                      ultimo={i === filtrados.length - 1}
                      podeOrdenar={!busca}
                      onEditar={() => setEditando(item)}
                      onAtivo={() => { void c.alternarAtivo(item); }}
                      onMover={p => { void c.mover(item.id, p); }}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <EditorItem
        aberto={editando !== null}
        item={editando === 'novo' ? null : editando}
        onFechar={() => setEditando(null)}
        onSalvar={c.gravarItem}
        onExcluir={c.remover}
      />

      <Sheet open={previa} onOpenChange={setPrevia}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl">
          <SheetHeader className="text-left">
            <SheetTitle>Assim o colaborador vê o cardápio agora</SheetTitle>
            <SheetDescription>
              Os itens fora do horário aparecem com cadeado. {config.aberta ? '' : 'Com os pedidos pausados, ninguém consegue adicionar.'}
            </SheetDescription>
          </SheetHeader>
          {(config.aviso_titulo || config.aviso_texto) && (
            <div className="mt-3 flex max-w-2xl gap-2.5 rounded-xl border bg-muted/40 px-3 py-2.5">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 text-[13px] leading-snug">
                {config.aviso_titulo && <p className="font-semibold">{config.aviso_titulo}</p>}
                {config.aviso_texto && <p className="mt-0.5 text-muted-foreground">{config.aviso_texto}</p>}
              </div>
            </div>
          )}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {ativos.map(item => (
              <div key={item.id} className="pointer-events-none">
                <CardItem item={item} janela={janelaDoItem(item, agoraMin)} quantidade={0} onSomar={() => undefined} aberta={config.aberta} />
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
