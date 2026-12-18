/**
 * A porta do buraco negro no App: leve, sempre montada, acima de todas as
 * rotas (sistema, Modo TV, TV da parede, login). Escuta o estado
 * (`estado.ts`) e só baixa a cena (`BuracoNegro.tsx`) quando o super_admin
 * ativa o buraco.
 *
 * Durante o escuro ela mesma pinta o preto, sem esperar a cena carregar: quem
 * recarregar a página nos créditos continua no escuro desde o primeiro quadro.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuthOpcional } from '@/hooks/useAuth';
import { lerParametro, ligarBanco, relogio, useBuracoNegro } from './estado';
import { momento, noEscuro, type Fase } from './tempo';

const Cena = lazy(() => import('./BuracoNegro'));

export function PortaoBuracoNegro() {
  useEffect(() => { lerParametro(); }, []);
  const logado = !!useAuthOpcional()?.user;
  useEffect(() => ligarBanco(logado), [logado]);

  const { estado, ensaio, controla } = useBuracoNegro();
  const [fase, setFase] = useState<Fase>('nada');

  useEffect(() => {
    const agora = relogio(ensaio);
    let id = 0;
    const tique = () => {
      const f = momento(agora(), estado).fase;
      setFase(f);
      // Ligado (ou acabando de desligar): olha a cada 100 ms; parado: a cada 1 s.
      id = window.setTimeout(tique, f === 'nada' ? 1000 : 100);
    };
    tique();
    return () => window.clearTimeout(id);
  }, [estado, ensaio]);

  if (fase === 'nada' && !ensaio) return null;
  return (
    <>
      {noEscuro(fase) && createPortal(
        <div aria-hidden className="bn-cortina" style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 2147483000, cursor: 'none' }} />,
        document.body,
      )}
      <Suspense fallback={null}>
        <Cena estado={estado} ensaio={ensaio} controla={controla} />
      </Suspense>
    </>
  );
}
