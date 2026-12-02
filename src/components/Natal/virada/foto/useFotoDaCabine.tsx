import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Sorteado } from '../../trem/passageiros';
import { ESTADO_INICIAL, avancar, type Estado, type Mensagem, type Passo } from './combinado';
import { abrirCanalDaCabine, topicoDaCabine, type CanalDaCabine } from './canal';
import { guardarFoto } from './minhasFotos';
import type { DadosDaFoto } from './modelos';
import { prepararSomDaFoto } from './som';
import { tocarSomNotificacao } from '@/lib/som-notificacao';
import { fotoDaDupla, numeroDaFoto, registrarFoto } from './umaPorDupla';

/*
 * A foto da cabine, do lado de quem está nela (Cleber, 01/12/2026): abre o
 * canal da cabine com o par (`canal.ts`), leva o combinado (`combinado.ts`) e,
 * quando os dois clicaram, entrega a foto pronta para a tela (`TelaDaFoto`) e
 * guarda nas «suas fotos» (`minhasFotos.ts`), para abrir de novo depois.
 *
 * Só liga com a dupla completa (cabine de um só não tem foto) e com a roda
 * aberta. A cabine troca de par a cada volta: o canal é refeito com a viagem.
 */

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

export interface FotoDaCabine {
  /** Estou numa cabine com par, com a roda aberta (a câmera aparece). */
  ativo: boolean;
  /** Esta dupla já tem a foto dela (uma por dupla, para sempre): a câmera não tira outra. */
  jaTem: boolean;
  estado: Estado;
  /** A foto que acabou de sair (a tela mostra; `fechar` some com ela). */
  foto: DadosDaFoto | null;
  /** As sementes que o par já mandou para o livro (avisado pelo canal). */
  parEnviou: ReadonlySet<number>;
  clicar(): void;
  desistir(): void;
  fechar(): void;
  /** Avisar o par que eu mandei a foto `semente` para o livro. */
  avisarEnvio(semente: number): void;
}

export function useFotoDaCabine({ meuId, pessoas, chave, cabine }: {
  meuId: string | null;
  /** Quem está na cabine (eu e o par), ou vazio se eu não estou numa cabine com par. */
  pessoas: readonly Sorteado[];
  chave: number | null;
  cabine: number;
}): FotoDaCabine {
  const eu = meuId ? pessoas.find(p => p.id === meuId) ?? null : null;
  const par = eu ? pessoas.find(p => p.id !== meuId) ?? null : null;
  const ativo = !!(eu && par && chave !== null);
  const [estado, setEstado] = useState<Estado>(ESTADO_INICIAL);
  const [foto, setFoto] = useState<DadosDaFoto | null>(null);
  const [parEnviou, setParEnviou] = useState<ReadonlySet<number>>(new Set());
  const [jaTem, setJaTem] = useState(false);
  const jaTemRef = useRef(false);
  jaTemRef.current = jaTem;
  const atual = useRef<Estado>(ESTADO_INICIAL);
  const canal = useRef<CanalDaCabine | null>(null);
  // O que o efeito do canal precisa saber agora, sem refazer o canal a cada render.
  const dupla = useRef({ eu, par, chave, cabine });
  dupla.current = { eu, par, chave, cabine };
  /** O botão do aviso tira a foto dali mesmo (o `clicar` é criado depois do `aplicar`). */
  const clicarDoAviso = useRef<() => void>(() => {});

  const aplicar = useCallback((p: Passo) => {
    atual.current = p.estado;
    setEstado(p.estado);
    if (p.mandar) canal.current?.enviar(p.mandar);
    const { eu: e, par: pr, chave: ch, cabine: cb } = dupla.current;
    if (p.foto && e && pr && ch !== null) {
      // A mesma ordem dos dois lados (a semente decide quem fica de que lado).
      const [a, b] = [e, pr].sort((x, y) => (x.id < y.id ? -1 : 1));
      const dados: DadosDaFoto = { semente: p.foto, cabine: cb, chave: ch, quando: Date.now(), pessoas: [a, b] };
      // Uma foto por dupla (02/12/2026): só aparece depois de registrada como a da dupla.
      setJaTem(true);
      const registro = { chave: ch, cabine: cb, semente: p.foto };
      void registrarFoto(e.id, pr.id, registro).then(async ok => {
        if (!ok) { toast.info(`Você e ${primeiroNome(pr.nome)} já têm a foto de vocês: é uma foto por dupla. 📸`); return; }
        // O número da foto (a mesma para os dois): o desenho das fotos novas sai dele, para não repetir.
        const numero = await numeroDaFoto(e.id, pr.id, registro).catch((): null => null);
        const comNumero: DadosDaFoto = { ...dados, numero };
        guardarFoto(comNumero);
        setFoto(comNumero);
      });
    }
    if (p.parPediu && pr && !jaTemRef.current) {
      // Em qualquer tela, com o som de notificação (Cleber, 02/12/2026), e o
      // botão para tirar a foto dali mesmo, sem ter de ir ao Analítico.
      tocarSomNotificacao('atencao');
      toast.custom(id => (
        <div className="fc-aviso">
          <span className="fc-aviso-camera" aria-hidden="true">📸</span>
          <div>
            <p className="font-extrabold">{primeiroNome(pr.nome)} quer tirar uma foto com você!</p>
            <p className="text-xs opacity-80">Vocês estão juntos na roda-gigante. A foto só sai com os dois.</p>
            <button type="button" className="fc-aviso-botao" onClick={() => { toast.dismiss(id); clicarDoAviso.current(); }}>📸 Tirar a foto</button>
          </div>
        </div>
      ), { id: 'roda-foto-convite', duration: 20_000 });
    }
  }, []);

  const parId = par?.id ?? null;
  useEffect(() => {
    if (!ativo || !meuId || !parId || chave === null) return;
    atual.current = ESTADO_INICIAL;
    setEstado(ESTADO_INICIAL);
    setParEnviou(new Set());
    // A dupla já tem foto (de qualquer dia)? Então a câmera não tira outra.
    setJaTem(false);
    let vivo = true;
    void fotoDaDupla(meuId, parId).then(f => { if (vivo && f) setJaTem(true); });
    const aoReceber = (m: Mensagem) => {
      if (m.tipo === 'enviei') {
        if (m.de === parId) setParEnviou(s => new Set(s).add(m.semente));
        return;
      }
      aplicar(avancar(atual.current, { t: 'recebi', m }, meuId, parId));
    };
    const c = abrirCanalDaCabine(topicoDaCabine(chave, cabine), aoReceber, () => {
      c.enviar({ tipo: 'oi', de: meuId, quero: atual.current.eu });
    });
    canal.current = c;
    const vencer = window.setInterval(() => aplicar(avancar(atual.current, { t: 'venceu', agora: Date.now() }, meuId, parId)), 5000);
    const tchau = () => c.enviar({ tipo: 'tchau', de: meuId });
    window.addEventListener('pagehide', tchau);
    return () => {
      vivo = false;
      window.clearInterval(vencer);
      window.removeEventListener('pagehide', tchau);
      tchau();
      c.fechar();
      if (canal.current === c) canal.current = null;
    };
  }, [ativo, meuId, parId, chave, cabine, aplicar]);

  const clicar = useCallback(() => {
    if (!meuId || !parId || jaTemRef.current) return;
    prepararSomDaFoto();
    aplicar(avancar(atual.current, { t: 'cliquei', em: Date.now() }, meuId, parId));
  }, [meuId, parId, aplicar]);
  clicarDoAviso.current = clicar;
  const desistir = useCallback(() => {
    if (!meuId || !parId) return;
    aplicar(avancar(atual.current, { t: 'desisti' }, meuId, parId));
  }, [meuId, parId, aplicar]);
  const fechar = useCallback(() => setFoto(null), []);
  const avisarEnvio = useCallback((semente: number) => {
    if (meuId) canal.current?.enviar({ tipo: 'enviei', de: meuId, semente });
  }, [meuId]);

  // A foto que saiu continua na tela mesmo se a viagem acabar (a cabine troca de par).
  return { ativo, jaTem, estado, foto, parEnviou, clicar, desistir, fechar, avisarEnvio };
}
