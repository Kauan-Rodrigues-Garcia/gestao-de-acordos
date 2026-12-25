/**
 * FalhaNaLeitura — «não consegui ler» nunca se passa por «não existe nada».
 *
 * Uma lista vazia por falha de rede ou do banco parecia uma lista vazia de
 * verdade, e a pessoa achava que os acordos (ou os recebimentos) tinham sumido.
 *
 * `faixa` é para quando há conteúdo antigo na tela: avisa em cima dele, sem
 * apagar nada.
 */
import { CloudOff, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function FalhaNaLeitura({
  oQue, aoTentar, tentando = false, faixa = false, className,
}: {
  /** O que não carregou, com artigo: «os acordos», «os recebimentos do mês». */
  oQue: string;
  aoTentar: () => void;
  tentando?: boolean;
  faixa?: boolean;
  className?: string;
}) {
  const botao = (
    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={aoTentar} disabled={tentando}>
      <RefreshCw className={cn('h-3.5 w-3.5', tentando && 'animate-spin')} aria-hidden />
      {tentando ? 'Tentando…' : 'Tentar de novo'}
    </Button>
  );

  if (faixa) {
    return (
      <div role="alert" className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground', className)}>
        <span>Não foi possível atualizar {oQue}. O que está na tela pode estar desatualizado.</span>
        {botao}
      </div>
    );
  }

  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}>
      <CloudOff className="h-8 w-8 text-muted-foreground" aria-hidden />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">Não foi possível carregar {oQue}</p>
        <p className="text-xs text-muted-foreground">
          Os dados continuam salvos. Foi a leitura que falhou agora.
        </p>
      </div>
      {botao}
    </div>
  );
}
