// Laboratório do card «O player vai voltar» (30/11/2026): sem banco, nada é gravado.
// A busca é a do player; sem a chave do YouTube neste ambiente, entra a de
// mentira (os EXEMPLOS abaixo, que tocam de verdade). Só no `npm run dev`: /lab-player-volta.html
//   (nada)       o card abrindo por cima de uma tela, como a liderança vê
//   ?devolvida   o card de quem teve a resposta devolvida
//   ?painel      o painel de Eventos, com pessoas fictícias
//   ?claro       tema claro
//   ?zerar       apaga a resposta de teste
// O que for enviado no card aparece no ?painel como «O seu teste», e devolver lá
// devolve aqui: as duas telas conversam pelo localStorage deste navegador.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/index.css';
import { buscaConfigurada, type ResultadoYoutube } from '@/components/SomAmbiente/youtube';
import { Toaster } from '@/components/ui/sonner';
import { PilulaPlayerVolta } from './AvisoPlayerVolta';
import { PainelPlayerVolta, type FonteDoPainel } from './PainelPlayerVolta';
import { TelaPlayerVolta } from './TelaPlayerVolta';
import type { Painel } from './banco';
import type { Musica } from './musicas';

const busca = new URLSearchParams(location.search);
if (!busca.has('claro')) document.documentElement.classList.add('dark');

const EXEMPLOS: ResultadoYoutube[] = ([
  ['ePjtnSPFWK8', 'Chitãozinho & Xororó - Evidências', 'CHXVEVO'],
  ['TUVcZfQe-Kw', 'Dua Lipa - Levitating Featuring DaBaby (Official Music Video)', 'Dua Lipa'],
  ['y6Sxv-sUYtM', 'Pharrell Williams - Happy (Official Music Video)', 'iamOTHER'],
  ['yKNxeF4KMsY', 'Coldplay - Yellow (Official Video)', 'Coldplay'],
  ['OPf0YbXqDm0', 'Mark Ronson - Uptown Funk (Official Video) ft. Bruno Mars', 'MarkRonsonVEVO'],
  ['fJ9rUzIMcZQ', 'Queen – Bohemian Rhapsody (Official Video Remastered)', 'Queen Official'],
] as const).map(([video, titulo, canal]) => ({ video, titulo, canal, capa: `https://i.ytimg.com/vi/${video}/mqdefault.jpg` }));
const buscaDeMentira = async () => { await new Promise(r => setTimeout(r, 400)); return EXEMPLOS; };
const m = (titulo: string, artista: string): Musica => {
  const e = EXEMPLOS.find(x => x.titulo.includes(titulo));
  return { titulo, artista, capa: e?.capa ?? null, link: `https://www.youtube.com/watch?v=${e?.video ?? encodeURIComponent(titulo)}`, origem: 'busca' };
};
const A = [m('Evidências', 'Chitãozinho & Xororó'), m('Levitating', 'Dua Lipa'), m('Uptown Funk', 'Mark Ronson')];
const B = [m('Levitating', 'Dua Lipa'), m('Bohemian Rhapsody', 'Queen'), m('Happy', 'Pharrell Williams'), m('Yellow', 'Coldplay')];
const C = [m('asdf', 'teste'), m('Happy', 'Pharrell Williams'), m('Yellow', 'Coldplay')];

interface MinhaDeTeste { musicas: Musica[]; enviada_em: string; devolvida_em: string | null; motivo: string | null }
const CHAVE = 'lab-player-volta:minha';
if (busca.has('zerar')) localStorage.removeItem(CHAVE);
const minha = (): MinhaDeTeste | null => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as MinhaDeTeste | null; } catch { return null; } };
const gravarMinha = (r: MinhaDeTeste) => localStorage.setItem(CHAVE, JSON.stringify(r));

const SETORES = [['s1', 'Play 1', 'Birigui'], ['s2', 'Play 2', 'Birigui'], ['s3', 'Play 3', 'Birigui'], ['s4', 'Receptivo', 'Birigui'],
  ['s5', 'Play 5', 'Marília'], ['s6', 'Marília Digital', 'Marília']].map(([id, nome, cidade]) => ({ id, nome, cidade }));
const pessoa = (i: number, nome: string, cargo: string, setor: string, musicas: Musica[] = []) => ({
  id: `p${i}`, nome, cargo, setor, setores: SETORES.filter(s => s.nome === setor).map(s => s.id), musicas, enviada_em: musicas.length ? '2026-11-30T14:20:00Z' : null, devolvida_em: null as string | null, motivo: null as string | null,
});
const falso: Painel = {
  liberado_em: null, setores: SETORES, setores_marcados: [], sem_setor: false,
  pessoas: [pessoa(1, 'Líder Um', 'lider', 'Play 1', A), pessoa(2, 'Líder Dois', 'lider', 'Play 2', B), pessoa(3, 'Líder Três', 'lider', 'Receptivo', C),
    pessoa(4, 'Líder Quatro', 'lider', 'Play 3'), pessoa(5, 'Gerente Um', 'gerencia', 'Receptivo'),
    pessoa(6, 'Líder de Marília', 'lider', 'Play 5'), pessoa(7, 'Líder do Digital', 'lider', 'Marília Digital'), pessoa(8, 'Gerente sem setor', 'gerencia', '')],
};
const FONTE: FonteDoPainel = {
  ler: async () => {
    const r = minha();
    return structuredClone({ ...falso, teste: r ? { id: 'p0', ...r } : null });
  },
  testar: async musicas => gravarMinha({ musicas: [...musicas], enviada_em: new Date().toISOString(), devolvida_em: null, motivo: null }),
  apagarTeste: async () => localStorage.removeItem(CHAVE),
  buscar: buscaConfigurada() ? undefined : buscaDeMentira,
  liberar: async (sim, setores, semSetor) => {
    falso.liberado_em = sim ? new Date().toISOString() : null;
    if (sim) { falso.setores_marcados = [...setores]; falso.sem_setor = semSetor; }
  },
  devolver: async (id, motivo) => {
    const r = minha();
    if (id === 'p0' && r) { gravarMinha({ ...r, devolvida_em: new Date().toISOString(), motivo }); return; }
    falso.pessoas.forEach(p => { if (p.id === id) { p.devolvida_em = new Date().toISOString(); p.motivo = motivo; } });
  },
};

function Lab() {
  const [guardada] = useState(minha);
  const jaEnviada = !!guardada && !guardada.devolvida_em && !busca.has('devolvida');
  const devolvida = busca.has('devolvida') ? { motivo: '«asdf» não é uma música. Escolha outra no lugar.', musicas: C }
    : guardada?.devolvida_em ? { motivo: guardada.motivo, musicas: guardada.musicas } : null;
  const [aberto, setAberto] = useState(!jaEnviada);
  const [rascunho, setRascunho] = useState<Musica[]>(devolvida?.musicas ?? []);
  const [enviou, setEnviou] = useState(jaEnviada);
  if (busca.has('painel')) {
    return <div className="min-h-screen bg-background p-4 text-foreground sm:p-8"><div className="mx-auto max-w-4xl"><p className="mb-3 text-sm font-semibold text-primary underline"><a href="?">Voltar para o card</a></p><PainelPlayerVolta fonte={FONTE} /></div><Toaster /></div>;
  }
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      <h1 className="text-xl font-bold">Uma tela qualquer do gestão</h1>
      <p className="mt-1 text-sm text-muted-foreground">Prévia: nada é gravado. «Responder depois» deixa a chamada no pé da tela; recarregue para começar de novo.</p>
      <p className="mt-3 flex gap-4 text-sm font-semibold text-primary underline">
        <a href="?painel">Abrir o painel das respostas</a><a href="?zerar">Começar de novo</a>
      </p>
      {enviou && <p className="mt-3 text-sm">Resposta de teste enviada: no gestão, o card não abre mais para esta pessoa.</p>}
      {!buscaConfigurada() && <p className="mt-1 text-sm font-semibold">Este ambiente não tem a chave da busca: qualquer busca mostra músicas de exemplo.</p>}
      {!aberto && !enviou && <PilulaPlayerVolta onAbrir={() => setAberto(true)} />}
      {aberto && (
        <TelaPlayerVolta buscar={buscaConfigurada() ? undefined : buscaDeMentira} inicial={rascunho} onMudar={setRascunho}
          devolvida={devolvida}
          onEnviar={async musicas => {
            await new Promise(r => setTimeout(r, 600));
            gravarMinha({ musicas: [...musicas], enviada_em: new Date().toISOString(), devolvida_em: null, motivo: null });
            setEnviou(true);
          }} onFechar={() => setAberto(false)} />
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Lab /></StrictMode>);
