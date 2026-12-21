/** BatalhaDoPainel.tsx — a Batalha Naval na Central de jogos: monta uma nova ou comanda a que está aberta. */
import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { LOCAL, recomecar } from '../bancoLocal';
import { batalhaDoPainel, faltaNoBanco } from '../servico';
import type { ControleBatalha } from '../tipos';
import { ComandoBatalha } from './ComandoBatalha';
import { NovaBatalha } from './NovaBatalha';

const SEM_TV_LIGADA = 'Nenhuma TV deste painel está ligada. Dá para jogar pelos computadores, mas ninguém vê na parede.';
const SEM_TV = 'Conecte uma TV na aba Painéis para a batalha aparecer na parede.';

export default function BatalhaDoPainel({ painelId, tvs }: { painelId: string; tvs: { total: number; ligadas: number } }) {
  const [controle, setControle] = useState<ControleBatalha | null>(null);
  const [situacao, setSituacao] = useState<'carregando' | 'pronto' | 'sem-banco'>('carregando');

  const ler = useCallback(async () => {
    try {
      setControle(await batalhaDoPainel(painelId));
      setSituacao('pronto');
    } catch (e) {
      if (faltaNoBanco(e)) { setSituacao('sem-banco'); return; }
      setSituacao('pronto');
      toast.error(e instanceof Error ? e.message : 'Não deu para carregar a batalha.');
    }
  }, [painelId]);
  useEffect(() => { void ler(); }, [ler]);
  const encerrou = useCallback(() => setControle(null), []);

  if (situacao === 'carregando') return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando…</p>;
  if (situacao === 'sem-banco') {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
        <p className="font-semibold">A Batalha Naval ainda não está no banco.</p>
        <p className="mt-1 text-muted-foreground">Falta aplicar a migration <code>20261217160000_modo_tv_batalha_naval.sql</code>.</p>
      </div>
    );
  }
  const semTv = LOCAL || tvs.ligadas ? null : tvs.total ? SEM_TV_LIGADA : SEM_TV;
  return (
    <>
      {LOCAL && <FaixaDeTeste painelId={painelId} />}
      {controle
        ? <ComandoBatalha key={controle.partida.id} inicial={controle} aoEncerrar={encerrou} semTv={semTv} />
        : <NovaBatalha painelId={painelId} semTv={semTv} aoCriar={() => void ler()} />}
    </>
  );
}

/** Só no `npm run dev`: abre a TV deste painel noutra aba, sem parear nada na produção. */
function FaixaDeTeste({ painelId }: { painelId: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-3 text-sm">
      <span className="min-w-60 flex-1"><b>Teste neste computador.</b> A batalha daqui não vai para a produção. Você entra com o seu nome; as outras pessoas são inventadas.</span>
      <Button size="sm" asChild><a href={`#/tv?demo=1&batalha=${painelId}`} target="_blank" rel="noreferrer">Abrir a TV</a></Button>
      <Button size="sm" variant="outline" onClick={() => { void recomecar().then(() => location.reload()); }}>Recomeçar do zero</Button>
    </div>
  );
}
