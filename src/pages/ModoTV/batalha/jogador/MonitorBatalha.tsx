/**
 * MonitorBatalha.tsx — o card de quem está na batalha, e a janela com o mar.
 *
 * Fechado, é um card pequeno com o que importa para a pessoa: é a minha vez,
 * quantos faltam, quem está jogando. Aberto, é o mesmo palco da TV: ela atira na
 * vez dela e marca bandeirinhas nas outras.
 *
 * Com a batalha só na TV (`soNaTv`), nada disso aparece: só o aviso de que chegou
 * a vez da pessoa.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Eye, EyeOff, Flag, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { IconeBarco, PalcoBatalha } from '../PalcoBatalha';
import { meuLugar, primeiroNome, soNaTv } from '../regras';
import { atirar, marcarBandeira, mirar, ouvirPartida, verBatalha } from '../servico';
import { tocar } from '../som';
import type { EstadoBatalha } from '../tipos';
import { useBatalha } from '../useBatalha';
import { useNoTempo } from '../useNoTempo';

const guardado = (chave: string) => { try { return localStorage.getItem(chave) !== '0'; } catch { return true; } };
/** Ligada por padrão; a escolha fica neste navegador. */
function usePreferencia(chave: string) {
  const [v, setV] = useState(() => guardado(chave));
  return [v, (novo: boolean) => {
    setV(novo);
    try { localStorage.setItem(chave, novo ? '1' : '0'); } catch { /* sem armazenamento: vale só nesta aba */ }
  }] as const;
}

/** A pessoa está em outra janela: avisa pelo Windows, se ela já deixou o navegador avisar. */
function avisarForaDaTela(): void {
  if (document.hasFocus() || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try { new Notification('É a sua vez na Batalha Naval!', { body: 'Vá até a TV para jogar.', tag: 'batalha-vez' }); } catch { /* celular: só pelo aviso na tela */ }
}

export default function MonitorBatalha({ inicial, perfilId, somenteVer, menuAberto, indice, aoSumir }: {
  inicial: EstadoBatalha; perfilId: string; somenteVer: boolean; menuAberto: boolean; indice: number; aoSumir: () => void;
}) {
  const id = inicial.partida.id;
  const { estado, mira, noAr, aplicar, reler, aoAviso } = useBatalha<EstadoBatalha>(
    useCallback(() => verBatalha(id), [id]), { inicial, releituraMs: 20_000, espalharMs: 500 });
  const [aberta, setAberta] = useState(false);
  const [bandeiras, setBandeiras] = usePreferencia('batalha:bandeiras');
  const [som, setSom] = usePreferencia('batalha:som');
  const [marcando, setMarcando] = useState(false);
  /** A chamada (só na TV) que a pessoa já dispensou. */
  const [dispensada, setDispensada] = useState<string | null>(null);

  useEffect(() => ouvirPartida(id, aoAviso, () => { reler().catch(() => {}); }), [id, aoAviso, reler]);

  // Encerrou ou a pessoa saiu da lista: o card some (a janela aberta termina de mostrar).
  const acabou = !estado || estado.partida.estado !== 'aberta';
  useEffect(() => { if (acabou && !aberta) aoSumir(); }, [acabou, aberta, aoSumir]);

  const soTv = !!estado && soNaTv(estado.partida);
  useEffect(() => { if (soTv) setAberta(false); }, [soTv]);

  // O card anda junto com a TV: a vez só vira quando ela vira lá.
  const visto = useNoTempo(estado);
  const lugar = visto ? meuLugar(visto, perfilId) : null;
  const minhaVez = lugar === 0 && !estado?.partida.pausada;
  const antes = useRef(minhaVez);
  useEffect(() => {
    if (minhaVez && !antes.current && !aberta) {
      if (som || soTv) tocar('vez');
      if (soTv) avisarForaDaTela();
    }
    if (!minhaVez) setMarcando(false);
    antes.current = minhaVez;
  }, [minhaVez, aberta, som, soTv]);

  if (!estado || !visto || (acabou && !aberta)) return null;

  const { vez, fila } = visto;
  const lugarDoCard = { '--menu': menuAberto ? '240px' : '64px', '--andar': indice } as CSSProperties;
  if (soTv) {
    const chamada = vez && `${vez.id}:${vez.em}`;
    if (!minhaVez || chamada === dispensada) return null;
    return (
      <div role="alert" className="naval-card naval-chamado" data-anima-sempre data-nao-pausa data-minha-vez style={lugarDoCard}>
        <span className="naval-card-barco"><IconeBarco tamanho={2} largura={64} /></span>
        <span style={{ minWidth: 0 }}><strong>É a sua vez!</strong><small>Vá até a TV para jogar a Batalha Naval{estado.partida.tv ? ` (${estado.partida.tv})` : ''}.</small></span>
        <button type="button" aria-label="Fechar o aviso" onClick={() => setDispensada(chamada)}><X size={18} strokeWidth={3} /></button>
      </div>
    );
  }

  const titulo = minhaVez ? 'É a sua vez!' : estado.partida.nome;
  const texto = minhaVez ? 'Clique aqui para atirar.'
    : estado.partida.pausada ? 'Pausada pela liderança.'
      : lugar === 1 ? 'Você é o próximo!'
        : lugar ? `Você é o ${lugar}º da fila.`
          : vez ? `${primeiroNome(vez.nome)} está jogando${fila.length ? `, ${fila.length} na fila` : ''}.`
            : visto.partida.mar_limpo ? 'Frota afundada!' : 'Esperando o próximo.';
  const minhas = estado.bandeiras.filter(b => b.pessoas.some(p => p.id === perfilId)).length;

  return (
    <>
      {!aberta && (
        <button type="button" className="naval-card" data-anima-sempre data-nao-pausa data-minha-vez={minhaVez || undefined}
          style={lugarDoCard} onClick={() => setAberta(true)} aria-label={`${titulo} ${texto} Abrir a Batalha Naval`}>
          <span className="naval-card-barco"><IconeBarco tamanho={2} largura={46} /></span>
          <span style={{ minWidth: 0 }}><strong>{titulo}</strong><small>{texto}</small></span>
        </button>
      )}

      <Dialog open={aberta} onOpenChange={setAberta}>
        <DialogContent className="w-[min(1640px,96vw,calc((100vh-110px)*16/9))] max-w-none gap-0 overflow-hidden p-0">
          <div className="flex flex-wrap items-center gap-2 py-2 pl-4 pr-12">
            <DialogTitle className="mr-auto text-base">{titulo}</DialogTitle>
            <DialogDescription className="sr-only">O tabuleiro da batalha. Na sua vez, escolha um quadradinho e clique de novo para atirar. Nas outras, o clique põe uma bandeirinha.</DialogDescription>
            {!somenteVer && (
              <span className="text-sm text-muted-foreground max-sm:hidden">
                {minhaVez && !marcando ? 'Um clique mira, outro atira.' : `Clique num quadradinho para marcar (${minhas} de 3 bandeirinhas).`}
              </span>
            )}
            {minhaVez && !somenteVer && (
              <Button size="sm" variant={marcando ? 'default' : 'outline'} onClick={() => setMarcando(m => !m)}>
                <Flag className="mr-1.5 h-4 w-4" />{marcando ? 'Voltar a atirar' : 'Marcar bandeirinha'}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setBandeiras(!bandeiras)}>
              {bandeiras ? <EyeOff className="mr-1.5 h-4 w-4" /> : <Eye className="mr-1.5 h-4 w-4" />}{bandeiras ? 'Esconder bandeirinhas' : 'Mostrar bandeirinhas'}
            </Button>
            <Button size="icon" variant="ghost" className="h-9 w-9" aria-label={som ? 'Desligar o som' : 'Ligar o som'} onClick={() => setSom(!som)}>
              {som ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </Button>
          </div>
          <PalcoBatalha
            estado={estado} modo={somenteVer ? 'espiar' : 'jogador'} meuId={perfilId} bandeiras={bandeiras ? 'sempre' : 'nunca'} som={som}
            miraDeFora={minhaVez ? null : mira} noAr={noAr} marcando={marcando} style={{ aspectRatio: '16 / 9', width: '100%' }}
            aoAtirar={async (vezId, casa) => {
              const r = await atirar(id, vezId, casa);
              if (r.estado) aplicar(r.estado);
              return r;
            }}
            aoMirar={casa => { mirar(id, casa).catch(() => {}); }}
            aoBandeira={async casa => {
              const r = await marcarBandeira(id, casa);
              if (r.ok) await reler();
              return r;
            }}
          />
          {acabou && <p className="p-3 text-center text-sm">A batalha foi encerrada. Obrigado por jogar!</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
