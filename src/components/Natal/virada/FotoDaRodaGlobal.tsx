import { useEffect, useMemo, useState } from 'react';
import { relogioNatal } from '../musica';
import { useAgendaDoTrem } from '../trem/agenda';
import { useInscricao } from '../trem/passageiros';
import { CABINES, chaveDaVolta, rodaAberta, viagemDaCabine } from './roda/giro';
import { useCabines } from './roda/cabines';
import { useFotoDaCabine } from './foto/useFotoDaCabine';
import { publicarFotoDaRoda } from './foto/fotoDaRoda';
import { TelaDaFoto } from './foto/TelaDaFoto';
import { LivroDeRecordacoes } from './foto/LivroDeRecordacoes';
import { abrirLivro } from './foto/abrirLivro';

/*
 * A foto da roda-gigante em QUALQUER tela (Cleber, 02/12/2026: «essa mensagem
 * tem de ter som de notificação e aparecer em qualquer tela, não só no
 * Analítico»). Montado no Layout durante a virada.
 *
 * Só trabalha para quem está na fila da roda (quem não está na fila não está
 * em cabine nenhuma): descobre a minha cabine pelo relógio e pelo sorteio,
 * abre o canal com o par (`useFotoDaCabine`), toca o som e mostra o aviso
 * quando o par pede a foto — com o botão para tirar dali mesmo — e abre a
 * foto pronta e o livro de recordações por cima de qualquer página.
 */

/** As viagens das 8 cabines agora (refeitas de 2 em 2 s: a cabine troca de par na plataforma). */
function useViagens(ligado: boolean) {
  const calcular = () => { const t = relogioNatal(); return Array.from({ length: CABINES }, (_, i) => viagemDaCabine(t, i)); };
  const [viagens, setViagens] = useState(calcular);
  useEffect(() => {
    if (!ligado) return;
    const id = window.setInterval(() => {
      const nova = calcular();
      setViagens(v => (v.every((x, i) => x === nova[i]) ? v : nova));
    }, 2000);
    return () => window.clearInterval(id);
  }, [ligado]);
  return viagens;
}

export function FotoDaRodaGlobal({ meuId, semFila = false }: {
  meuId: string | null;
  /** Só o laboratório: não depende da fila (lá não há banco). */
  semFila?: boolean;
}) {
  const { inscricao } = useInscricao('roda');
  const naFila = semFila || !!inscricao?.inscrito;
  const agenda = useAgendaDoTrem();
  const aberta = rodaAberta(relogioNatal(), agenda);
  const ligado = !!meuId && naFila && aberta;
  const viagens = useViagens(ligado);
  const chaves = useMemo(() => (ligado ? [...new Set(viagens.map(chaveDaVolta))] : []), [ligado, viagens]);
  const porChave = useCabines(chaves);
  const cabines = viagens.map((n, i) => (ligado ? porChave.get(chaveDaVolta(n))?.[i] ?? [] : []));
  const minha = meuId ? cabines.findIndex(c => c.some(p => p.id === meuId)) : -1;
  const pessoas = minha >= 0 ? cabines[minha] : [];
  const foto = useFotoDaCabine({ meuId, pessoas, chave: minha >= 0 ? chaveDaVolta(viagens[minha]) : null, cabine: Math.max(0, minha) });
  const nomePar = minha >= 0 ? pessoas.find(p => p.id !== meuId)?.nome ?? '' : '';

  useEffect(() => { publicarFotoDaRoda({ foto, minha, nomePar }); }, [foto, minha, nomePar]);
  useEffect(() => () => publicarFotoDaRoda(null), []);

  return (
    <>
      {foto.foto && meuId && (
        <TelaDaFoto dados={foto.foto} meuId={meuId} comDisparo parEnviouAoVivo={foto.parEnviou.has(foto.foto.semente)}
          aoEnviar={foto.avisarEnvio} aoFechar={foto.fechar} aoAbrirLivro={() => { foto.fechar(); abrirLivro('livro'); }} />
      )}
      <LivroDeRecordacoes meuId={meuId} />
    </>
  );
}
