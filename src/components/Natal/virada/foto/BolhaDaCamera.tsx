import { cn } from '@/lib/utils';
import type { FotoDaCabine } from './useFotoDaCabine';
import { abrirLivro } from './LivroDeRecordacoes';
import './foto.css';

/*
 * A câmera presa na cabine de quem está nela com o par (Cleber, 01/12/2026:
 * «um botão bem animado, bem desenho animado, próximo da roda-gigante»). Ela
 * gira junto com a cabine, sempre do lado de fora da roda.
 *
 *   livre      — «Foto com a Ana!»: a câmera pulando de leve.
 *   esperando  — eu cliquei: «Esperando a Ana…», com o anel girando (clicar cancela).
 *   convite    — a Ana clicou: «A Ana quer foto! Clica!», maior, balançando e brilhando.
 */

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** A câmera de desenho: corpo escuro, faixa colorida, lente grande e o flash. */
export function DesenhoDaCamera({ tamanho = 34 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 40 40" aria-hidden="true">
      <rect x={4} y={11} width={32} height={23} rx={6} fill="#2A2F4A" stroke="#141026" strokeWidth={2} />
      <path d="M12 11 L15 6.5 H25 L28 11 Z" fill="#2A2F4A" stroke="#141026" strokeWidth={2} strokeLinejoin="round" />
      <rect x={4} y={17} width={32} height={5} fill="#FF5C8A" />
      <circle cx={20} cy={22.5} r={8.6} fill="#E8ECF8" stroke="#141026" strokeWidth={2} />
      <circle cx={20} cy={22.5} r={5.6} fill="#3B5BDB" />
      <circle cx={20} cy={22.5} r={2.6} fill="#141026" />
      <circle cx={17.8} cy={20.3} r={1.5} fill="#FFFFFF" />
      <rect x={29} y={13.4} width={4.5} height={2.8} rx={1} fill="#FFE58A" />
      <circle cx={9} cy={14.5} r={1.4} fill="#FF5C8A" />
    </svg>
  );
}

export function BolhaDaCamera({ foto, nomePar, lado, leve }: {
  foto: FotoDaCabine; nomePar: string; lado: 'esq' | 'dir'; leve: boolean;
}) {
  const { estado } = foto;
  const nome = primeiroNome(nomePar);
  if (foto.jaTem) {
    // Uma foto por dupla (02/12/2026): a desta dupla já existe; o clique abre as fotos.
    const titulo = `Você e ${nome} já têm a foto de vocês (é uma por dupla). Clique para ver.`;
    return (
      <button type="button" className={cn('fc-bolha feita', lado, leve && 'quieta')} title={titulo} aria-label={titulo}
        onClick={e => { e.stopPropagation(); abrirLivro('minhas'); }}>
        <span className="fc-bolha-camera"><DesenhoDaCamera /></span>
        <span className="fc-bolha-texto">Foto com {nome} ✓</span>
      </button>
    );
  }
  const modo = estado.eu !== null ? 'esperando' : estado.par !== null ? 'convite' : 'livre';
  const texto = modo === 'esperando' ? `Esperando ${nome}…` : modo === 'convite' ? `${nome} quer foto! Clica!` : `Foto com ${nome}!`;
  const titulo = modo === 'esperando'
    ? `Você pediu a foto. Assim que ${nome} clicar, ela sai nas duas telas. Clique para cancelar.`
    : modo === 'convite'
      ? `${nome} já clicou: falta você! A foto sai nas duas telas.`
      : `Tirar uma foto com ${nome} aqui na cabine. A foto só sai quando vocês dois clicarem.`;
  return (
    <button type="button" className={cn('fc-bolha', modo, lado, leve && 'quieta')} title={titulo} aria-label={titulo}
      onClick={e => { e.stopPropagation(); if (modo === 'esperando') foto.desistir(); else foto.clicar(); }}>
      <span className="fc-bolha-camera"><DesenhoDaCamera /></span>
      <span className="fc-bolha-texto">{texto}</span>
    </button>
  );
}
