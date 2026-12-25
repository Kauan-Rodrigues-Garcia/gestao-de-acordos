/**
 * AbaComissao — a comissão do mês, na tela de Metas.
 *
 * ## Competência própria
 *
 * Cada mês tem os próprios registros. Mês novo começa vazio e nada é copiado
 * sozinho. «Importar configuração de agosto» copia agosto para setembro como
 * linhas novas; depois disso tudo continua editável, e mudar setembro não
 * alcança agosto.
 *
 * ## O que a aba reúne
 *
 *   • o padrão do setor: percentuais das faixas, regra de quando o setor bate a
 *     meta e, na PaguePlay, o modo da meta indireta;
 *   • as exceções por equipe;
 *   • as exceções por usuário, que passam na frente da equipe e do setor;
 *   • os bônus por usuário (16/09/2026);
 *   • a confirmação da meta do setor, com o mesmo acumulado do card de setor;
 *   • a consulta da comissão de cada operador.
 *
 * A trava da meta do setor vale aqui também: com o setor validado, configurar,
 * importar e mexer em exceção ou bônus ficam bloqueados. Confirmar a meta
 * continua possível.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CopyPlus, Lock, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useAnaliticoDashboard } from '@/hooks/useAnaliticoDashboard';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { ehMesAtual } from '@/lib/mesReferencia';
import { configDoOperador, type ConfigComissao } from '@/services/comissao/comissao';
import {
  aceitaExcecaoDeSubgrupo, excluirExcecao, importarMesAnterior, mesAnterior, salvarConfig,
} from '@/services/comissao/comissao.service';
import {
  lerMetasExtras, recebidoPorDiaDasLinhas, type MetaLinhaBruta,
} from '@/services/comissao/entradaDoOperador';
import { useAcumuladoDoSetorNoMes } from '@/services/comissao/useAcumuladoDoSetorNoMes';
import { useConfigsComissao } from '@/services/comissao/useConfigsComissao';
import { lerMetaIndiretaDaLinha } from '@/services/metas/metaIndireta';
import {
  buscarRecebimentoIndireto, type MapaRecebimentoIndireto,
} from '@/services/metas/recebimentoIndireto.service';
import { BonusPorUsuario } from './BonusPorUsuario';
import { resumoDeNomes } from './bonusTexto';
import { ExcecoesPorUsuario } from './ExcecoesPorUsuario';
import { FormConfigComissao } from './FormConfigComissao';
import { ListaComissaoOperadores, type OperadorComissao } from './ListaComissaoOperadores';
import { MetaDoSetorComissao } from './MetaDoSetorComissao';
import { metasDeReferenciaPorConfig } from './premio';
import { payloadDe, rascunhoParaExcecao } from './rascunhoConfig';
import type { PessoaSelecionavel } from './SeletorPessoas';
import { listarSubgrupos, type SubgrupoEquipe } from '@/services/equipes/equipesSubgrupos.service';
import { cn } from '@/lib/utils';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export interface AbaComissaoProps {
  empresaId: string;
  setorId: string;
  setorNome: string;
  ano: number;
  /** 1 a 12. */
  mes: number;
  isPaguePlay: boolean;
  /** A meta do setor está validada neste mês. */
  metaTravada: boolean;
  /**
   * Por que está travada, quando NÃO é a validação do setor — hoje, o mês
   * fechado (01/10/2026). Ausente = a frase da validação.
   */
  motivoTrava?: string;
  equipes: { id: string; nome: string }[];
  operadores: OperadorComissao[];
  /** As linhas de `metas` do mês (operadores e setor), cruas. */
  metas: MetaLinhaBruta[];
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <Card className="border border-border shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{titulo}</CardTitle>
        {descricao && <CardDescription className="text-xs">{descricao}</CardDescription>}
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

export function AbaComissao({
  empresaId, setorId, setorNome, ano, mes, isPaguePlay, metaTravada, motivoTrava, equipes, operadores, metas,
}: AbaComissaoProps) {
  const { temPermissao } = useCargoPermissoes();
  const podeEditar = temPermissao('metas_comissao_editar');
  const podeConfirmar = temPermissao('metas_comissao_confirmar_setor');

  const mesISO = `${ano}-${String(mes).padStart(2, '0')}`;
  const anterior = mesAnterior(ano, mes);
  const nomeMes = MESES[mes - 1];
  const nomeMesAnterior = MESES[anterior.mes - 1];

  const atual = useConfigsComissao({ empresaId, ano, mes, ativo: true });
  const doMesAnterior = useConfigsComissao({ empresaId, ano: anterior.ano, mes: anterior.mes, ativo: true });
  const setor = useAcumuladoDoSetorNoMes({ empresaId, mes: mesISO, setorId, isPaguePlay, ativo: true });

  const [importando, setImportando] = useState(false);
  const [perguntarSubstituicao, setPerguntarSubstituicao] = useState(false);
  const [removendo, setRemovendo] = useState<ConfigComissao | null>(null);
  const [indiretos, setIndiretos] = useState<MapaRecebimentoIndireto>({});

  const doSetor = atual.configs.filter(c => c.setorId === setorId);
  const padrao = doSetor.find(c => c.equipeId === null && !c.grupoUsuarios) ?? null;
  const excecoes = doSetor.filter(c => c.equipeId !== null);
  const grupos = doSetor.filter(c => c.grupoUsuarios);
  const todosBonus = atual.bonus ?? [];
  const bonusDoSetor = todosBonus.filter(b => b.setorId === setorId);
  const temMesAnterior = doMesAnterior.configs.some(c => c.setorId === setorId);
  const bloqueado = !podeEditar || metaTravada;

  // Os subgrupos das equipes do setor (20/10/2026): também recebem exceção.
  // Sem a migration 20261020140000 (ou sem a tabela de subgrupos), a lista
  // fica vazia e a seção é a de antes.
  const [subgrupos, setSubgrupos] = useState<SubgrupoEquipe[]>([]);
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const lista = (await aceitaExcecaoDeSubgrupo()) ? await listarSubgrupos(empresaId) : null;
      if (vivo) setSubgrupos(lista ?? []);
    })();
    return () => { vivo = false; };
  }, [empresaId]);

  const nomeDaEquipe = (id: string | null) => equipes.find(e => e.id === id)?.nome ?? 'Equipe';
  const nomeDaExcecaoDeEquipe = (c: Pick<ConfigComissao, 'equipeId' | 'subgrupoId'>) => {
    if (!c.subgrupoId) return nomeDaEquipe(c.equipeId);
    return `${nomeDaEquipe(c.equipeId)} › ${subgrupos.find(s => s.id === c.subgrupoId)?.nome ?? 'Subgrupo'}`;
  };
  // A equipe e, logo abaixo, os subgrupos dela.
  const excecoesEmOrdem = [...excecoes].sort((a, b) =>
    nomeDaEquipe(a.equipeId).localeCompare(nomeDaEquipe(b.equipeId), 'pt-BR')
    || Number(!!a.subgrupoId) - Number(!!b.subgrupoId)
    || nomeDaExcecaoDeEquipe(a).localeCompare(nomeDaExcecaoDeEquipe(b), 'pt-BR'));
  const opcoesDeExcecao = equipes.flatMap(e => [
    ...(excecoes.some(x => x.equipeId === e.id && !x.subgrupoId)
      ? [] : [{ valor: `equipe:${e.id}`, nome: e.nome, subgrupo: false }]),
    ...subgrupos
      .filter(s => s.equipe_id === e.id && !excecoes.some(x => x.subgrupoId === s.id))
      .map(s => ({ valor: `subgrupo:${s.id}`, nome: `${e.nome} › ${s.nome}`, subgrupo: true })),
  ]);

  // As pessoas que a exceção por usuário e o bônus oferecem: só as do setor em
  // tela. O clone é de outro setor e é configurado lá.
  const pessoas = useMemo<PessoaSelecionavel[]>(() => operadores
    .filter(op => op.setorOrigemId === setorId && !op.clonadoDe)
    .map(op => ({ id: op.id, nome: op.nome, detalhe: equipes.find(e => e.id === op.equipeAquiId)?.nome ?? null })),
  [operadores, setorId, equipes]);
  const nomeDaPessoa = useMemo(() => new Map(operadores.map(o => [o.id, o.nome])), [operadores]);
  const rotuloDaExcecao = (c: ConfigComissao | null) => (c?.grupoUsuarios
    ? resumoDeNomes(c.usuarioIds, nomeDaPessoa)
    : nomeDaExcecaoDeEquipe(c ?? { equipeId: null, subgrupoId: null }));

  // O bônus da 1ª…Nª Meta oferece pelo menos as metas que alguém do setor tem.
  const quantasMetas = useMemo(() => Math.max(
    padrao?.faixas.length ?? 0,
    ...metas.filter(m => m.tipo === 'operador').map(m => 1 + lerMetasExtras(m.metas_extras).length),
  ), [padrao, metas]);

  // Meta especial do bônus: o realizado por dia vem do agregado do Dashboard, e
  // só é buscado quando existe um bônus desses no setor.
  const temMetaEspecial = bonusDoSetor.some(b => b.tipo === 'especial');
  const analitico = useAnaliticoDashboard(temMetaEspecial, mesISO);
  const porDia = useMemo(
    () => (temMetaEspecial && analitico.carregado && !analitico.erro ? recebidoPorDiaDasLinhas(analitico.linhas, isPaguePlay) : null),
    [temMetaEspecial, analitico.carregado, analitico.erro, analitico.linhas, isPaguePlay],
  );

  const metaDoSetor = Number(
    metas.find(m => m.tipo === 'setor' && m.referencia_id === setorId)?.meta_valor,
  ) || null;

  // ── Recebimento indireto [PP]: só de quem tem meta indireta ligada ─────────
  const alvosIndireto = useMemo(() => {
    if (!isPaguePlay) return '';
    const ids = new Set(operadores.map(o => o.id));
    return metas
      .filter(m => m.tipo === 'operador' && m.referencia_id && ids.has(m.referencia_id)
        && lerMetaIndiretaDaLinha(m) !== null)
      .map(m => m.referencia_id as string)
      .sort()
      .join(',');
  }, [isPaguePlay, operadores, metas]);

  useEffect(() => {
    if (!alvosIndireto) { setIndiretos({}); return; }
    let vivo = true;
    void buscarRecebimentoIndireto({ empresaId, mes: mesISO, operadores: alvosIndireto.split(',') })
      .then(m => { if (vivo) setIndiretos(m); });
    return () => { vivo = false; };
  }, [empresaId, mesISO, alvosIndireto]);

  // ── Quem tem mais metas do que faixas com percentual ──────────────────────
  const alemDasFaixas = useMemo(() => {
    const metaDe = new Map(metas.filter(m => m.tipo === 'operador').map(m => [m.referencia_id, m]));
    return operadores.filter(op => {
      if (op.setorOrigemId !== setorId) return false;
      const meta = metaDe.get(op.id);
      if (!meta || !(Number(meta.meta_valor) > 0)) return false;
      const { config } = configDoOperador({
        configs: atual.configs, setorId: op.setorOrigemId, equipeId: op.equipeOrigemId, operadorId: op.id,
      });
      return !!config && 1 + lerMetasExtras(meta.metas_extras).length > config.faixas.length;
    }).length;
  }, [metas, operadores, setorId, atual.configs]);

  // ── Prêmio em reais: a meta comum de cada faixa, por configuração ─────────
  // Só em bruto. Em H.O. a meta de cada pessoa passa pelo fator do próprio
  // recebido, e não há uma meta comum para converter o prêmio.
  const metasReferencia = useMemo(() => (isPaguePlay
    ? new Map<string, (number | null)[]>()
    : metasDeReferenciaPorConfig({ configs: atual.configs, operadores, metas, setorId })),
  [isPaguePlay, atual.configs, operadores, metas, setorId]);

  async function importar(substituir: boolean) {
    setImportando(true);
    const r = await importarMesAnterior({ empresaId, setorId, ano, mes, substituir });
    setImportando(false);
    setPerguntarSubstituicao(false);
    if (!r.ok) {
      toast.error('A configuração não foi importada', { description: r.erro });
      return;
    }
    toast.success(`Configuração de ${nomeMesAnterior} importada para ${nomeMes}. Ajuste o que mudou.`);
    atual.recarregar();
  }

  /** `equipe:<id>` ou `subgrupo:<id>` — o valor do seletor. */
  async function criarExcecao(valor: string) {
    const [tipo, id] = valor.split(':');
    const subgrupoId = tipo === 'subgrupo' ? id : null;
    const equipeId = subgrupoId ? subgrupos.find(s => s.id === subgrupoId)?.equipe_id : id;
    if (!equipeId) return;
    const payload = payloadDe(rascunhoParaExcecao(padrao), { empresaId, setorId, equipeId, subgrupoId, ano, mes });
    if (!payload) {
      toast.warning('Complete os percentuais do padrão antes de criar uma exceção.');
      return;
    }
    const r = await salvarConfig(payload);
    if (!r.ok) {
      toast.error('A exceção não foi criada', { description: r.erro });
      return;
    }
    toast.success(`Exceção de ${nomeDaExcecaoDeEquipe({ equipeId, subgrupoId })} criada com os percentuais do padrão. Ajuste abaixo.`);
    atual.recarregar();
  }

  async function remover(config: ConfigComissao) {
    const r = await excluirExcecao(config.id);
    setRemovendo(null);
    if (!r.ok) {
      toast.error('A exceção não foi removida', { description: r.erro });
      return;
    }
    toast.success(config.grupoUsuarios
      ? `${rotuloDaExcecao(config)} ${config.usuarioIds.length === 1 ? 'voltou' : 'voltaram'} ao padrão.`
      : config.subgrupoId
        ? `${nomeDaExcecaoDeEquipe(config)} voltou à regra da equipe.`
        : `${nomeDaEquipe(config.equipeId)} voltou ao padrão do setor.`);
    atual.recarregar();
  }

  if (!atual.dbAtiva) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          A comissão ainda não está disponível: o banco precisa receber a atualização da comissão por meta.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* ── Cabeçalho do mês ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">{`Comissão de ${nomeMes}/${ano}`}</h2>
          <p className="text-xs text-muted-foreground">
            {`${setorNome} · faixas medidas em ${isPaguePlay ? 'H.O.' : 'bruto'}`}
          </p>
        </div>
        {podeEditar && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!temMesAnterior || metaTravada || importando}
            title={!temMesAnterior ? `${nomeMesAnterior} não tem configuração neste setor` : undefined}
            onClick={() => (doSetor.length > 0 ? setPerguntarSubstituicao(true) : void importar(false))}
          >
            <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
            {`Importar configuração de ${nomeMesAnterior}`}
          </Button>
        )}
      </div>

      {metaTravada && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-xs">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>
            {motivoTrava
              ? `${motivoTrava} Confirmar a meta do setor continua possível.`
              : 'Meta do setor validada neste mês: a configuração da comissão está bloqueada até a '
                + 'validação ser reaberta. Confirmar a meta do setor continua possível.'}
          </span>
        </div>
      )}

      {atual.carregado && !padrao && (
        <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
          {`A comissão de ${nomeMes} ainda não foi configurada. Preencha o padrão do setor abaixo${
            temMesAnterior ? ` ou importe ${nomeMesAnterior} como ponto de partida` : ''}.`}
        </p>
      )}

      {/* ── Padrão do setor ──────────────────────────────────────────────── */}
      <Secao titulo="Padrão do setor" descricao="Vale para todas as equipes do setor, menos as que têm exceção.">
        <FormConfigComissao
          key={`padrao-${padrao?.id ?? 'novo'}-${mesISO}`}
          config={padrao}
          alvo={{ empresaId, setorId, equipeId: null, ano, mes }}
          ehPadrao
          isPaguePlay={isPaguePlay}
          regraDoSetor={padrao?.regraSetor ?? 'nenhuma'}
          desabilitado={bloqueado}
          metasReferencia={padrao ? metasReferencia.get(padrao.id) : undefined}
          onSalvo={atual.recarregar}
        />
        {alemDasFaixas > 0 && (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
            {`${alemDasFaixas} ${alemDasFaixas === 1 ? 'operador tem' : 'operadores têm'} mais metas do que faixas com % neste mês — as faixas sem % não pagam comissão.`}
          </p>
        )}
      </Secao>

      {/* ── Exceções por equipe ──────────────────────────────────────────── */}
      {padrao && (
        <Secao
          titulo="Exceções por equipe"
          descricao="Equipes e subgrupos com percentuais próprios. O subgrupo vale no lugar da exceção da equipe. Quando o setor bate a meta, vale a regra do padrão."
        >
          <div className="space-y-2">
            {excecoes.length === 0 && (
              <p className="text-xs text-muted-foreground">Nenhuma equipe ou subgrupo com exceção neste mês.</p>
            )}
            {excecoesEmOrdem.map(ex => (
              <details key={ex.id} className={cn('group rounded-lg border border-border', ex.subgrupoId && 'ml-4')}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">{nomeDaExcecaoDeEquipe(ex)}</span>
                    {ex.subgrupoId && (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {`subgrupo · ${ex.pessoasDoSubgrupo.length} ${ex.pessoasDoSubgrupo.length === 1 ? 'pessoa' : 'pessoas'}`}
                      </span>
                    )}
                  </span>
                  {!bloqueado && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 text-xs text-muted-foreground"
                      onClick={e => { e.preventDefault(); setRemovendo(ex); }}
                    >
                      <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Voltar ao padrão
                    </Button>
                  )}
                </summary>
                <div className="border-t border-border px-3 py-3">
                  <FormConfigComissao
                    key={ex.id}
                    config={ex}
                    alvo={{ empresaId, setorId, equipeId: ex.equipeId, subgrupoId: ex.subgrupoId, ano, mes }}
                    ehPadrao={false}
                    isPaguePlay={isPaguePlay}
                    regraDoSetor={padrao.regraSetor}
                    desabilitado={bloqueado}
                    metasReferencia={metasReferencia.get(ex.id)}
                    onSalvo={atual.recarregar}
                  />
                </div>
              </details>
            ))}
            {!bloqueado && opcoesDeExcecao.length > 0 && (
              <Select value="" onValueChange={v => void criarExcecao(v)}>
                <SelectTrigger className="h-8 w-72 text-xs" aria-label="Criar exceção para uma equipe ou subgrupo">
                  <SelectValue placeholder="+ Exceção para uma equipe ou subgrupo" />
                </SelectTrigger>
                <SelectContent>
                  {opcoesDeExcecao.map(o => (
                    <SelectItem key={o.valor} value={o.valor} className={cn(o.subgrupo && 'pl-8 text-muted-foreground')}>
                      {o.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </Secao>
      )}

      {/* ── Exceções por usuário ─────────────────────────────────────────── */}
      {padrao && (
        <Secao
          titulo="Exceções por usuário"
          descricao="Pessoas com percentuais próprios. Valem no lugar da exceção do subgrupo, da equipe e do padrão do setor. Quando o setor bate a meta, vale a regra do padrão."
        >
          <ExcecoesPorUsuario
            empresaId={empresaId}
            setorId={setorId}
            ano={ano}
            mes={mes}
            isPaguePlay={isPaguePlay}
            padrao={padrao}
            grupos={grupos}
            pessoas={pessoas}
            bloqueado={bloqueado}
            metasReferencia={metasReferencia}
            onMudou={atual.recarregar}
            onRemover={setRemovendo}
          />
        </Secao>
      )}

      {/* ── Bônus por usuário ────────────────────────────────────────────── */}
      <Secao
        titulo="Bônus por usuário"
        descricao="Valor fixo pago à parte da comissão: ao bater uma meta, ao chegar a um valor ou numa meta especial com período. Cada pessoa vê o bônus no Dashboard."
      >
        <BonusPorUsuario
          empresaId={empresaId}
          setorId={setorId}
          ano={ano}
          mes={mes}
          isPaguePlay={isPaguePlay}
          bonus={bonusDoSetor}
          pessoas={pessoas}
          quantasMetas={quantasMetas}
          bloqueado={bloqueado}
          onMudou={atual.recarregar}
        />
      </Secao>

      {/* ── Meta do setor ────────────────────────────────────────────────── */}
      {padrao && padrao.regraSetor !== 'nenhuma' && (
        <Secao
          titulo="Meta do setor"
          descricao="Confirmar liga o benefício da comissão para os operadores do setor neste mês."
        >
          <MetaDoSetorComissao
            empresaId={empresaId}
            setorId={setorId}
            ano={ano}
            mes={mes}
            metaDoSetor={metaDoSetor}
            acumulado={setor.acumulado}
            carregando={!setor.carregado}
            doSetor={padrao}
            podeConfirmar={podeConfirmar}
            onMudou={atual.recarregar}
          />
        </Secao>
      )}

      {/* ── Comissão dos operadores ──────────────────────────────────────── */}
      <Secao
        titulo="Comissão dos operadores"
        descricao={`Com as regras de ${nomeMes}/${ano}. Clique numa pessoa para ver a progressão das faixas.`}
      >
        <ListaComissaoOperadores
          operadores={operadores}
          equipes={equipes}
          metas={metas}
          resumos={setor.resumos}
          indiretos={indiretos}
          configs={atual.configs}
          bonus={todosBonus}
          recebidoPorDia={porDia}
          isPaguePlay={isPaguePlay}
          mes={mesISO}
          mesFechado={!ehMesAtual(mesISO)}
          carregando={!setor.carregado || !atual.carregado}
        />
      </Secao>

      <AlertDialog open={perguntarSubstituicao} onOpenChange={setPerguntarSubstituicao}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{`Substituir a comissão de ${nomeMes}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {`${nomeMes[0].toUpperCase()}${nomeMes.slice(1)} já tem configuração neste setor. Importar apaga o padrão e as exceções de ${nomeMes} e copia os de ${nomeMesAnterior}. ${nomeMesAnterior[0].toUpperCase()}${nomeMesAnterior.slice(1)} não muda.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={importando} onClick={() => void importar(true)}>
              {`Substituir por ${nomeMesAnterior}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={removendo !== null} onOpenChange={aberto => { if (!aberto) setRemovendo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{`${rotuloDaExcecao(removendo)} ${removendo?.grupoUsuarios && removendo.usuarioIds.length > 1 ? 'voltam' : 'volta'} ao padrão?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {removendo?.grupoUsuarios
                ? 'Os percentuais próprios desta exceção neste mês são apagados. As pessoas passam a usar a exceção do subgrupo ou da equipe delas, se houver, ou o padrão do setor.'
                : removendo?.subgrupoId
                  ? 'Os percentuais próprios deste subgrupo neste mês são apagados. Quem está nele passa a usar a exceção da equipe, se houver, ou o padrão do setor.'
                  : 'Os percentuais próprios desta equipe neste mês são apagados, e ela passa a usar o padrão do setor. A exceção dos subgrupos dela continua.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (removendo) void remover(removendo); }}>
              Voltar ao padrão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
