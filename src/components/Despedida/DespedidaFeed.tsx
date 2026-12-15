import { useEffect, useState } from 'react';
import {
  armazemDoNavegador, DURACAO_SEGUNDOS, formatarRelogio, inicioDaContagem, marcarEncerrada, segundosRestantes,
} from '@/lib/despedida/regras';
import { PostParceria } from './PostParceria';

interface Props {
  novoLink: string;
  semBanco?: boolean;
  /** Teste local: contagem mais curta para ver o fim. */
  duracao?: number;
}

const PARCELAS = 5;

/**
 * O feed de comunicados. Tela branca, só o post e o prazo. O sistema
 * de trás já foi desmontado — não há menu, nem volta.
 *
 * O prazo de 5 minutos aparece como 5 parcelas, uma por minuto: cada minuto
 * que passa quita uma.
 */
export function DespedidaFeed({ novoLink, semBanco = false, duracao = DURACAO_SEGUNDOS }: Props) {
  const [inicio] = useState(() => inicioDaContagem(armazemDoNavegador(), Date.now()));
  const [restam, setRestam] = useState(() => segundosRestantes(inicio, Date.now(), duracao));
  const [abriuOutraAba, setAbriuOutraAba] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setRestam(segundosRestantes(inicio, Date.now(), duracao)), 250);
    return () => window.clearInterval(t);
  }, [inicio, duracao]);

  useEffect(() => {
    if (restam > 0) return;
    marcarEncerrada(armazemDoNavegador());
    window.location.replace(novoLink);
  }, [restam, novoLink]);

  const irAgora = () => {
    marcarEncerrada(armazemDoNavegador());
    const aba = window.open(novoLink, '_blank');
    // Bloqueador de pop-up: vai nesta mesma aba.
    if (!aba) { window.location.replace(novoLink); return; }
    // O navegador só deixa fechar a aba que um script abriu; se não fechar, avisa.
    window.close();
    window.setTimeout(() => setAbriuOutraAba(true), 300);
  };

  const passou = duracao - restam;
  const porParcela = duracao / PARCELAS;
  const ultimoMinuto = restam <= Math.min(60, porParcela);

  if (abriuOutraAba) {
    return (
      <div className="dsp fixed inset-0 z-[9999] grid place-items-center bg-white p-6 text-center">
        <div className="dsp-sobe max-w-sm">
          <img src="/icons/app-192.png" alt="" className="mx-auto h-14 w-14 rounded-2xl" />
          <p className="dsp-display mt-4 text-3xl leading-none">O link novo abriu em outra aba.</p>
          <p className="mt-3 text-[15px] text-[var(--dsp-tinta-2)]">Pode fechar esta aba. Se a outra não abriu,{' '}
            <a href={novoLink} className="font-semibold text-[var(--dsp-ceu)] underline underline-offset-2">abra por aqui</a>.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`dsp fixed inset-0 z-[9999] overflow-y-auto bg-white ${ultimoMinuto ? 'dsp-ultimo-minuto' : ''}`}>
      <header className="sticky top-0 z-10 border-b border-[var(--dsp-linha)] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[600px] items-end gap-3 px-4 pb-3 pt-3">
          <div className="flex min-w-0 items-center gap-2.5 self-center">
            <img src="/icons/app-192.png" alt="" className="h-8 w-8 rounded-[9px]" />
            <p className="dsp-display text-[22px] leading-none">Gestão de Acordos</p>
          </div>
          <div className="ml-auto text-right">
            <p className="dsp-rotulo text-[var(--dsp-tinta-2)]">Este link fecha em</p>
            <p className="dsp-relogio dsp-display text-[30px] leading-none tabular-nums" aria-live="off">{formatarRelogio(restam)}</p>
          </div>
        </div>
        <div className="mx-auto flex max-w-[600px] gap-1 px-4 pb-3"
          role="progressbar" aria-valuemin={0} aria-valuemax={duracao} aria-valuenow={passou}
          aria-label="Prazo deste link">
          {Array.from({ length: PARCELAS }, (_, i) => {
            const cheio = Math.min(1, Math.max(0, (passou - i * porParcela) / porParcela));
            return <span key={i} className="dsp-parcela h-1.5 flex-1 overflow-hidden rounded-full"><i style={{ width: `${cheio * 100}%` }} /></span>;
          })}
        </div>
      </header>

      <main className="mx-auto max-w-[600px] px-3 pb-10 pt-5 sm:px-4">
        <PostParceria novoLink={novoLink} onIrAgora={irAgora} semBanco={semBanco} />
        <p className="dsp-rotulo mt-6 text-center text-[var(--dsp-tinta-2)] opacity-70">Não há outros comunicados</p>
      </main>
    </div>
  );
}
