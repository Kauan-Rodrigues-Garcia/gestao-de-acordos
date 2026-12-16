// Laboratório da Votação da Liderança: a tela com líderes FICTÍCIOS, sem banco.
// Só no `npm run dev`: /lab-votacao-lideres.html
//   ?claro  tema claro      ?n=30  quantos líderes     ?fotos  rostos de mentira (desenhos)
//   ?uma    uma pergunta por vez
//   ?card   o card do canto (votar); ?card=resultado o de resultado
//   ?gerentes  a votação dos GERENTES (12/11/2026): a cédula de opções com 1
//              gerente; ?gerentes=2 com dois (setor com 2 gerentes)
//   ?destaques  os DESTAQUES DO ANO (15/12/2026): o setor vota entre si; com
//              ?card, o card do canto desse tipo; com ?aovivo, o painel ao vivo
//              da gerente (16/12/2026), com votos sorteados que chegam a cada 20 s
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/index.css';
import { PERGUNTAS_PADRAO, PERGUNTAS_PADRAO_DESTAQUES, PERGUNTAS_PADRAO_GERENTES, aleatorio, cedulaComTodos, type Candidato } from './cedula';
import type { ApuracaoDaVotacao } from './banco';
import { CardDaVotacao } from './CardDaVotacao';
import { PainelAoVivoDestaques } from './PainelAoVivoDestaques';
import { TelaVotacao } from './TelaVotacao';

const NOMES = [
  'Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Eduarda Alves', 'Felipe Costa', 'Gabriela Dias',
  'Heitor Nunes', 'Isabela Ramos', 'João Pedro Silva', 'Karina Lopes', 'Lucas Martins', 'Mariana Freitas',
  'Nicolas Prado', 'Olívia Teixeira', 'Paulo Henrique', 'Rafaela Moura', 'Samuel Barros',
];
const SETORES = ['Play 1', 'Play 2', 'Play 3', 'Receptivo', 'Conecta Play', 'Jornada'];
const busca = new URLSearchParams(location.search);
const n = Math.max(3, Number(busca.get('n')) || NOMES.length);
const comFotos = busca.has('fotos');
const foto = (i: number) => {
  const tom = (i * 47) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl(${tom} 35% 78%)"/><circle cx="50" cy="40" r="18" fill="hsl(${tom} 25% 45%)"/><ellipse cx="50" cy="92" rx="32" ry="26" fill="hsl(${tom} 25% 45%)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
// Destaques (15/12/2026): um setor inteiro, com nomes fictícios sem número.
const PRIMEIROS = ['Ana', 'Bruno', 'Carla', 'Diego', 'Eduarda', 'Felipe', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Karina', 'Lucas', 'Mariana',
  'Nicolas', 'Olívia', 'Paulo', 'Rafaela', 'Samuel', 'Tainá', 'Vitor', 'Yasmin', 'Larissa', 'Mateus', 'Bianca', 'Thiago', 'Letícia', 'Renan',
  'Camila', 'Gustavo', 'Júlia', 'Pedro', 'Beatriz', 'Caio', 'Natália', 'Henrique', 'Sofia', 'Murilo'];
const SOBRENOMES = ['Souza', 'Lima', 'Mendes', 'Rocha', 'Alves', 'Costa', 'Dias', 'Nunes', 'Ramos', 'Silva', 'Lopes', 'Martins', 'Freitas'];
const nomeFicticio = (i: number) => (busca.has('destaques')
  ? `${PRIMEIROS[i % PRIMEIROS.length]} ${SOBRENOMES[(i * 5) % SOBRENOMES.length]}`
  : i < NOMES.length ? NOMES[i] : `${NOMES[i % NOMES.length].split(' ')[0]} ${i + 1}`);
const lideres: Candidato[] = Array.from({ length: n }, (_, i) => ({
  id: `f${i}`, nome: nomeFicticio(i),
  foto: comFotos ? foto(i) : null, setor: SETORES[i % SETORES.length], perfil: 'lider',
}));
const mapa = new Map(lideres.map(l => [l.id, l]));
const cedula = cedulaComTodos(PERGUNTAS_PADRAO, lideres);

if (!busca.has('claro')) document.documentElement.classList.add('dark');

// Gerentes: 1 ou 2 da lista, e 40 operadores fictícios votando (os votos sorteados da demonstração).
const nGerentes = busca.get('gerentes') === '2' ? 2 : 1;
const gerentes = lideres.slice(0, nGerentes).map(l => ({ ...l, perfil: 'gerencia', setor: 'Play 1' }));
const operadores = Array.from({ length: 40 }, (_, i) => `op${i}`);

// Painel ao vivo: a cada leitura chegam 1 ou 2 votos novos (cada eleitor escolhe com preferência pelos primeiros).
let votaram = Math.round(n * 0.6);
let leituras = 0;
const sorteio = aleatorio(2026);
function retratoAoVivo(): Promise<ApuracaoDaVotacao> {
  if (leituras++ > 0) votaram = Math.min(n, votaram + 1 + Math.floor(sorteio() * 2));
  const conta = new Map<string, number>();
  const r = aleatorio(99);
  for (let e = 0; e < votaram; e++) {
    PERGUNTAS_PADRAO_DESTAQUES.forEach((q, k) => {
      const preferido = (k * 3 + Math.floor(r() * r() * 8)) % n;
      const chave = `${q.id}|f${preferido === e ? (preferido + 1) % n : preferido}`;
      conta.set(chave, (conta.get(chave) ?? 0) + 1);
    });
  }
  const agora = Date.now();
  return Promise.resolve({
    votacao: { id: 'lab', titulo: 'Destaques de 2026 · Play 5', produto: 'cobranca', estado: 'aberta', tipo: 'destaques', um_titulo: true, um_por_candidato: false, aberta_em: null, liberada_em: null },
    perguntas: PERGUNTAS_PADRAO_DESTAQUES,
    participantes: lideres.map(l => ({ id: l.id, nome: l.nome, foto: l.foto, perfil: 'operador', setor: 'Play 5' })),
    contagem: [...conta].map(([k, votos]) => { const [pergunta_id, candidato_id] = k.split('|'); return { pergunta_id, candidato_id, votos }; }),
    desempates: [], eleitores: null,
    envios: lideres.slice(0, votaram).map((l, i) => ({ eleitor_id: l.id, nome: l.nome, comecou_em: null, enviado_em: new Date(agora - (votaram - i) * 240_000).toISOString(), respondidas: 15 })),
  } as unknown as ApuracaoDaVotacao);
}

function Lab() {
  const comCard = busca.has('card');
  const [votando, setVotando] = useState(!comCard);
  const [minimizado, setMinimizado] = useState(false);
  if (busca.has('gerentes')) {
    return <TelaVotacao tipo="gerentes" cedula={cedulaComTodos(PERGUNTAS_PADRAO_GERENTES, gerentes)} pessoas={new Map(gerentes.map(g => [g.id, g]))}
      eleitorId="op0" nomeEleitor="Olga Operadora" semente={2026} umPorCandidato eleitoresSimulados={operadores}
      onFechar={() => location.reload()} />;
  }
  const destaques = busca.has('destaques');
  if (destaques && busca.has('aovivo')) {
    return <PainelAoVivoDestaques votacaoId="lab" titulo="Destaques de 2026 · Play 5" ler={retratoAoVivo}
      onFechar={() => location.reload()} onEncerrar={() => Promise.resolve()} />;
  }
  if (votando && destaques) {
    return <TelaVotacao tipo="destaques" cedula={cedulaComTodos(PERGUNTAS_PADRAO_DESTAQUES, lideres)} pessoas={mapa} eleitorId="f0"
      semente={2026} umPorCandidato={false} umTitulo titulo="Destaques de 2026 · Play 5" onFechar={() => location.reload()} />;
  }
  if (votando) {
    return <TelaVotacao cedula={cedula} pessoas={mapa} eleitorId="f0" semente={2026}
      formato={busca.has('uma') ? 'uma_por_vez' : 'categorias'} onFechar={() => location.reload()} />;
  }
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      <h1 className="text-xl font-bold">Uma tela qualquer do gestão</h1>
      <p className="mt-1 text-sm text-muted-foreground">O card da votação aparece no canto inferior esquerdo.</p>
      <CardDaVotacao demo tipo={busca.get('card') === 'resultado' ? 'resultado' : 'votar'} titulo={destaques ? 'Destaques de 2026 · Play 5' : 'Votação de novembro'}
        tipoDaVotacao={destaques ? 'destaques' : 'lideranca'}
        minimizado={minimizado} onAbrir={() => setVotando(true)} onMinimizar={() => setMinimizado(true)}
        onExpandir={() => setMinimizado(false)} onDispensar={() => location.reload()} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Lab /></StrictMode>);
