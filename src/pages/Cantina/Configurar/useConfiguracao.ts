/**
 * useConfiguracao — o estado da tela «Configurar Cantina» (14/12/2026).
 *
 * Sem tempo real: quem configura é uma pessoa só, no balcão. Cada ação grava
 * no banco e atualiza a lista local com o que o banco devolveu; o cache do
 * cardápio de quem pede é invalidado, para a mudança aparecer na hora em quem
 * abrir a aba depois.
 */
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { invalidarCache } from '@/lib/cacheCurto';
import type { ConfigCantina, ConfiguracaoCantina, ItemConfigCantina } from '@/lib/cantina';
import {
  apagarFotoDoItem, excluirItem, lerConfiguracao, ordenarItens, salvarConfig, salvarItem,
  type ItemParaSalvar,
} from '@/services/cantina/cantina.service';

/** A mesma chave de `useCantina`: o cardápio de quem pede. */
const CHAVE_CARDAPIO = 'cantina:cardapio';

const mensagem = (e: unknown, padrao: string) => (e instanceof Error && e.message ? e.message : padrao);

export function useConfiguracao() {
  const [dados, setDados] = useState<ConfiguracaoCantina | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      setDados(await lerConfiguracao());
      setErro(null);
    } catch (e) {
      setErro(mensagem(e, 'Não foi possível abrir a configuração.'));
    }
  }, []);

  useEffect(() => { void recarregar(); }, [recarregar]);

  const trocarItens = useCallback((f: (itens: ItemConfigCantina[]) => ItemConfigCantina[]) => {
    setDados(d => (d ? { ...d, itens: f(d.itens) } : d));
    invalidarCache(CHAVE_CARDAPIO);
  }, []);

  const gravarConfig = useCallback(async (mudancas: Partial<ConfigCantina>): Promise<boolean> => {
    try {
      const config = await salvarConfig(mudancas);
      setDados(d => (d ? { ...d, config: { ...d.config, ...config } } : d));
      invalidarCache(CHAVE_CARDAPIO);
      return true;
    } catch (e) {
      toast.error(mensagem(e, 'Não foi possível salvar.'));
      return false;
    }
  }, []);

  const gravarItem = useCallback(async (item: ItemParaSalvar, fotoAntiga: string | null): Promise<ItemConfigCantina | null> => {
    try {
      const salvo = await salvarItem(item);
      trocarItens(itens => (itens.some(i => i.id === salvo.id)
        ? itens.map(i => (i.id === salvo.id ? salvo : i))
        : [...itens, salvo]));
      if (fotoAntiga && fotoAntiga !== salvo.foto_url) void apagarFotoDoItem(fotoAntiga);
      return salvo;
    } catch (e) {
      toast.error(mensagem(e, 'Não foi possível salvar o item.'));
      return null;
    }
  }, [trocarItens]);

  /** Liga/desliga o item direto da lista, sem abrir o editor. */
  const alternarAtivo = useCallback(async (item: ItemConfigCantina): Promise<void> => {
    const ativo = !item.ativo;
    trocarItens(itens => itens.map(i => (i.id === item.id ? { ...i, ativo } : i)));
    try {
      await salvarItem({ ...item, ativo });
    } catch (e) {
      trocarItens(itens => itens.map(i => (i.id === item.id ? { ...i, ativo: item.ativo } : i)));
      toast.error(mensagem(e, 'Não foi possível mudar o item.'));
    }
  }, [trocarItens]);

  const remover = useCallback(async (item: ItemConfigCantina): Promise<boolean> => {
    try {
      await excluirItem(item.id);
      trocarItens(itens => itens.filter(i => i.id !== item.id));
      void apagarFotoDoItem(item.foto_url);
      return true;
    } catch (e) {
      toast.error(mensagem(e, 'Não foi possível excluir o item.'));
      return false;
    }
  }, [trocarItens]);

  /** Sobe (-1) ou desce (+1) um item na ordem do cardápio. */
  const mover = useCallback(async (id: string, passo: -1 | 1): Promise<void> => {
    const atual = dados?.itens ?? [];
    const i = atual.findIndex(x => x.id === id);
    const j = i + passo;
    if (i < 0 || j < 0 || j >= atual.length) return;
    const nova = [...atual];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    const comOrdem = nova.map((x, n) => ({ ...x, ordem: (n + 1) * 10 }));
    trocarItens(() => comOrdem);
    try {
      await ordenarItens(comOrdem.map(x => x.id));
    } catch (e) {
      trocarItens(() => atual);
      toast.error(mensagem(e, 'Não foi possível mudar a ordem.'));
    }
  }, [dados, trocarItens]);

  return { dados, erro, recarregar, gravarConfig, gravarItem, alternarAtivo, remover, mover };
}
