/**
 * useComemoracoes.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Estado das comemorações de meta — migration 20260731e.
 *
 * Dois hooks:
 *   useComemoracoes     — a lista, com realtime (usado pela aba e pelo overlay)
 *   useComemoracaoNoAr  — qual delas está explodindo na tela AGORA
 *
 * A conta de "está no ar?" mora em `janela.ts`, fora daqui, para ter teste.
 */
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { assinarAviso, assinarSinal, avisoToca } from '@/lib/sinais';
import { reconciliarLista, iguaisProfundo } from '@/lib/dadosVivos';
import {
  buscarComemoracoes, buscarParabens, parabenizar, finalizarComemoracao,
  buscarMinhasEquipes,
  type Comemoracao, type ParabensComemoracao, type MinhasEquipes,
} from '@/services/comemoracoes.service';
import { sortearFrase } from '@/pages/Comemoracoes/frases';
import {
  estaNoAr, estaEncerrada, fimMs, msAteDespertar, proximaDaFila,
} from '@/pages/Comemoracoes/janela';
import { deveExplodir } from '@/pages/Comemoracoes/escopo';
import { lerVistas, marcarVista } from '@/pages/Comemoracoes/vistas';

/**
 * Um só array vazio, no módulo.
 *
 * `?? []` criaria um array novo a cada render, e ele é dependência de um
 * `useMemo` — o filtro recalcularia sempre, e o efeito que depende dele
 * reiniciaria os timers da comemoração sem parar.
 */
const VAZIO: readonly string[] = [];

// ── Lista ────────────────────────────────────────────────────────────────────

export function useComemoracoes(
  empresaId: string | null,
  habilitado = true,
  /** Quanto do passado ler. Ausente = 24 h, que é o que o overlay precisa. */
  desdeMs?: number,
) {
  const [comemoracoes, setComemoracoes] = useState<Comemoracao[]>([]);
  const [loading, setLoading]           = useState(true);
  const [dbAtiva, setDbAtiva]           = useState(true);
  const [erro, setErro]                 = useState<string | null>(null);

  const montadoRef = useRef(true);
  useEffect(() => {
    montadoRef.current = true;
    return () => { montadoRef.current = false; };
  }, []);

  const recarregar = useCallback(async () => {
    if (!empresaId || !habilitado) { setLoading(false); return; }
    const res = await buscarComemoracoes(empresaId, desdeMs);
    if (!montadoRef.current) return;
    // A releitura do realtime devolve a lista inteira. Sem reconciliar, cada
    // evento trocaria TODOS os cartoes de comemoracao por objetos novos e o
    // overlay em cena remontaria no meio da animacao. Ver `lib/dadosVivos`.
    setComemoracoes(atual => reconciliarLista(atual, res.data, {
      chave: c => c.id, iguais: iguaisProfundo,
    }));
    setDbAtiva(res.dbAtiva);
    setErro(res.erro);
    setLoading(false);
  }, [empresaId, habilitado, desdeMs]);

  const recarregarRef = useRef(recarregar);
  recarregarRef.current = recarregar;

  useEffect(() => { setLoading(true); void recarregar(); }, [recarregar]);

  // Sinal «mudou» da empresa (20261009201000) — era Postgres Changes, uma
  // assinatura por aba conferida no banco a cada mudança. Relê em vez de usar
  // o que chega: os homenageados vêm de outra tabela e o `setores_alvo` é
  // preenchido por trigger.
  useEffect(() => {
    if (!empresaId || !habilitado || !dbAtiva) return;
    return assinarSinal('comemoracoes', empresaId, {
      onMudou:       () => { void recarregarRef.current(); },
      onReconectado: () => { void recarregarRef.current(); },
    });
  }, [empresaId, habilitado, dbAtiva]);

  /**
   * O relógio do PC (27/10/2026).
   *
   * Era «corrigido pelo servidor», mas a hora do servidor saía do `criado_em`
   * da comemoração mais à frente — o instante em que ela foi CRIADA, não o
   * agora. O relógio da tela voltava para esse instante: o Luciano criou três
   * festas às 14:10 para 14:11 e, para quem carregou a lista depois, as 14:11
   * nunca chegavam; cada releitura atrasava o relógio de novo. Os PCs estão no
   * domínio e acertam a hora pelo Windows, e um segundo de diferença não muda
   * uma festa de 30 s. Nome mantido para não mexer em quem chama.
   */
  const agoraCorrigido = useCallback(() => Date.now(), []);

  return { comemoracoes, loading, dbAtiva, erro, recarregar, agoraCorrigido };
}

// ── Minhas equipes ───────────────────────────────────────────────────────────

/**
 * As equipes a que pertenço, incluindo aquelas em que sou clone, e os setores
 * dessas equipes clonadas (plateia do setor alternativo — ver `escopo.ts`).
 *
 * Uma consulta por sessão. Começa com a equipe do perfil já preenchida:
 * enquanto os clones não chegam, o caso comum (quem não é clone de ninguém) já
 * está certo e a comemoração não pisca.
 */
export function useMinhasEquipes(
  usuarioId: string | null,
  equipeDoPerfil: string | null,
): MinhasEquipes {
  const [minhas, setMinhas] = useState<MinhasEquipes>(
    () => ({ equipes: equipeDoPerfil ? [equipeDoPerfil] : [], setoresClone: [] }),
  );

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const lista = await buscarMinhasEquipes(usuarioId, equipeDoPerfil);
      if (ativo) setMinhas(lista);
    })();
    return () => { ativo = false; };
  }, [usuarioId, equipeDoPerfil]);

  return minhas;
}

// ── Qual está no ar ──────────────────────────────────────────────────────────

/**
 * A comemoração que deve estar na tela agora, ou null.
 *
 * **Uma de cada vez.** Duas sobrepostas no topo-centro seriam ilegíveis, então
 * a segunda espera a primeira acabar — mesmo padrão do `AvisoNotificacaoHeader`.
 */
export function useComemoracaoNoAr(params: {
  comemoracoes:   Comemoracao[];
  meuSetorId:     string | null;
  meuUsuarioId:   string | null;
  /** Para as comemorações estreitadas por equipe (20260810a). */
  minhasEquipes?: readonly string[];
  /** Setores onde sou clone — plateia do setor alternativo (`escopo.ts`). */
  setoresClone?:  readonly string[];
  agoraCorrigido: () => number;
}) {
  const { comemoracoes, meuSetorId, meuUsuarioId, agoraCorrigido } = params;
  const minhasEquipes = params.minhasEquipes ?? VAZIO;
  const setoresClone  = params.setoresClone ?? VAZIO;

  const [atual, setAtual] = useState<Comemoracao | null>(null);
  /**
   * Já apareceram para mim.
   *
   * Semeado do `localStorage` (`vistas.ts`) e não mais vazio a cada montagem:
   * era isso que fazia um F5 dentro da janela repetir a mesma comemoração, e
   * uma segunda aba repetir de novo.
   */
  const exibidasRef = useRef<Set<string>>(
    new Set(lerVistas(meuUsuarioId).map((v) => v.id)),
  );
  const timerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Forçar reavaliação quando um timer vence. */
  const [tick, setTick] = useState(0);

  /** Some da minha tela e não volta — nesta aba nem na próxima. */
  const encerrarParaMim = useCallback((id: string) => {
    exibidasRef.current.add(id);
    marcarVista(meuUsuarioId, id);
  }, [meuUsuarioId]);

  // Só as que explodem para MIM. Líder+ enxerga todas na aba, mas o popup é do
  // setor — ver `escopo.ts`.
  const minhas = useMemo(
    () => comemoracoes.filter(
      (c) => !estaEncerrada(c) && deveExplodir(c, meuSetorId, meuUsuarioId, minhasEquipes, setoresClone),
    ),
    [comemoracoes, meuSetorId, meuUsuarioId, minhasEquipes, setoresClone],
  );

  useEffect(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }

    const agora = agoraCorrigido();

    if (atual) {
      // Cancelada no meio da exibição: sai da tela de todo mundo na hora.
      const viva = minhas.find((c) => c.id === atual.id);
      if (!viva) {
        encerrarParaMim(atual.id);
        setAtual(null);
        return;
      }
      timerRef.current = setTimeout(() => {
        encerrarParaMim(atual.id);
        setAtual(null);
        setTick((t) => t + 1);
        // Fecha para todo mundo. Best-effort: falhar aqui não atrapalha
        // ninguém, e a faxina do pg_cron pega o que escapar.
        void finalizarComemoracao(atual.id);
      }, Math.max(0, fimMs(atual) - agora));
      return;
    }

    const proxima = proximaDaFila(minhas, agora, exibidasRef.current);
    if (proxima) { setAtual(proxima); return; }

    // Nada no ar: dorme até a próxima começar, por mais longe que esteja, e
    // nunca mais que a vigia de 1 min — ver `VIGIA_MS`. Sem isso, uma
    // comemoração agendada só apareceria quando algo mais provocasse um render.
    const espera = msAteDespertar(minhas, agora);
    if (espera !== null) {
      timerRef.current = setTimeout(() => setTick((t) => t + 1), espera);
    }

    return () => {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    };
  }, [minhas, atual, tick, agoraCorrigido, encerrarParaMim]);

  // A aba voltou a aparecer: o navegador segura os timers de aba escondida, e a
  // festa que começou nesse meio-tempo entra agora, não na próxima vigia.
  useEffect(() => {
    const acordar = () => {
      if (document.visibilityState === 'visible') setTick((t) => t + 1);
    };
    document.addEventListener('visibilitychange', acordar);
    return () => document.removeEventListener('visibilitychange', acordar);
  }, []);

  /**
   * Fecha antes da hora (botão ×). Não volta — nem num F5.
   *
   * Fecha só para MIM: quem clica no × está pedindo a própria tela de volta,
   * não encerrando a festa do setor inteiro.
   */
  const fechar = useCallback(() => {
    setAtual((anterior) => {
      if (anterior) encerrarParaMim(anterior.id);
      return null;
    });
    setTick((t) => t + 1);
  }, [encerrarParaMim]);

  return { atual, fechar, estaNoAr: !!atual && estaNoAr(atual, agoraCorrigido()) };
}

// ── Parabéns ─────────────────────────────────────────────────────────────────

/**
 * Os parabéns de UMA comemoração, ao vivo.
 *
 * Tópico por comemoração, e não por empresa: `comemoracao_parabens` não tem
 * `empresa_id`, então é por `comemoracao_id` que o realtime consegue filtrar.
 * O canal vive o tempo do card — segundos — e some junto com ele.
 */
export function useParabens(params: {
  comemoracaoId: string | null;
  empresaId:     string | null;
  usuarioId:     string | null;
}) {
  const { comemoracaoId, empresaId, usuarioId } = params;

  const [parabens, setParabens] = useState<ParabensComemoracao[]>([]);
  const [enviando, setEnviando] = useState(false);

  const montadoRef = useRef(true);
  useEffect(() => {
    montadoRef.current = true;
    return () => { montadoRef.current = false; };
  }, []);

  const recarregar = useCallback(async () => {
    if (!comemoracaoId || !empresaId) { setParabens([]); return; }
    const lista = await buscarParabens(comemoracaoId, empresaId);
    if (montadoRef.current) setParabens(lista);
  }, [comemoracaoId, empresaId]);

  const recarregarRef = useRef(recarregar);
  recarregarRef.current = recarregar;

  useEffect(() => { void recarregar(); }, [recarregar]);

  // Aviso `parabens` da empresa (20261013170000), sem fila: é o mural ao vivo
  // da festa. Chega só QUAL comemoração recebeu parabéns; o nome e a foto de
  // quem parabenizou vêm na releitura.
  useEffect(() => {
    if (!comemoracaoId || !empresaId) return;
    return assinarAviso('parabens', empresaId, {
      onAviso:       (aviso) => { if (avisoToca(aviso, comemoracaoId)) void recarregarRef.current(); },
      onReconectado: () => { void recarregarRef.current(); },
    });
  }, [comemoracaoId, empresaId]);

  /** Eu já parabenizei esta comemoração? */
  const jaParabenizei = useMemo(
    () => !!usuarioId && parabens.some((p) => p.usuario_id === usuarioId),
    [parabens, usuarioId],
  );

  /**
   * `frase` vem de quem sabe o tipo da festa (pessoa, equipe, setor) — ver
   * `pages/Comemoracoes/parabens.ts`. Ausente = a lista genérica.
   */
  const enviarParabens = useCallback(async (frase?: string) => {
    if (!comemoracaoId || !usuarioId || jaParabenizei) return;
    setEnviando(true);
    try {
      // A frase é sorteada no clique e gravada na linha, para todo mundo ver a
      // mesma. Sortear na exibição faria cada tela mostrar uma diferente.
      await parabenizar({ comemoracaoId, usuarioId, frase: frase ?? sortearFrase() });
      await recarregarRef.current();
    } finally {
      if (montadoRef.current) setEnviando(false);
    }
  }, [comemoracaoId, usuarioId, jaParabenizei]);

  return { parabens, jaParabenizei, enviando, enviarParabens };
}
