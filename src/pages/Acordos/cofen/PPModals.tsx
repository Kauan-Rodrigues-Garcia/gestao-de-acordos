import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { ModalFilaWhatsApp, type ItemFila } from '@/components/ModalFilaWhatsApp';
import { ModalReagendar, type ReagendarParams } from '@/components/ModalReagendar';
import { ModalConfirmarPagamento } from '@/components/ModalConfirmarPagamento';
import { formatCurrency, formatDate } from '@/lib/index';
import { calcularParcelas, foiUsadoQuarentaPct } from '@/lib/money';
import type { Acordo } from '@/lib/supabase';
import type { AcordoComVinculo } from '@/lib/deduplicarVinculados';

interface PPModalsProps {
  filaAberta: boolean;
  filaWhatsApp: ItemFila[];
  onCloseFilaWhatsApp: () => void;
  usuarioId?: string;
  empresaId?: string;
  confirmandoExclusao: Acordo | null;
  onCancelExclusao: () => void;
  onConfirmExclusao: (a: Acordo) => void;
  confirmandoExclusaoLote: boolean;
  selecionados: string[];
  /** Marcados que não estão na página à vista: a janela do lote avisa. */
  foraDaPagina: number;
  onCancelExclusaoLote: () => void;
  onConfirmExclusaoLote: () => void;
  reagendarAcordo: AcordoComVinculo | null;
  salvandoReagendar: boolean;
  onConfirmReagendar: (params: ReagendarParams) => Promise<void>;
  onCloseReagendar: () => void;
  confirmarPgtoAcordo: AcordoComVinculo | null;
  salvandoConfirmarPgto: boolean;
  onConfirmarPgto: (dataPagamento: string) => Promise<void>;
  onCancelarConfirmarPgto: () => void;
  temPermissaoExcluirLote: boolean;
  onAbrirExclusaoLote: () => void;
  onLimparSelecao: () => void;
  isPP: boolean;
}

export function PPModals({
  filaAberta, filaWhatsApp, onCloseFilaWhatsApp, usuarioId, empresaId,
  confirmandoExclusao, onCancelExclusao, onConfirmExclusao,
  confirmandoExclusaoLote, selecionados, foraDaPagina, onCancelExclusaoLote, onConfirmExclusaoLote,
  reagendarAcordo, salvandoReagendar, onConfirmReagendar, onCloseReagendar,
  confirmarPgtoAcordo, salvandoConfirmarPgto, onConfirmarPgto, onCancelarConfirmarPgto,
  temPermissaoExcluirLote, onAbrirExclusaoLote, onLimparSelecao,
  isPP,
}: PPModalsProps) {
  return (
    <>
      {filaAberta && (
        <ModalFilaWhatsApp
          fila={filaWhatsApp}
          usuarioId={usuarioId}
          empresaId={empresaId}
          modo="lote"
          onClose={onCloseFilaWhatsApp}
        />
      )}

      {confirmandoExclusao && (
        <Dialog open onOpenChange={onCancelExclusao}>
          <DialogContent className="max-w-md" aria-describedby="dash-dlg-excl-desc">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="w-5 h-5" /> Confirmar exclusão
              </DialogTitle>
              <DialogDescription id="dash-dlg-excl-desc" className="sr-only">Confirmar exclusão do acordo selecionado</DialogDescription>
            </DialogHeader>
            <div className="py-2 space-y-4">
              <div className="text-sm text-foreground">
                <p>Excluir o acordo abaixo?</p>
                <p className="text-muted-foreground">Ele fica 3 dias na Lixeira e pode voltar de lá. Depois some de vez.</p>
              </div>
              <div className="p-4 bg-muted/40 border border-border rounded-xl space-y-2">
                {isPP ? (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Código: <span className="text-primary font-mono font-bold">{confirmandoExclusao.instituicao}</span></span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">NR: <span className="text-primary font-mono font-bold">#{confirmandoExclusao.nr_cliente}</span></span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Cliente: <span className="text-foreground font-bold">{confirmandoExclusao.nome_cliente.toUpperCase()}</span></span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Valor: <span className="text-foreground font-bold">{formatCurrency(confirmandoExclusao.valor)}</span></span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Vencimento: <span className="text-foreground">{formatDate(confirmandoExclusao.vencimento)}</span></span>
                </div>
              </div>
            </div>
            <div className="flex gap-3 justify-end mt-4">
              <Button variant="outline" onClick={onCancelExclusao}>Cancelar</Button>
              <Button
                variant="destructive"
                className="bg-destructive hover:bg-destructive/90 text-white gap-2"
                onClick={() => onConfirmExclusao(confirmandoExclusao)}
              >
                <Trash2 className="w-4 h-4" /> Excluir acordo
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {confirmandoExclusaoLote && (
        <Dialog open onOpenChange={onCancelExclusaoLote}>
          <DialogContent className="max-w-sm" aria-describedby="dash-dlg-excl-lote-desc">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="w-4 h-4" /> Excluir {selecionados.length === 1 ? '1 acordo' : `${selecionados.length} acordos`}
              </DialogTitle>
              <DialogDescription id="dash-dlg-excl-lote-desc" className="sr-only">Confirmar exclusão em lote dos acordos selecionados</DialogDescription>
            </DialogHeader>
            <div className="py-2 space-y-2">
              <p className="text-sm text-foreground">
                Excluir {selecionados.length === 1 ? 'o acordo selecionado' : <>os <strong>{selecionados.length}</strong> acordos selecionados</>}? {selecionados.length === 1 ? 'Ele fica' : 'Eles ficam'} 3 dias na Lixeira e podem voltar de lá.
              </p>
              {foraDaPagina > 0 && (
                <p className="text-sm font-medium text-destructive">
                  Atenção: {foraDaPagina === 1 ? '1 deles está' : `${foraDaPagina} deles estão`} em outra página.
                </p>
              )}
            </div>
            <div className="flex gap-2 justify-end mt-4">
              <Button variant="outline" size="sm" onClick={onCancelExclusaoLote}>Cancelar</Button>
              <Button variant="destructive" size="sm" className="gap-1.5" onClick={onConfirmExclusaoLote}>
                <Trash2 className="w-3.5 h-3.5" /> {selecionados.length === 1 ? 'Excluir' : `Excluir os ${selecionados.length}`}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {confirmarPgtoAcordo && (
        <ModalConfirmarPagamento
          aberto={!!confirmarPgtoAcordo}
          salvando={salvandoConfirmarPgto}
          dataInicial={confirmarPgtoAcordo.vencimento}
          onConfirm={onConfirmarPgto}
          onClose={onCancelarConfirmarPgto}
        />
      )}

      {reagendarAcordo && (
        <ModalReagendar
          aberto={!!reagendarAcordo}
          parcelaAtual={reagendarAcordo}
          proximaNumero={(reagendarAcordo.numero_parcela ?? 1) + 1}
          totalParcelas={reagendarAcordo.parcelas ?? 1}
          salvando={salvandoReagendar}
          valorProxima={(() => {
            if (!reagendarAcordo.valor_total || !reagendarAcordo.parcelas) return undefined;
            const usou40 = reagendarAcordo.usou_quarenta_pct ?? foiUsadoQuarentaPct(reagendarAcordo);
            return calcularParcelas(reagendarAcordo.valor_total, reagendarAcordo.parcelas, usou40)[reagendarAcordo.numero_parcela ?? 1];
          })()}
          onConfirm={onConfirmReagendar}
          onClose={onCloseReagendar}
        />
      )}

      <AnimatePresence>
        {selecionados.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 80 }}
            transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
          >
            <div className="flex items-center gap-3 px-5 py-3 rounded-2xl shadow-2xl border border-white/10 bg-gray-900/95 backdrop-blur-md text-white">
              <span className="text-sm font-semibold tabular-nums whitespace-nowrap">
                {selecionados.length} selecionado(s)
              </span>
              <div className="w-px h-5 bg-white/20" />
              {temPermissaoExcluirLote && (
                <Button
                  size="sm" variant="ghost"
                  className="gap-1.5 text-red-400 hover:text-red-300 hover:bg-white/10 text-xs h-8 px-3"
                  onClick={onAbrirExclusaoLote}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir ({selecionados.length})
                </Button>
              )}
              <Button
                size="sm" variant="ghost"
                className="gap-1 text-white/60 hover:text-white hover:bg-white/10 text-xs h-8 px-2"
                onClick={onLimparSelecao}
              >
                <X className="w-3.5 h-3.5" />
                Limpar
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
