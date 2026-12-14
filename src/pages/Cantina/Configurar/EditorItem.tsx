/**
 * EditorItem — criar ou alterar um item do cardápio (14/12/2026).
 *
 * Do lado esquerdo o formulário, do direito o card do jeito que o colaborador
 * vai ver, mudando enquanto a pessoa digita. Quem configura não precisa
 * imaginar o resultado.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Clock, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import {
  CATEGORIAS, fotoDeExemplo, fotoDoItem, lerPreco, urlDaFoto,
  type CategoriaCantina, type ItemCantina, type ItemConfigCantina,
} from '@/lib/cantina';
import { apagarFotoDoItem, enviarFotoDoItem, type ItemParaSalvar } from '@/services/cantina/cantina.service';
import { CardItem } from '../CardItem';
import { IconeDaCategoria } from '../visual';

interface Rascunho {
  nome: string;
  codigo: string;
  categoria: CategoriaCantina;
  preco: string;
  descricao: string;
  ingredientes: string[];
  opcoes: string[];
  foto_url: string | null;
  ativo: boolean;
  comHorario: boolean;
  pedido_de: string;
  pedido_ate: string;
}

function rascunhoDe(item: ItemConfigCantina | null): Rascunho {
  return {
    nome: item?.nome ?? '',
    codigo: item ? String(item.codigo) : '',
    categoria: item?.categoria ?? 'lanches',
    preco: item ? item.preco.toFixed(2).replace('.', ',') : '',
    descricao: item?.descricao ?? '',
    ingredientes: item?.ingredientes ?? [],
    opcoes: item?.opcoes ?? [],
    foto_url: item?.foto_url ?? null,
    ativo: item?.ativo ?? true,
    comHorario: !!item?.pedido_de,
    pedido_de: item?.pedido_de ?? '07:00',
    pedido_ate: item?.pedido_ate ?? '14:00',
  };
}

const CAMPO = 'w-full rounded-xl border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40';

/** Lista de etiquetas: digita e aperta Enter (ou vírgula). */
function Etiquetas({
  valores, onMudar, placeholder, max, rotulo,
}: { valores: string[]; onMudar: (v: string[]) => void; placeholder: string; max: number; rotulo: string }) {
  const [texto, setTexto] = useState('');
  const somar = () => {
    const v = texto.trim();
    if (!v) return;
    if (!valores.some(x => x.toLowerCase() === v.toLowerCase()) && valores.length < max) onMudar([...valores, v]);
    setTexto('');
  };
  return (
    <div className={cn(CAMPO, 'flex min-h-11 flex-wrap items-center gap-1.5 py-2')}>
      {valores.map(v => (
        <span key={v} className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-medium">
          {v}
          <button type="button" onClick={() => onMudar(valores.filter(x => x !== v))} aria-label={`Tirar ${v}`}
            className="rounded text-muted-foreground hover:text-foreground">
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={texto}
        aria-label={rotulo}
        onChange={e => setTexto(e.target.value.replace(',', ''))}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); somar(); }
          if (e.key === 'Backspace' && !texto && valores.length) onMudar(valores.slice(0, -1));
        }}
        onBlur={somar}
        placeholder={valores.length ? '' : placeholder}
        className="min-w-[8rem] flex-1 bg-transparent py-0.5 outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}

function Campo({ rotulo, dica, children, className }: { rotulo: string; dica?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-sm font-semibold text-foreground">{rotulo}</span>
      {children}
      {dica && <span className="block text-xs text-muted-foreground">{dica}</span>}
    </label>
  );
}

export function EditorItem({
  aberto, item, onFechar, onSalvar, onExcluir,
}: {
  aberto: boolean;
  /** `null` = item novo. */
  item: ItemConfigCantina | null;
  onFechar: () => void;
  onSalvar: (dados: ItemParaSalvar, fotoAntiga: string | null) => Promise<ItemConfigCantina | null>;
  onExcluir: (item: ItemConfigCantina) => Promise<boolean>;
}) {
  const [r, setR] = useState<Rascunho>(() => rascunhoDe(item));
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const entradaFoto = useRef<HTMLInputElement>(null);
  /** Fotos enviadas nesta edição: a que não ficar no item sai do balde. */
  const enviadas = useRef<string[]>([]);

  // Cada abertura começa do item escolhido (ou em branco).
  useEffect(() => { if (aberto) { setR(rascunhoDe(item)); enviadas.current = []; } }, [aberto, item]);

  /** Fecha e limpa do balde as fotos enviadas que não ficaram no item. */
  function fechar(ficou: string | null = null) {
    for (const f of enviadas.current) if (f !== ficou) void apagarFotoDoItem(f);
    enviadas.current = [];
    onFechar();
  }

  const mudar = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => setR(x => ({ ...x, [k]: v }));
  const preco = lerPreco(r.preco);

  const previa = useMemo<ItemCantina>(() => ({
    id: item?.id ?? 'novo',
    codigo: Number(r.codigo) || item?.codigo || 0,
    nome: r.nome.trim() || 'Nome do item',
    descricao: r.descricao.trim() || null,
    ingredientes: r.ingredientes,
    preco: Number.isFinite(preco) ? preco : 0,
    foto_url: r.foto_url,
    categoria: r.categoria,
    opcoes: r.opcoes,
    pedido_de: r.comHorario ? r.pedido_de : null,
    pedido_ate: r.comHorario ? r.pedido_ate : null,
  }), [r, preco, item]);

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    setEnviandoFoto(true);
    try {
      const caminho = await enviarFotoDoItem(arquivo);
      enviadas.current.push(caminho);
      mudar('foto_url', caminho);
      toast.success('Foto carregada. Salve o item para valer.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível enviar a foto.');
    } finally {
      setEnviandoFoto(false);
      if (entradaFoto.current) entradaFoto.current.value = '';
    }
  }

  async function salvar() {
    if (!r.nome.trim()) { toast.error('Dê um nome ao item.'); return; }
    if (!Number.isFinite(preco) || preco < 0) { toast.error('Preço inválido. Exemplo: 18,50'); return; }
    if (r.comHorario && r.pedido_de >= r.pedido_ate) { toast.error('O horário do item precisa começar antes de terminar.'); return; }
    const codigo = r.codigo.trim() ? Number(r.codigo) : null;
    if (codigo !== null && (!Number.isInteger(codigo) || codigo <= 0)) { toast.error('O número do item precisa ser inteiro e maior que zero.'); return; }

    setSalvando(true);
    const salvo = await onSalvar({
      id: item?.id,
      codigo,
      nome: r.nome.trim(),
      descricao: r.descricao.trim() || null,
      ingredientes: r.ingredientes,
      preco,
      foto_url: r.foto_url,
      categoria: r.categoria,
      ativo: r.ativo,
      pedido_de: r.comHorario ? r.pedido_de : null,
      pedido_ate: r.comHorario ? r.pedido_ate : null,
      opcoes: r.opcoes,
    }, item?.foto_url ?? null);
    setSalvando(false);
    if (salvo) {
      toast.success(item ? 'Item atualizado.' : `«${salvo.nome}» entrou no cardápio.`);
      fechar(salvo.foto_url);
    }
  }

  const exemplo = !r.foto_url && item ? fotoDeExemplo({ codigo: item.codigo, foto_url: null }) : false;
  const fotoAtual = r.foto_url ? urlDaFoto(r.foto_url) : (item ? fotoDoItem({ codigo: item.codigo, foto_url: null }) : null);

  return (
    <Sheet open={aberto} onOpenChange={o => { if (!o && !salvando) fechar(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[920px] overflow-y-auto p-0">
        <div className="sticky top-0 z-10 border-b bg-background/95 px-5 py-4 backdrop-blur">
          <SheetHeader className="text-left">
            <SheetTitle>{item ? `Editar «${item.nome}»` : 'Novo item no cardápio'}</SheetTitle>
            <SheetDescription>
              À direita, o card como o colaborador vai ver. Nada muda para ninguém até você salvar.
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="grid gap-6 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-5">
            {/* Foto */}
            <div className="space-y-1.5">
              <span className="text-sm font-semibold">Foto</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => entradaFoto.current?.click()}
                  disabled={enviandoFoto}
                  className="group relative flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-muted/40 hover:border-primary/60"
                >
                  {fotoAtual ? (
                    <img src={fotoAtual} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-7 w-7 text-muted-foreground" />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {enviandoFoto ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                  </span>
                  {enviandoFoto && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </span>
                  )}
                </button>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p>Foto do próprio lanche vende mais. Tire com o celular, de cima ou de lado, com boa luz.</p>
                  {exemplo && <p className="font-medium text-amber-700 dark:text-amber-400">Hoje aparece uma foto de exemplo. Troque pela foto de verdade.</p>}
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={enviandoFoto} onClick={() => entradaFoto.current?.click()}>
                      {r.foto_url ? 'Trocar foto' : 'Escolher foto'}
                    </Button>
                    {r.foto_url && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => mudar('foto_url', null)}>Tirar foto</Button>
                    )}
                  </div>
                </div>
                <input
                  ref={entradaFoto} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                  onChange={e => { void escolherFoto(e.target.files?.[0]); }}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
              <Campo rotulo="Nome">
                <input value={r.nome} maxLength={60} onChange={e => mudar('nome', e.target.value)}
                  placeholder="Ex.: X-Salada" className={cn(CAMPO, 'h-11')} autoFocus={!item} />
              </Campo>
              <Campo rotulo="Número" dica="Como o balcão chama.">
                <input value={r.codigo} inputMode="numeric" onChange={e => mudar('codigo', e.target.value.replace(/\D/g, ''))}
                  placeholder="automático" className={cn(CAMPO, 'h-11')} />
              </Campo>
            </div>

            <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
              <Campo rotulo="Preço">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                  <input value={r.preco} inputMode="decimal" onChange={e => mudar('preco', e.target.value)}
                    placeholder="0,00" className={cn(CAMPO, 'h-11 pl-9 font-semibold tabular-nums')} />
                </div>
              </Campo>
              <div className="space-y-1.5">
                <span className="text-sm font-semibold">Categoria</span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIAS.map(c => (
                    <button key={c.id} type="button" onClick={() => mudar('categoria', c.id)}
                      className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
                        r.categoria === c.id ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-accent')}>
                      <IconeDaCategoria categoria={c.id} className="h-4 w-4" /> {c.rotulo}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Campo rotulo="Descrição" dica={`${r.descricao.length}/300 · opcional`}>
              <textarea value={r.descricao} maxLength={300} rows={2} onChange={e => mudar('descricao', e.target.value)}
                placeholder="Uma frase que dá água na boca." className={cn(CAMPO, 'resize-none py-2.5')} />
            </Campo>

            <div className="space-y-1.5">
              <span className="text-sm font-semibold">Ingredientes</span>
              <Etiquetas rotulo="Ingredientes" valores={r.ingredientes} onMudar={v => mudar('ingredientes', v)} max={30}
                placeholder="Digite um e aperte Enter (pão, queijo, alface…)" />
            </div>

            <div className="space-y-1.5">
              <span className="text-sm font-semibold">Sabores ou opções</span>
              <Etiquetas rotulo="Sabores" valores={r.opcoes} onMudar={v => mudar('opcoes', v)} max={20}
                placeholder="Ex.: Coca-Cola, Fanta Uva… (deixe vazio se não tiver)" />
              <span className="block text-xs text-muted-foreground">Se tiver opção, quem pede escolhe uma delas ao adicionar.</span>
            </div>

            <div className="rounded-2xl border p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-semibold"><Clock className="h-4 w-4" /> Só em um horário</p>
                  <p className="text-xs text-muted-foreground">Ex.: lanche da manhã só até 11:00. Desligado = o horário da cantina.</p>
                </div>
                <Switch checked={r.comHorario} onCheckedChange={v => mudar('comHorario', v)} aria-label="Limitar horário do item" />
              </div>
              {r.comHorario && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  Aceita pedido das
                  <input type="time" value={r.pedido_de} onChange={e => mudar('pedido_de', e.target.value)} className={cn(CAMPO, 'h-10 w-auto')} />
                  às
                  <input type="time" value={r.pedido_ate} onChange={e => mudar('pedido_ate', e.target.value)} className={cn(CAMPO, 'h-10 w-auto')} />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border p-3.5">
              <div>
                <p className="text-sm font-semibold">Aparece no cardápio</p>
                <p className="text-xs text-muted-foreground">Acabou hoje? Desligue aqui e ligue de novo amanhã. Nada se perde.</p>
              </div>
              <Switch checked={r.ativo} onCheckedChange={v => mudar('ativo', v)} aria-label="Item no cardápio" />
            </div>
          </div>

          {/* Prévia */}
          <aside className="space-y-2 lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Como fica para o colaborador</p>
            <div className={cn('pointer-events-none', !r.ativo && 'opacity-50 grayscale')}>
              <CardItem item={previa} janela={{ estado: 'aberta' }} quantidade={0} onSomar={() => undefined} aberta />
            </div>
            {!r.ativo && <p className="text-xs text-muted-foreground">Desligado: não aparece para ninguém.</p>}
          </aside>
        </div>

        <div className="sticky bottom-0 flex items-center justify-between gap-2 border-t bg-background/95 px-5 py-3 backdrop-blur">
          {item ? (
            <Button type="button" variant="ghost" className="text-rose-600 hover:text-rose-700 hover:bg-rose-500/10"
              onClick={() => setConfirmarExclusao(true)} disabled={salvando}>
              <Trash2 className="mr-1.5 h-4 w-4" /> Excluir
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => fechar()} disabled={salvando}>Cancelar</Button>
            <Button type="button" onClick={() => { void salvar(); }} disabled={salvando || enviandoFoto}>
              {salvando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {item ? 'Salvar' : 'Colocar no cardápio'}
            </Button>
          </div>
        </div>

        <AlertDialog open={confirmarExclusao} onOpenChange={setConfirmarExclusao}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir «{item?.nome}» do cardápio?</AlertDialogTitle>
              <AlertDialogDescription>
                {item && item.vezes_pedido > 0
                  ? `Os ${item.vezes_pedido} pedidos que já tiveram este item continuam como estão. `
                  : ''}
                Se for só por hoje, prefira desligar o item: ele volta com um clique.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Voltar</AlertDialogCancel>
              <AlertDialogAction
                className="bg-rose-600 hover:bg-rose-700"
                onClick={() => {
                  if (!item) return;
                  void onExcluir(item).then(ok => {
                    if (ok) { toast.success('Item excluído.'); fechar(); }
                  });
                }}
              >
                Excluir de vez
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}
