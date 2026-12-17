/**
 * BatalhaNoSistema.tsx — a porta da Batalha Naval na tela de todo mundo (no
 * `Layout`). Leve: uma leitura ao abrir o sistema e o convite pelo canal pessoal,
 * que já está aberto para o chat. O card e o palco só são baixados quando a
 * pessoa está numa batalha aberta.
 */
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { ninguemOlhando, ouvirVolta } from '@/lib/atencao';
import { identificar, LOCAL } from '../bancoLocal';
import { minhasBatalhas, ouvirConvites } from '../servico';
import type { EstadoBatalha } from '../tipos';

const MonitorBatalha = lazy(() => import('./MonitorBatalha'));

/** Só cobre o aviso perdido: o convite chega na hora pelo canal pessoal. */
const RELER_MS = 3 * 60_000;
const RELER_MINIMO_MS = 60_000;

export function BatalhaNoSistema({ menuAberto, somenteVer = false }: { menuAberto: boolean; somenteVer?: boolean }) {
  const { perfil } = useAuth();
  const perfilId = perfil?.id;
  if (LOCAL && perfil) identificar({ id: perfil.id, nome: perfil.nome, foto: perfil.foto_url ?? null, cargo: perfil.perfil, setor: perfil.setores?.nome ?? null });
  const [batalhas, setBatalhas] = useState<EstadoBatalha[]>([]);

  // Sem a migration (ou sem rede), fica quieto: o sistema segue sem batalha.
  const ler = useCallback(() => {
    minhasBatalhas().then(bs => setBatalhas(antes => {
      // Só entra e sai batalha por aqui; quem cuida de cada uma é o monitor dela.
      const mesmas = antes.length === bs.length && antes.every((a, i) => a.partida.id === bs[i].partida.id);
      return mesmas ? antes : bs;
    }), () => {});
  }, []);

  useEffect(() => {
    if (!perfilId) { setBatalhas([]); return; }
    ler();
    return ouvirConvites(perfilId, ler);
  }, [perfilId, ler]);

  useEffect(() => {
    if (!perfilId) return;
    let ultima = Date.now();
    const talvez = () => {
      if (Date.now() - ultima < RELER_MINIMO_MS) return;
      ultima = Date.now();
      ler();
    };
    const t = setInterval(() => { if (!ninguemOlhando()) talvez(); }, RELER_MS);
    const parar = ouvirVolta(talvez);
    return () => { clearInterval(t); parar(); };
  }, [perfilId, ler]);

  if (!perfilId || !batalhas.length) return null;
  return (
    <Suspense fallback={null}>
      {batalhas.map((b, i) => <MonitorBatalha key={b.partida.id} inicial={b} perfilId={perfilId} somenteVer={somenteVer} menuAberto={menuAberto} indice={i} aoSumir={ler} />)}
    </Suspense>
  );
}
