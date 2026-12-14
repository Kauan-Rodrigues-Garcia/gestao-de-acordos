/**
 * Cantina — a aba onde o colaborador pede (22/10/2026).
 *
 * Substitui a janela «Pedidos Cantina» do sistema da empresa. Spec:
 * docs/superpowers/specs/2026-10-22-cantina-fases-1-e-2-design.md
 *
 * O link das notificações (`/cantina?pedido=<id>`) abre o pedido direto.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Search, ShoppingBasket, Store, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/hooks/useAuth';
import { CANTINA_LIBERADA, passaTravaCantina } from '@/lib/cantinaLiberacao';
import { cn } from '@/lib/utils';
import {
  CATEGORIAS, formatarPreco, fotoDoItem, janelaDoItem, quantidadeDoItem,
  type CategoriaCantina, type ItemCantina,
} from '@/lib/cantina';
import { useCantina } from './useCantina';
import { CardItem } from './CardItem';
import { ConteudoCarrinho } from './Carrinho';
import { DetalhePedido, Historico, PedidosDeHoje } from './MeusPedidos';
import { IconeDaCategoria } from './visual';
import { type SlideVitrine } from './Vitrine';
import { CabecalhoCantina } from './Cabecalho';

function saudacao(minutos: number): string {
  if (minutos < 12 * 60) return 'Bom dia';
  if (minutos < 18 * 60) return 'Boa tarde';
  return 'Boa noite';
}

/** Disponíveis agora primeiro; o resto (com cadeado) depois, na ordem do cardápio. */
function ordenadosPorJanela(itens: ItemCantina[], agoraMin: number): ItemCantina[] {
  return [...itens].sort((a, b) =>
    Number(janelaDoItem(a, agoraMin).estado !== 'aberta') - Number(janelaDoItem(b, agoraMin).estado !== 'aberta'));
}

function normalizar(v: string): string {
  return v.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/**
 * A trava de liberação (14/12/2026): até o Cleber liberar, só o super_admin
 * entra (o menu já esconde a aba; isto cobre quem digita o endereço).
 */
export default function PaginaCantina() {
  const { perfil } = useAuth();
  if (!passaTravaCantina(perfil?.perfil)) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-24 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <UtensilsCrossed className="h-7 w-7" />
        </span>
        <h1 className="text-xl font-bold">A cantina chega em breve</h1>
        <p className="text-sm text-muted-foreground">
          O cardápio está sendo preparado. Quando os pedidos abrirem, a aba aparece no seu menu.
        </p>
      </div>
    );
  }
  return <CardapioDaCantina />;
}

function CardapioDaCantina() {
  const c = useCantina();
  const { despachar, confirmar: confirmarPedido } = c;
  const { perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const [categoria, setCategoria] = useState<CategoriaCantina | 'tudo'>('tudo');
  const [busca, setBusca] = useState('');
  const [carrinhoAberto, setCarrinhoAberto] = useState(false);

  const pedidoAberto = params.get('pedido');
  const abrirPedido = useCallback((id: string) => {
    setParams(p => { const n = new URLSearchParams(p); n.set('pedido', id); return n; }, { replace: true });
  }, [setParams]);
  const fecharPedido = useCallback(() => {
    setParams(p => { const n = new URLSearchParams(p); n.delete('pedido'); return n; }, { replace: true });
  }, [setParams]);

  const somar = useCallback((item: ItemCantina, opcao: string | null, delta: number) => {
    despachar({ tipo: 'somar', item, opcao, delta });
  }, [despachar]);

  const itens = useMemo(() => c.cardapio?.itens ?? [], [c.cardapio]);
  const categoriasComItem = useMemo(
    () => CATEGORIAS.filter(cat => itens.some(i => i.categoria === cat.id)),
    [itens],
  );
  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return itens.filter(i =>
      (categoria === 'tudo' || i.categoria === categoria)
      && (!termo || normalizar(`${i.codigo} ${i.nome} ${i.descricao ?? ''} ${i.ingredientes.join(' ')}`).includes(termo)));
  }, [itens, categoria, busca]);

  const ordenados = useMemo(() => ordenadosPorJanela(filtrados, c.relogio.minutos), [filtrados, c.relogio.minutos]);

  // Vitrine do cabeçalho: um slide por foto (os dois Guaranás dividem uma),
  // o que dá para pedir agora primeiro.
  const vitrine = useMemo<SlideVitrine[]>(() => {
    const vistas = new Set<string>();
    const slides: SlideVitrine[] = [];
    for (const item of ordenadosPorJanela(itens, c.relogio.minutos)) {
      const foto = fotoDoItem(item);
      if (!foto || vistas.has(foto)) continue;
      vistas.add(foto);
      const janela = janelaDoItem(item, c.relogio.minutos);
      slides.push({
        id: item.id, foto, nome: item.nome, preco: item.preco,
        bloqueio: janela.estado === 'antes' ? `a partir das ${janela.abre}`
          : janela.estado === 'encerrada' ? `encerrado às ${janela.fechou}` : null,
      });
    }
    return slides;
  }, [itens, c.relogio.minutos]);
  const disponiveisAgora = useMemo(
    () => itens.filter(i => janelaDoItem(i, c.relogio.minutos).estado === 'aberta').length,
    [itens, c.relogio.minutos],
  );

  const refCardapio = useRef<HTMLDivElement>(null);
  const irParaCardapio = useCallback(() => {
    refCardapio.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);
  const irParaItem = useCallback((id: string) => {
    setCategoria('tudo');
    setBusca('');
    // Depois do filtro limpo o card existe na tela.
    requestAnimationFrame(() => {
      document.getElementById(`item-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, []);

  const historico = useMemo(() => c.pedidos.filter(p => p.dia !== c.relogio.dia), [c.pedidos, c.relogio.dia]);
  const pedidoSelecionado = c.pedidos.find(p => p.id === pedidoAberto) ?? null;

  const confirmar = useCallback(async (hora: string, observacao: string) => {
    const novo = await confirmarPedido(hora, observacao);
    if (!novo) return false;
    toast.success(`Pedido #${novo.numero} enviado! Retirada às ${hora}.`);
    setCarrinhoAberto(false);
    abrirPedido(novo.id);
    return true;
  }, [confirmarPedido, abrirPedido]);

  const config = c.cardapio?.config;
  const primeiroNome = (perfil?.nome ?? '').split(' ')[0];

  if (!c.cardapio) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
        {c.erroCardapio ? (
          <>
            <UtensilsCrossed className="w-10 h-10" />
            <p className="text-sm">{c.erroCardapio}</p>
            <button type="button" onClick={() => { void c.recarregarCardapio(); }} className="text-sm text-primary underline">Tentar de novo</button>
          </>
        ) : (
          <Loader2 className="w-6 h-6 animate-spin" />
        )}
      </div>
    );
  }

  const propsCarrinho = {
    linhas: c.carrinho, despachar: c.despachar, total: c.total, config: config!,
    agoraMin: c.relogio.minutos, enviando: c.enviando, onConfirmar: confirmar,
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-5 pb-28 lg:pb-8">
      {!CANTINA_LIBERADA && (
        <p className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          Modo de teste: a aba Cantina ainda não foi liberada. Só o super admin vê esta tela e consegue pedir.
        </p>
      )}
      <CabecalhoCantina
        saudacao={saudacao(c.relogio.minutos)}
        primeiroNome={primeiroNome}
        config={config!}
        vitrine={vitrine}
        disponiveisAgora={disponiveisAgora}
        onVerCardapio={irParaCardapio}
        onEscolher={irParaItem}
      />

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <PedidosDeHoje pedidos={c.hoje} onAbrir={abrirPedido} />

          {/* Filtros */}
          <div ref={refCardapio} className="sticky top-0 z-10 scroll-mt-4 -mx-1 px-1 py-2 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={busca}
                onChange={e => setBusca(e.target.value)}
                placeholder="Buscar no cardápio (nome, ingrediente ou número)"
                className="w-full h-11 rounded-xl border bg-card pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {[{ id: 'tudo' as const, rotulo: 'Tudo' }, ...categoriasComItem].map(cat => {
                const ativo = categoria === cat.id;
                return (
                  <button
                    key={cat.id} type="button" onClick={() => setCategoria(cat.id)}
                    className={cn(
                      'shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                      ativo ? 'bg-foreground text-background border-foreground' : 'bg-card hover:bg-accent',
                    )}
                  >
                    {cat.id === 'tudo' ? <Store className="w-4 h-4" /> : <IconeDaCategoria categoria={cat.id} className="w-4 h-4" />} {cat.rotulo}
                  </button>
                );
              })}
            </div>
          </div>

          {ordenados.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">Nada encontrado no cardápio.</p>
          ) : (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
              {ordenados.map(item => (
                <CardItem
                  key={item.id}
                  item={item}
                  janela={janelaDoItem(item, c.relogio.minutos)}
                  quantidade={quantidadeDoItem(c.carrinho, item.id)}
                  onSomar={somar}
                  aberta={config!.aberta}
                />
              ))}
            </div>
          )}

          <Historico pedidos={historico} onAbrir={abrirPedido} />
        </div>

        {/* Carrinho fixo (computador) */}
        <aside className="hidden lg:block">
          <div className="sticky top-4 rounded-3xl border bg-card p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <ShoppingBasket className="w-5 h-5 text-primary" /> Seu pedido
            </h2>
            <ConteudoCarrinho {...propsCarrinho} />
          </div>
        </aside>
      </div>

      {/* Barra do carrinho (celular) */}
      <AnimatePresence>
        {c.total.itens > 0 && (
          <motion.button
            type="button"
            initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }}
            onClick={() => setCarrinhoAberto(true)}
            className="lg:hidden fixed bottom-4 left-4 right-4 z-30 flex items-center justify-between rounded-2xl bg-primary px-5 py-3.5 text-primary-foreground shadow-xl"
          >
            <span className="flex items-center gap-2 font-semibold">
              <ShoppingBasket className="w-5 h-5" /> {c.total.itens} {c.total.itens === 1 ? 'item' : 'itens'}
            </span>
            <span className="font-bold">{formatarPreco(c.total.valor)} ›</span>
          </motion.button>
        )}
      </AnimatePresence>
      <Sheet open={carrinhoAberto} onOpenChange={setCarrinhoAberto}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-3xl lg:hidden">
          <SheetHeader className="text-left">
            <SheetTitle>Seu pedido</SheetTitle>
            <SheetDescription>Confira os itens e escolha o horário de retirada.</SheetDescription>
          </SheetHeader>
          <div className="mt-3"><ConteudoCarrinho {...propsCarrinho} /></div>
        </SheetContent>
      </Sheet>

      <DetalhePedido
        pedido={pedidoSelecionado}
        aberto={!!pedidoSelecionado}
        onFechar={fecharPedido}
        agoraMs={c.agoraMs}
        cancelamentoMin={config!.cancelamento_min}
        versaoConversa={c.versaoConversa}
        onCancelar={c.cancelar}
      />
    </div>
  );
}
