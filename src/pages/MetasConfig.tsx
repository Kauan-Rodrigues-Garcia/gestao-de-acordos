/**
 * MetasConfig.tsx — v5
 *
 * ## Não há mais botão de salvar
 *
 * Cada linha grava sozinha quando o campo perde o foco. O botão "Salvar Todas"
 * saiu, e com ele o estado que ninguém via: metas digitadas e não gravadas
 * porque a pessoa trocou de mês, fechou a aba ou simplesmente não rolou até o
 * rodapé.
 *
 * ## O que grava, e quando
 *
 *   campo de meta      → ao perder o foco (`onBlur`), a linha inteira;
 *   caixa de seleção   → na hora, porque marcar já é a decisão;
 *   dias úteis/quartis → 800 ms depois da última mexida.
 *
 * A linha é a unidade de gravação, e não o campo: meta e meta H.O. são o mesmo
 * número em duas leituras, e as metas extras (2ª, 3ª…) viajam no mesmo
 * `upsert`. Gravar campo a campo mandaria três escritas para uma edição só.
 *
 * ## Nada é gravado duas vezes
 *
 * `assinaturasSalvas` guarda o que o banco já tem de cada linha. Passar o
 * cursor por dez campos sem digitar nada não escreve nada — sem isso, navegar
 * de Tab pela tela viraria uma escrita por parada.
 *
 * ## Linha em branco continua não virando linha no banco
 *
 * O comportamento é o do botão que saiu: meta zerada não é gravada. Apagar o
 * valor de quem já tem meta NÃO apaga a meta — para tirar a meta de alguém
 * existe a lixeira da linha, não o campo em branco.
 *
 * ## Excluir meta (16/09/2026)
 *
 * A lixeira aparece nas linhas que TÊM meta gravada no mês, para quem tem
 * `metas_excluir` e com o setor aberto. Sempre pergunta antes: não há desfazer.
 * Com operadores marcados, o painel do lote também exclui a meta de todos.
 *
 * ## Meta em lote (16/09/2026)
 *
 * Cada operador tem uma caixa de seleção. Com alguém marcado, aparece acima da
 * lista o mesmo formulário de uma linha (meta, H.O., metas extras, proporcional,
 * direta e indireta) e o botão «Confirmar». Aqui NÃO grava sozinho: são várias
 * metas de uma vez, e só o clique decide. Confirmar SUBSTITUI a linha inteira de
 * cada selecionado — a mesma gravação de digitar a linha dele — num `upsert` só.
 */

import { useSubAbaUso } from '@/providers/RastreioUsoProvider';
import { Fragment, useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Target, Check, ChevronLeft, ChevronRight, Building2, Users, User, ArrowLeft,
  TriangleAlert, Trash2, CalendarDays,
  Loader2, Plus, Layers, Lock, LockOpen, ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useEmpresa } from "@/hooks/useEmpresa";
import { useCargoPermissoes } from "@/hooks/useCargoPermissoes";
import { useFechamentoMes } from "@/hooks/useFechamentoMes";
import { useVoltar } from "@/hooks/useVoltar";
import { CadeadoMes } from "@/components/CadeadoMes";
import { supabase } from "@/lib/supabase";
import type { QuartilConfig } from "@/lib/supabase";
import { useTenant } from "@/lib/tenant-config";
import { getTodayISO, ROUTE_PATHS } from "@/lib/index";
import { getHoPercentual, useHoPercentual, rotuloHoPercentual } from "@/lib/hoPercentual";
import { CardPercentualHO } from "@/components/PainelMetas/CardPercentualHO";
import { diasUteisDoMes, diasUteisDecorridos, ordenarQuartis, QUARTIS_PADRAO } from "@/lib/diasUteis";
import {
  getMetasConfig, removerDiasUteisPessoa, upsertDiasUteisPessoa, upsertMetasConfig,
} from "@/services/metas/metasConfig.service";
import {
  diasUteisDoSetor, type DiasUteisPorPessoa, type DiasUteisPorSetor, type DiasUteisSetor,
} from "@/lib/diasUteisDoSetor";
import { DialogDiasDaPessoa } from "@/components/PainelMetas/DialogDiasDaPessoa";
import { CardDiasUteisSetor } from "@/components/PainelMetas/CardDiasUteisSetor";
import { CardDiasUteisGeral } from "@/components/PainelMetas/CardDiasUteisGeral";
import { CardQuartis } from "@/components/PainelMetas/CardQuartis";
import { CardEquipesTreinamento } from "@/components/PainelMetas/CardEquipesTreinamento";
import { SectionCard } from "@/components/PainelMetas/SectionCard";
import {
  getMetaValidacaoStatus, upsertMetas, validarMetaSetor, reabrirMetaSetor, excluirMetas,
  type MetaValidacaoStatus,
} from "@/services/metas/metasValidacao.service";
import { listarClonesEquipes } from "@/services/equipes/equipesClones.service";
import { buscarPessoasDoRetrato } from "@/services/analitico/pessoasDoMes";
import {
  buscarEquipesComOperadores, buscarSetoresDoRetrato, mapaSetorDaEquipe,
} from "@/services/analitico/analitico.service";
import { limparAvisoDeFerias } from "@/services/situacaoUsuario.service";
import { AvisoVoltouDeFerias } from "@/components/TagFerias";
import {
  fetchDiretoExtraConfigs, resolverDiretoExtraAtivo, type DiretoExtraConfig,
} from "@/services/direto_extra.service";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AbaComissao } from "@/components/Comissao/AbaComissao";
import type { MetaLinhaBruta } from "@/services/comissao/entradaDoOperador";
import { COLUNAS_SETOR_DO_FILTRO, setoresDosFiltros } from '@/lib/setoresDosFiltros';
import { ehRegraDoSetor } from '@/lib/regraDoSetor';
import { useDivisoes } from '@/hooks/useDivisoes';
import { divisaoDaEquipe, divisoesDoSetor } from '@/services/setores/divisoes';

const MESES = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro",
];

/** `divisao` = divisão do setor (05/11/2026, migration 20261105120500). */
type TipoMeta = "setor" | "divisao" | "equipe" | "operador";

interface Meta {
  id?: string;
  tipo: TipoMeta;
  referencia_id: string;
  empresa_id: string;
  meta_valor: number;
  meta_acordos: number;
  metas_extras?: number[];
  meta_proporcional: boolean;
  /** Meta direta e indireta `[PP]` — migration 20260818160000. */
  meta_indireta_ativa?: boolean;
  meta_indireta_valor?: number;
  mes: number;
  ano: number;
}
// `string` de propósito: o embed da cidade, escrito literal, estoura a inferência de tipos do supabase-js.
const COLUNAS_SETOR_COM_CIDADE: string = `${COLUNAS_SETOR_DO_FILTRO}, regra, cidade:rh_celulas!setores_cidade_fkey(nome)`;

interface Setor  {
  id: string; nome: string; ativo?: boolean | null; tipo?: string | null; regra?: string | null;
  /** A cidade (rh_celulas), para o «aplicar a todos de <cidade>» das férias. */
  cidade?: { nome: string | null } | null;
}
interface Equipe {
  id: string; nome: string; setor_id: string;
  treinamento: boolean | null; treinamento_inicio: string | null;
}
interface Operador {
  id: string; nome: string; equipe_id: string | null;
  /**
   * Setor de ORIGEM da pessoa, não o setor em exibição.
   *
   * Importa porque a cascata de Direto/Extra é usuário → equipe → setor: um
   * clone aparece nesta tela sob o setor que o tomou emprestado, e resolver a
   * lógica dele pelo setor da tela daria a resposta do setor errado.
   */
  setor_id: string | null;
  /** Nome do setor de origem quando o operador entra aqui como CLONE. A meta é
   *  a mesma nos dois setores — a linha em `metas` é por operador, sem setor. */
  clonadoDe?: string | null;
  /**
   * Equipe de ORIGEM do clone. No clone, `equipe_id` é a equipe deste setor em
   * que ele foi clonado; a comissão é calculada pela equipe original.
   */
  equipeOrigemId?: string | null;
  situacao?: string | null;
  /**
   * Rastro das últimas férias, para avisar quem define a meta.
   *
   * A meta é mensal e as férias não: quem esteve fora meia competência não
   * entrega o mês cheio, e essa informação não aparece em lugar nenhum na hora
   * de digitar o número — no fim do mês a meta está batida ou não, e ninguém
   * lembra do motivo. Zerado ao salvar (`limparAvisoDeFerias`).
   */
  ferias_ate?: string | null;
}

/**
 * Desligado não aparece em meta nem em comissão (pedido de 02/10/2026).
 *
 * As duas abas leem a mesma lista, então o filtro fica na fonte — cadastro de
 * hoje, clones e retrato do mês fechado. O recebimento do desligado NÃO depende
 * desta tela: continua na equipe pela composição e pelo fantasma do analítico.
 */
function emOperacao(o: { situacao?: string | null }): boolean {
  return o.situacao !== "desligado";
}

/**
 * Os operadores do setor NUM MÊS FECHADO, a partir do retrato.
 *
 * A lista desta tela é do cadastro de hoje, e é o certo para o mês corrente.
 * Para um mês fechado ela reescrevia o passado: quem mudou de setor em outubro
 * aparecia na comissão de setembro do setor novo, quem foi excluído sumia e quem
 * foi criado depois aparecia. O retrato guarda setor, equipe, clones e nome de
 * cada um no mês — a mesma fonte do Desempenho Equipes.
 *
 * `null` = mês corrente ou sem retrato; quem chama usa a lista de hoje.
 */
async function operadoresDoRetrato(
  empresaId: string, mesISO: string, setorId: string,
): Promise<Operador[] | null> {
  const pessoas = await buscarPessoasDoRetrato(empresaId, mesISO);
  if (!pessoas) return null;
  const [composicao, setoresDoMes] = await Promise.all([
    buscarEquipesComOperadores(empresaId, mesISO),
    buscarSetoresDoRetrato(empresaId, mesISO),
  ]);
  if (!composicao.doRetrato) return null;
  const setorDaEquipe = mapaSetorDaEquipe(composicao.equipes);

  const proprios: Operador[] = [];
  const clonados: Operador[] = [];
  for (const p of pessoas.values()) {
    if (p.perfil !== "operador" && p.perfil !== "elite") continue;
    if (!emOperacao(p)) continue;
    const onde = composicao.operadorEquipeMap[p.id];
    const setorOrigem = onde?.setor_id ?? p.setor_id;
    if (setorOrigem === setorId) {
      proprios.push({
        id: p.id, nome: p.nome, equipe_id: onde?.equipe_id ?? p.equipe_id,
        setor_id: setorOrigem, situacao: p.situacao, ferias_ate: null,
      });
      continue;
    }
    const equipeAqui = (composicao.equipesExtrasPorOperador[p.id] ?? [])
      .find(eq => setorDaEquipe.get(eq) === setorId);
    if (!equipeAqui) continue;
    clonados.push({
      id: p.id, nome: p.nome, equipe_id: equipeAqui,
      equipeOrigemId: onde?.equipe_id ?? p.equipe_id,
      setor_id: setorOrigem,
      clonadoDe: (setorOrigem && setoresDoMes?.[setorOrigem]) || "outro setor",
      situacao: p.situacao, ferias_ate: null,
    });
  }
  const porNome = (a: Operador, b: Operador) => a.nome.localeCompare(b.nome, "pt-BR");
  return [...proprios.sort(porNome), ...clonados.sort(porNome)];
}

interface MetaInput {
  meta_valor: string; meta_ho: string; extras: string[]; proporcional: boolean;
  /**
   * As metas extras em H.O. `[PP]` — o mesmo par da meta principal. Quem grava é
   * `extras`, em bruto; esta é a outra leitura do mesmo número.
   */
  extras_ho: string[];
  /**
   * Meta direta e indireta `[PP]` — só para operador com Direto/Extra ativo.
   *
   * Desligada, `meta_valor` é a meta cheia e nada muda. Ligada, `meta_valor`
   * passa a ser a meta DIRETA e `meta_indireta` cobra os acordos extra pagos.
   */
  indiretaAtiva: boolean;
  meta_indireta: string;
  meta_indireta_ho: string;
}

function parseBRL(value: string): number {
  const cleaned = value.replace(/[^\d,]/g, "").replace(",", ".");
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

function formatBRL(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const num = parseFloat(digits) / 100;
  return num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtNum(num: number): string {
  return num > 0
    ? num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "";
}

function emptyInput(): MetaInput {
  return {
    meta_valor: "", meta_ho: "", extras: [], extras_ho: [], proporcional: false,
    indiretaAtiva: false, meta_indireta: "", meta_indireta_ho: "",
  };
}

/**
 * O que, nesta linha, faz diferença para o banco.
 *
 * Compara VALOR e não texto: `5.000,00` e `5000,00` são a mesma meta, e
 * reformatar um campo ao sair dele não pode disparar uma escrita.
 *
 * `meta_ho` e `meta_indireta_ho` ficam de fora porque são o mesmo número em
 * outra leitura — quem os grava é a coluna de origem, e incluí-los aqui só
 * criaria diferença onde não há.
 */
function assinaturaDaLinha(input: MetaInput): string {
  return JSON.stringify([
    parseBRL(input.meta_valor),
    input.proporcional,
    input.extras.map(parseBRL).filter(v => v > 0),
    input.indiretaAtiva,
    parseBRL(input.meta_indireta),
  ]);
}

// ── MonthNavigator ────────────────────────────────────────────────────────────
function MonthNavigator({ mes, ano, onChange }: { mes: number; ano: number; onChange: (m: number, a: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" className="h-8 w-8"
        onClick={() => mes === 1 ? onChange(12, ano - 1) : onChange(mes - 1, ano)}>
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-[140px] text-center font-semibold text-sm">{MESES[mes - 1]} {ano}</span>
      <Button variant="outline" size="icon" className="h-8 w-8"
        onClick={() => mes === 12 ? onChange(1, ano + 1) : onChange(mes + 1, ano)}>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

/** O que a linha está fazendo agora. Ausente = parada, sem nada a dizer. */
type EstadoLinha = "salvando" | "salvo" | "erro";

/**
 * O selo de gravação da linha.
 *
 * Sem botão de salvar, é a única coisa que responde «foi?». Fica discreto de
 * propósito: quem preenche trinta metas não quer trinta confirmações verdes
 * piscando — quer saber quando algo NÃO foi.
 */
function SeloLinha({ estado }: { estado?: EstadoLinha }) {
  if (!estado) return <span className="w-16 shrink-0" />;
  return (
    <span className={cn(
      "flex w-16 shrink-0 items-center gap-1 text-[11px]",
      estado === "erro" ? "text-destructive" : "text-muted-foreground",
    )}>
      {estado === "salvando" && (<><Loader2 className="h-3 w-3 animate-spin" /> …</>)}
      {estado === "salvo"    && (<><Check className="h-3 w-3 text-emerald-600 dark:text-emerald-500" /> salvo</>)}
      {estado === "erro"     && (<><TriangleAlert className="h-3 w-3" /> erro</>)}
    </span>
  );
}

// ── MetaRow — linha de input SEM botão salvar individual ─────────────────────
interface MetaRowProps {
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
  /**
   * Grava esta linha. Chamado no `onBlur` de cada campo e logo depois de
   * qualquer caixa de seleção mudar.
   *
   * As caixas mandam o valor novo junto (`patch`) porque o estado do React
   * ainda não terá sido aplicado quando o `onChange` retorna — ler o estado
   * aqui gravaria o valor ANTERIOR da caixa.
   */
  onGravar: (patch?: Partial<MetaInput>) => void;
  estado?: EstadoLinha;
  /** Etiqueta ao lado do nome — hoje só o «esteve de férias». */
  aviso?: React.ReactNode;
  input: MetaInput;
  onChangeValor: (v: string) => void;
  /** PaguePlay: campo Meta H.O. (percentual configurado, conversão bidirecional). */
  mostrarHO?: boolean;
  onChangeHO?: (v: string) => void;
  /** Quantidade de campos de metas extras (2ª, 3ª…) — as duas empresas. */
  numExtras?: number;
  onChangeExtra?: (idx: number, v: string) => void;
  /** PaguePlay: a mesma meta extra em H.O. (percentual configurado, conversão bidirecional). */
  onChangeExtraHO?: (idx: number, v: string) => void;
  disabled?: boolean;
  /** Meta proporcional: operador recém-chegado/retorno de férias, meta menor
   *  que a cheia — quem consome a marca não deve tratar igual quem tem meta cheia. */
  proporcional: boolean;
  onChangeProporcional: (v: boolean) => void;
  /**
   * Os dias úteis da pessoa (09/11/2026), só na linha do operador e com a
   * meta proporcional marcada: segue o setor ou dias personalizados.
   */
  diasUteis?: { rotulo: string; personalizado: boolean; onAbrir: () => void };
  /**
   * Oferece a opção "Meta direta e indireta" `[PP]`.
   *
   * Só é `true` para operador com a lógica Direto/Extra ativa: sem ela não há
   * acordo extra para cobrar, e um campo de meta que ninguém consegue alimentar
   * é pior que campo nenhum.
   */
  permiteIndireta?: boolean;
  onChangeIndiretaAtiva?: (v: boolean) => void;
  onChangeIndireta?: (v: string) => void;
  onChangeIndiretaHO?: (v: string) => void;
  /** Caixa de seleção da meta em lote. Ausente = linha sem seleção. */
  selecao?: { marcado: boolean; onMudar: (v: boolean) => void };
  /** Lixeira da linha. Ausente = sem meta gravada ou sem permissão. */
  onExcluir?: () => void;
}

function MetaRow({
  label, sublabel, icon, aviso, input, onChangeValor, mostrarHO, onChangeHO,
  numExtras = 0, onChangeExtra, onChangeExtraHO, disabled, proporcional, onChangeProporcional,
  diasUteis, permiteIndireta, onChangeIndiretaAtiva, onChangeIndireta, onChangeIndiretaHO,
  onGravar, estado, selecao, onExcluir,
}: MetaRowProps) {
  // O percentual é configurável (card «Percentual de H.O.»): o rótulo acompanha.
  const pctHO = rotuloHoPercentual(useHoPercentual());
  return (
    <div className={cn("py-2.5 border-b border-border last:border-0", selecao?.marcado && "bg-primary/5 -mx-2 px-2 rounded-md")}>
    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-center gap-2 sm:w-52 shrink-0">
        {selecao && (
          <input
            type="checkbox"
            checked={selecao.marcado}
            aria-label={`Selecionar ${label} para a meta em lote`}
            onChange={(e) => selecao.onMudar(e.target.checked)}
            className="h-4 w-4 shrink-0 accent-primary cursor-pointer"
          />
        )}
        {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{String(label ?? "")}</p>
          {sublabel && <p className="text-xs text-muted-foreground truncate">{sublabel}</p>}
          {aviso && <div className="mt-0.5">{aviso}</div>}
        </div>
        <SeloLinha estado={estado} />
      </div>
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <div className="flex flex-col gap-1 min-w-[150px] max-w-[200px]">
          <Label className="text-xs text-muted-foreground">
            {input.indiretaAtiva ? "Meta DIRETA R$" : "Meta R$"}
          </Label>
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">R$</span>
            <Input
              className="pl-8 h-8 text-sm"
              placeholder="0,00"
              value={input.meta_valor}
              disabled={disabled}
              onChange={(e) => onChangeValor(formatBRL(e.target.value))}
              onBlur={() => onGravar()}
            />
          </div>
        </div>
        {mostrarHO && (
          <div className="flex flex-col gap-1 min-w-[150px] max-w-[200px]">
            <Label className="text-xs text-muted-foreground">
              {input.indiretaAtiva ? "Meta DIRETA H.O." : "Meta H.O."} ({pctHO})
            </Label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">R$</span>
              <Input
                className="pl-8 h-8 text-sm"
                placeholder="0,00"
                value={input.meta_ho}
                disabled={disabled}
                onChange={(e) => onChangeHO?.(formatBRL(e.target.value))}
                onBlur={() => onGravar()}
              />
            </div>
          </div>
        )}
        {Array.from({ length: numExtras }).map((_, i) => (
          <Fragment key={i}>
            <div className="flex flex-col gap-1 min-w-[130px] max-w-[180px]">
              <Label className="text-xs text-muted-foreground">{i + 2}ª meta (opcional)</Label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">R$</span>
                <Input
                  className="pl-8 h-8 text-sm"
                  placeholder="0,00"
                  value={input.extras[i] ?? ""}
                  disabled={disabled}
                  onChange={(e) => onChangeExtra?.(i, formatBRL(e.target.value))}
                  onBlur={() => onGravar()}
                />
              </div>
            </div>
            {/* PaguePlay: a meta é pensada em H.O., e a meta extra também. */}
            {mostrarHO && (
              <div className="flex flex-col gap-1 min-w-[130px] max-w-[180px]">
                <Label className="text-xs text-muted-foreground">{i + 2}ª meta H.O. ({pctHO})</Label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">R$</span>
                  <Input
                    className="pl-8 h-8 text-sm"
                    placeholder="0,00"
                    value={input.extras_ho?.[i] ?? ""}
                    disabled={disabled}
                    onChange={(e) => onChangeExtraHO?.(i, formatBRL(e.target.value))}
                    onBlur={() => onGravar()}
                  />
                </div>
              </div>
            )}
          </Fragment>
        ))}
        <div className="flex flex-col gap-1 shrink-0">
          <Label className="text-xs text-muted-foreground">&nbsp;</Label>
          <label className="h-8 flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={proporcional}
              disabled={disabled}
              onChange={(e) => { onChangeProporcional(e.target.checked); onGravar({ proporcional: e.target.checked }); }}
              className="h-3.5 w-3.5 accent-primary cursor-pointer disabled:cursor-not-allowed"
            />
            <span className="text-xs text-muted-foreground whitespace-nowrap">Meta proporcional</span>
          </label>
        </div>
        {proporcional && diasUteis && (
          <div className="flex flex-col gap-1 shrink-0">
            <Label className="text-xs text-muted-foreground">Dias úteis</Label>
            <Button type="button" variant="outline" size="sm" onClick={diasUteis.onAbrir}
              className={cn("h-8 gap-1.5 text-xs", diasUteis.personalizado && "border-primary text-primary")}>
              <CalendarDays className="h-3.5 w-3.5" /> {diasUteis.rotulo}
            </Button>
          </div>
        )}
        {/* Só aparece para quem tem Direto/Extra ativo — ver `permiteIndireta`. */}
        {permiteIndireta && (
          <div className="flex flex-col gap-1 shrink-0">
            <Label className="text-xs text-muted-foreground">&nbsp;</Label>
            <label className="h-8 flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={input.indiretaAtiva}
                disabled={disabled}
                onChange={(e) => { onChangeIndiretaAtiva?.(e.target.checked); onGravar({ indiretaAtiva: e.target.checked }); }}
                className="h-3.5 w-3.5 accent-primary cursor-pointer disabled:cursor-not-allowed"
              />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                Meta direta e indireta
              </span>
            </label>
          </div>
        )}
        {onExcluir && (
          <div className="flex flex-col gap-1 shrink-0 ml-auto">
            <Label className="text-xs text-muted-foreground">&nbsp;</Label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              aria-label={`Excluir a meta de ${label}`}
              title="Excluir a meta deste mês"
              onClick={onExcluir}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>

    {/* ── Segunda linha: a meta indireta ─────────────────────────────────── */}
    {permiteIndireta && input.indiretaAtiva && (
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-2 ml-0 sm:ml-52 pl-3 border-l-2 border-primary/40">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="flex flex-col gap-1 min-w-[150px] max-w-[200px]">
            <Label className="text-xs text-primary font-medium">Meta INDIRETA R$</Label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">R$</span>
              <Input
                className="pl-8 h-8 text-sm"
                placeholder="0,00"
                value={input.meta_indireta}
                disabled={disabled}
                onChange={(e) => onChangeIndireta?.(formatBRL(e.target.value))}
                onBlur={() => onGravar()}
              />
            </div>
          </div>
          {mostrarHO && (
            <div className="flex flex-col gap-1 min-w-[150px] max-w-[200px]">
              <Label className="text-xs text-primary font-medium">Meta INDIRETA H.O. ({pctHO})</Label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">R$</span>
                <Input
                  className="pl-8 h-8 text-sm"
                  placeholder="0,00"
                  value={input.meta_indireta_ho}
                  disabled={disabled}
                  onChange={(e) => onChangeIndiretaHO?.(formatBRL(e.target.value))}
                  onBlur={() => onGravar()}
                />
              </div>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground max-w-[420px] leading-snug">
            Cobrada sobre os acordos <strong>EXTRA pagos</strong> do operador no mês.
            Não soma na equipe nem no setor. O quartil dele passa a ser calculado
            pela soma das duas metas contra a soma dos dois recebimentos.
          </p>
        </div>
      </div>
    )}
    </div>
  );
}


// ── Componente principal ──────────────────────────────────────────────────────
export default function MetasConfig() {
  const voltar = useVoltar(ROUTE_PATHS.DASHBOARD);
  const { perfil } = useAuth();
  const liderSetorId = perfil?.setor_id ?? null;
  const { empresa } = useEmpresa();
  const { temPermissao } = useCargoPermissoes();
  const isAdmin = perfil?.perfil === "administrador" || perfil?.perfil === "super_admin";
  // Editar/salvar metas exige a permissão gerenciar_metas (admin sempre tem;
  // padrão = true, espelhando o acesso atual). Sem ela, a tela fica só leitura.
  // Editar, excluir e mexer nos dias uteis eram tres listas de cargo
  // diferentes no RLS. Agora sao tres interruptores.
  const podeGerenciarMetas = temPermissao("metas_editar");
  const podeExcluirMetas = temPermissao("metas_excluir");
  const podeEditarDiasUteis = temPermissao("metas_editar_dias_uteis");
  const podeExcluirDiasUteis = temPermissao("metas_excluir_dias_uteis");
  // A aba Comissão. Configurar e confirmar têm chaves próprias, lidas dentro dela.
  const podeVerComissao = temPermissao("metas_comissao_ver");

  const tenant = useTenant();
  // Dias úteis/feriados + quartis valem para os dois tenants (H.O. só na regra Cofen)
  const temConfigMes = tenant.isPaguePlay || tenant.slug === "bookplay";
  /*
   * A configuração GERAL do mês (dias úteis, feriados e quartis) é da gestão:
   * super admin e administrador (22/10/2026). Os outros veem o cartão do
   * próprio setor no lugar do geral — marcar «contar o dia de hoje» já grava a
   * exceção do setor, sem cartão extra embaixo e sem mudar o mês de todo mundo
   * (`CardDiasUteisSetor`) — e os quartis só para leitura. Os feriados ficam
   * com a gestão «até segunda ordem».
   */
  const ehGestao = isAdmin;
  const podeEditarConfigGeral = podeEditarDiasUteis && ehGestao;

  const hoje = new Date();
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  // Controlada só para o monitoramento de uso saber a aba aberta (nível 2).
  const [abaMetas, setAbaMetas] = useState('metas');
  useSubAbaUso(abaMetas, 2);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [setorSelecionado, setSetorSelecionado] = useState<string>("");

  const [setores,    setSetores]    = useState<Setor[]>([]);
  /*
   * H.O., meta indireta e o percentual de H.O. são da regra Cofen, e a regra é
   * do SETOR em tela (CLAUDE.md, 04/10/2026), não da empresa. Antes era
   * `tenant.isPaguePlay`: o admin que abria um setor Nosso produto da PaguePlay
   * via campos de H.O., e um setor Cofen fora dela ficava sem eles. Sem a
   * regra lida (setores ainda carregando), segue a empresa, como antes.
   */
  const regraEmTela = setores.find(s => s.id === setorSelecionado)?.regra;
  const isPP = ehRegraDoSetor(regraEmTela) ? regraEmTela === "cofen" : tenant.isPaguePlay;
  const [equipes,    setEquipes]    = useState<Equipe[]>([]);
  const [operadores, setOperadores] = useState<Operador[]>([]);
  // Filtro por equipe na lista de operadores ('' = todas)
  const [equipeFiltroOp, setEquipeFiltroOp] = useState<string>("");

  const [loadingSetores,    setLoadingSetores]    = useState(false);
  const [loadingEquipes,    setLoadingEquipes]    = useState(false);
  const [loadingOperadores, setLoadingOperadores] = useState(false);
  const [loadingMetas,      setLoadingMetas]      = useState(false);
  const [salvandoTudo,      setSalvandoTudo]      = useState(false);
  /** referencia_id → o que a linha está fazendo. Ver `SeloLinha`. */
  const [estadoLinhas, setEstadoLinhas] = useState<Record<string, EstadoLinha>>({});
  /**
   * O que o banco JÁ TEM de cada linha, como assinatura.
   *
   * É a trava que faz passar o cursor por dez campos sem digitar não escrever
   * nada. Fica num `ref` e não no estado porque mudá-la não redesenha nada — e
   * porque `salvarLinha` precisa do valor mais recente, não do que existia
   * quando o `onBlur` foi montado.
   */
  const assinaturasSalvas = useRef<Record<string, string>>({});

  // Config mensal (PP): feriados + quartis (metas_config_mes)
  const [feriados,      setFeriados]      = useState<string[]>([]);
  const [quartis,       setQuartis]       = useState<QuartilConfig[]>(QUARTIS_PADRAO);
  // Contar o dia de hoje nos dias trabalhados. Padrão false: o dia atual ainda
  // está acontecendo, o analítico dele só fecha no fim do expediente.
  const [contarDiaAtual, setContarDiaAtual] = useState(false);
  const [configDbAtiva, setConfigDbAtiva] = useState(true);
  const [configCarregada, setConfigCarregada] = useState(false);
  /*
   * Dias úteis próprios de cada setor (21/10/2026) — `metas_config_setor_mes`.
   * `configLida` diz de que empresa/mês é a leitura na tela: o cartão do setor
   * só aparece quando ela é a do mês em tela, e `versaoConfig` o remonta a cada
   * leitura nova, para o rascunho dele nascer do banco.
   */
  const [diasPorSetor, setDiasPorSetor] = useState<DiasUteisPorSetor>({});
  // A tabela das exceções existe? Sem ela, todo mundo fica no cartão geral.
  const [diasPorSetorAtiva, setDiasPorSetorAtiva] = useState(false);
  // Dias úteis próprios de quem tem meta proporcional (09/11/2026).
  const [diasPorPessoa, setDiasPorPessoa] = useState<DiasUteisPorPessoa>({});
  const [diasPorPessoaAtiva, setDiasPorPessoaAtiva] = useState(false);
  const [editandoDias, setEditandoDias] = useState<Operador | null>(null);
  const [configLida, setConfigLida] = useState("");
  const [versaoConfig, setVersaoConfig] = useState(0);
  /*
   * O retrato do que veio do banco — e a razão de ele existir.
   *
   * `metas_config_mes` é UMA linha por empresa/mês, mas quem salva é cada
   * líder, do próprio setor, mandando junto o que estava na tela dele. Um
   * feriado cadastrado às 11h ia embora às 11h47, quando o líder seguinte —
   * que abrira a página antes, com a lista ainda vazia — salvava as metas do
   * setor dele e reescrevia o feriado como `[]`. Sem erro nenhum: o UPDATE
   * acontecia, só levava o valor velho de volta. Em agosto foram 18 dessas
   * escritas, de doze pessoas diferentes, na mesma linha.
   *
   * Com o retrato, só escrevemos a config quando a tela DIVERGE dele: quem
   * mexeu apenas em meta não encosta mais no calendário do mês.
   */
  const [configOriginal, setConfigOriginal] = useState<{
    feriados: string[]; quartis: QuartilConfig[]; contarDiaAtual: boolean;
  }>({ feriados: [], quartis: QUARTIS_PADRAO, contarDiaAtual: false });

  // Configs de Direto/Extra da empresa — a base do "quem pode ter meta indireta"
  const [diretoExtraConfigs, setDiretoExtraConfigs] = useState<DiretoExtraConfig[]>([]);

  // inputs controlados por referencia_id
  const [inputMetas, setInputMetas] = useState<Record<string, MetaInput>>({});
  // As linhas de meta do mês como vieram do banco — a aba Comissão lê daqui.
  const [metasDoMes, setMetasDoMes] = useState<MetaLinhaBruta[]>([]);
  // Divisões do setor: metas separadas dentro do mesmo setor (05/11/2026).
  const { divisoes: todasDivisoes } = useDivisoes();
  // Campos extras visíveis por seção (BP): padrão 0, "+" adiciona p/ todos
  const [extraCampos, setExtraCampos] = useState<Record<TipoMeta, number>>({ setor: 0, divisao: 0, equipe: 0, operador: 0 });

  // Meta em lote: quem está marcado e o formulário que vai para todos eles.
  const [selecionadosOp, setSelecionadosOp] = useState<string[]>([]);
  const [metaLote, setMetaLote] = useState<MetaInput>(emptyInput);

  /*
   * O percentual de H.O. mudou (card «Percentual de H.O.»): os campos em H.O.
   * são leitura do bruto, e o bruto é o que está gravado. Refazê-los a partir
   * dele mantém a tela coerente sem tocar no banco — e não marca linha como
   * alterada, porque o H.O. fica fora de `assinaturaDaLinha`.
   */
  const hoPercentual = useHoPercentual();
  const hoAnterior = useRef(hoPercentual);
  useEffect(() => {
    if (hoAnterior.current === hoPercentual) return;
    hoAnterior.current = hoPercentual;
    const refazer = (i: MetaInput): MetaInput => ({
      ...i,
      meta_ho: i.meta_valor ? fmtNum(parseBRL(i.meta_valor) * hoPercentual) : i.meta_ho,
      extras_ho: i.extras.map(e => (e ? fmtNum(parseBRL(e) * hoPercentual) : '')),
      meta_indireta_ho: i.meta_indireta ? fmtNum(parseBRL(i.meta_indireta) * hoPercentual) : i.meta_indireta_ho,
    });
    setInputMetas(atual => Object.fromEntries(Object.entries(atual).map(([k, v]) => [k, refazer(v)])));
    setMetaLote(atual => refazer(atual));
  }, [hoPercentual]);
  const [extrasLote, setExtrasLote] = useState(0);
  const [aplicandoLote, setAplicandoLote] = useState(false);

  // Quem tem meta GRAVADA no mês — só essas linhas mostram a lixeira.
  const [gravadas, setGravadas] = useState<Set<string>>(() => new Set());
  // A exclusão à espera da confirmação; `rotulo` completa «Excluir a meta …?».
  const [excluindo, setExcluindo] = useState<{ tipo: TipoMeta; ids: string[]; rotulo: string } | null>(null);
  const [excluindoAgora, setExcluindoAgora] = useState(false);

  function getInput(id: string): MetaInput { return inputMetas[id] ?? emptyInput(); }
  function setInput(id: string, patch: Partial<MetaInput>) {
    setInputMetas(prev => ({ ...prev, [id]: { ...(prev[id] ?? emptyInput()), ...patch } }));
  }

  // Conversão bidirecional Meta total ⇄ Meta H.O. (percentual configurado,
  // lido na hora do clique — sem closure presa ao valor antigo)
  function onChangeValor(id: string, v: string) {
    if (!isPP) { setInput(id, { meta_valor: v }); return; }
    const total = parseBRL(v);
    setInput(id, { meta_valor: v, meta_ho: fmtNum(total * getHoPercentual()) });
  }
  function onChangeHO(id: string, v: string) {
    const ho = parseBRL(v);
    setInput(id, { meta_ho: v, meta_valor: fmtNum(ho / getHoPercentual()) });
  }
  // Metas extras: na PaguePlay cada uma tem o par H.O., com a mesma conversão
  // bidirecional da meta principal. Quem vai ao banco é sempre o bruto.
  function onChangeExtra(id: string, idx: number, v: string) {
    const atual = getInput(id);
    const extras = [...atual.extras];
    extras[idx] = v;
    if (!isPP) { setInput(id, { extras }); return; }
    const extrasHO = [...(atual.extras_ho ?? [])];
    extrasHO[idx] = fmtNum(parseBRL(v) * getHoPercentual());
    setInput(id, { extras, extras_ho: extrasHO });
  }
  function onChangeExtraHO(id: string, idx: number, v: string) {
    const atual = getInput(id);
    const extrasHO = [...(atual.extras_ho ?? [])];
    extrasHO[idx] = v;
    const extras = [...atual.extras];
    extras[idx] = fmtNum(parseBRL(v) / getHoPercentual());
    setInput(id, { extras, extras_ho: extrasHO });
  }
  function onChangeProporcional(id: string, v: boolean) {
    setInput(id, { proporcional: v });
  }

  // ── Meta direta e indireta [PP] ──────────────────────────────────────────
  // Desligar limpa os dois campos: o banco recusa `ativa = true` com valor zero
  // (constraint `metas_indireta_coerente`), e deixar um valor órfão na tela faria
  // religar a opção ressuscitar um número que o líder já tinha descartado.
  function onChangeIndiretaAtiva(id: string, v: boolean) {
    setInput(id, v ? { indiretaAtiva: true }
                   : { indiretaAtiva: false, meta_indireta: "", meta_indireta_ho: "" });
  }
  function onChangeIndireta(id: string, v: string) {
    const total = parseBRL(v);
    setInput(id, { meta_indireta: v, meta_indireta_ho: fmtNum(total * getHoPercentual()) });
  }
  function onChangeIndiretaHO(id: string, v: string) {
    const ho = parseBRL(v);
    setInput(id, { meta_indireta_ho: v, meta_indireta: fmtNum(ho / getHoPercentual()) });
  }

  /**
   * Quem tem Direto/Extra ativo — a cascata usuário → equipe → setor.
   *
   * Uma consulta só de `direto_extra_config` e a resolução em memória pela
   * função que já existe (`resolverDiretoExtraAtivo`). A alternativa seria uma
   * chamada de `fn_direto_extra_ativo` por operador: com 40 pessoas no setor,
   * 40 idas ao servidor para desenhar uma caixa de seleção.
   */
  const comDiretoExtra = useMemo(() => {
    if (!isPP || !diretoExtraConfigs.length) return new Set<string>();
    const ativos = new Set<string>();
    for (const op of operadores) {
      const ativo = resolverDiretoExtraAtivo({
        userId: op.id,
        userSetorId: op.setor_id ?? setorSelecionado,
        userEquipeId: op.equipe_id,
        configs: diretoExtraConfigs,
      });
      if (ativo) ativos.add(op.id);
    }
    return ativos;
  }, [isPP, diretoExtraConfigs, operadores, setorSelecionado]);

  // Dias úteis derivados (seg–sex − feriados)
  const hojeISO = getTodayISO();
  const mesAtualVisivel = mes === hoje.getMonth() + 1 && ano === hoje.getFullYear();
  const totalDiasUteis  = useMemo(() => diasUteisDoMes(ano, mes, feriados), [ano, mes, feriados]);
  const diasTrabalhados = useMemo(
    () => (mesAtualVisivel
      ? diasUteisDecorridos(ano, mes, feriados, hojeISO, undefined, contarDiaAtual)
      : null),
    [ano, mes, feriados, hojeISO, mesAtualVisivel, contarDiaAtual],
  );

  // A régua do setor em tela: a exceção dele, se tiver; senão, a geral acima.
  // É a que as equipes de treinamento do setor usam.
  const reguaDoSetor = useMemo(
    () => diasUteisDoSetor(
      { data: { feriados, contar_dia_atual: contarDiaAtual }, porSetor: diasPorSetor },
      setorSelecionado || null,
    ),
    [feriados, contarDiaAtual, diasPorSetor, setorSelecionado],
  );
  const diasUteisDoSetorEmTela = useMemo(
    () => diasUteisDoMes(ano, mes, reguaDoSetor.feriados),
    [ano, mes, reguaDoSetor.feriados],
  );
  const mudouExcecaoDoSetor = useCallback((setorId: string, excecao: DiasUteisSetor | null) => {
    setDiasPorSetor(atual => {
      const novo = { ...atual };
      if (excecao) novo[setorId] = excecao; else delete novo[setorId];
      return novo;
    });
  }, []);

  // A tela diverge do que veio do banco? (ver `configOriginal`)
  const configAlterada = useMemo(() => {
    const chaveQuartis = (qs: QuartilConfig[]) =>
      ordenarQuartis(qs).map(q => `${q.quartil}:${q.min_pct}`).join("|");
    return contarDiaAtual !== configOriginal.contarDiaAtual
      || [...feriados].sort().join(",") !== [...configOriginal.feriados].sort().join(",")
      || chaveQuartis(quartis) !== chaveQuartis(configOriginal.quartis);
  }, [feriados, quartis, contarDiaAtual, configOriginal]);

  const fetchSetores = useCallback(async () => {
    if (!empresa?.id) return;
    setLoadingSetores(true);
    try {
      const { data, error } = await supabase.from("setores").select(COLUNAS_SETOR_COM_CIDADE)
        .eq("empresa_id", empresa.id).order("nome");
      if (error) throw error;
      const validos: Setor[] = ((data ?? []) as unknown as Setor[]).filter((s): s is Setor => typeof s?.id === "string" && s.id.length > 0);
      setSetores(validos);
      // O primeiro do SELETOR, e não da tabela: abrir num setor que o seletor
      // não oferece deixaria a tela presa nele.
      const primeiro = setoresDosFiltros(validos)[0];
      if (isAdmin) { if (!setorSelecionado && primeiro) setSetorSelecionado(primeiro.id); }
      else { if (liderSetorId) setSetorSelecionado(liderSetorId); }
    } catch (err: unknown) {
      toast.error("Erro ao carregar setores", { description: err instanceof Error ? err.message : String(err) });
    } finally { setLoadingSetores(false); }
  }, [empresa?.id, isAdmin, liderSetorId, setorSelecionado]);

  const fetchEquipes = useCallback(async () => {
    if (!setorSelecionado) return;
    setLoadingEquipes(true);
    try {
      const { data, error } = await supabase.from("equipes")
        .select("id, nome, setor_id, treinamento, treinamento_inicio")
        .eq("setor_id", setorSelecionado).order("nome");
      if (error) throw error;
      // `setor_id` nunca vem nulo aqui: a consulta filtra por ele.
      setEquipes((data ?? []).filter(e => typeof e?.id === "string" && e.id.length > 0) as Equipe[]);
    } catch (err: unknown) {
      toast.error("Erro ao carregar equipes", { description: err instanceof Error ? err.message : String(err) });
    } finally { setLoadingEquipes(false); }
  }, [setorSelecionado]);

  const fetchOperadores = useCallback(async () => {
    if (!setorSelecionado) return;
    setLoadingOperadores(true);
    try {
      // Mês fechado: quem estava neste setor NAQUELE mês, com o nome de lá
      // (01/10/2026). Sem retrato, cai na lista de hoje logo abaixo.
      const doMes = empresa?.id
        ? await operadoresDoRetrato(empresa.id, `${ano}-${String(mes).padStart(2, "0")}`, setorSelecionado)
        : null;
      if (doMes) { setOperadores(doMes); return; }
      const { data, error } = await supabase.from("perfis").select("id, nome, equipe_id, setor_id, situacao, ferias_ate")
        .eq("setor_id", setorSelecionado).in("perfil", ["operador", "elite"]).order("nome");
      if (error) throw error;
      const proprios = ((data ?? []) as unknown as Operador[])
        .filter((o): o is Operador => typeof o?.id === "string" && o.id.length > 0)
        .filter(emOperacao);
      setOperadores([...proprios, ...(await buscarClonadosNoSetor(proprios))]);
    } catch (err: unknown) {
      toast.error("Erro ao carregar operadores", { description: err instanceof Error ? err.message : String(err) });
    } finally { setLoadingOperadores(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setorSelecionado, empresa?.id, mes, ano]);

  /** Operadores de OUTRO setor clonados em alguma equipe deste setor. Entram na
   *  lista de metas junto dos próprios: a meta é por operador (a chave do
   *  upsert é tipo+referencia_id+empresa_id+mes+ano, sem setor), então salvar
   *  daqui ou do setor de origem escreve a mesma linha. */
  async function buscarClonadosNoSetor(proprios: Operador[]): Promise<Operador[]> {
    if (!empresa?.id || !setorSelecionado) return [];
    // As duas leituras não dependem uma da outra: vão juntas.
    const [{ data: eqs }, clones] = await Promise.all([
      supabase.from("equipes").select("id").eq("setor_id", setorSelecionado),
      listarClonesEquipes(empresa.id),  // null = migration pendente
    ]);
    const eqIds = new Set(((eqs ?? []) as { id: string }[]).map(e => e.id));
    if (!eqIds.size) return [];
    if (!clones?.length) return [];

    // operador → equipe DESTE setor em que ele é clone (para o filtro de equipe)
    const equipeAqui = new Map<string, string>();
    for (const c of clones) {
      if (eqIds.has(c.equipe_id) && !equipeAqui.has(c.operador_id)) equipeAqui.set(c.operador_id, c.equipe_id);
    }
    const jaNaLista = new Set(proprios.map(o => o.id));
    const faltando = [...equipeAqui.keys()].filter(id => !jaNaLista.has(id));
    if (!faltando.length) return [];

    const { data: perfisClonados } = await supabase.from("perfis")
      .select("id, nome, setor_id, equipe_id, situacao, ferias_ate").in("id", faltando)
      .in("perfil", ["operador", "elite"]).order("nome");
    const linhas = ((perfisClonados ?? []) as unknown as { id: string; nome: string; setor_id: string | null; equipe_id: string | null; situacao?: string | null; ferias_ate?: string | null }[])
      .filter(emOperacao);
    if (!linhas.length) return [];

    // Nome do setor de origem para a etiqueta (o líder pode não ter esse setor carregado)
    const origemIds = [...new Set(linhas.map(l => l.setor_id).filter((s): s is string => !!s))];
    const { data: setoresOrigem } = await supabase.from("setores").select("id, nome").in("id", origemIds);
    const nomeOrigem = new Map(((setoresOrigem ?? []) as { id: string; nome: string }[]).map(s => [s.id, s.nome]));

    return linhas.map(l => ({
      id: l.id,
      nome: l.nome,
      equipe_id: equipeAqui.get(l.id) ?? null,
      equipeOrigemId: l.equipe_id ?? null,
      setor_id: l.setor_id,
      clonadoDe: (l.setor_id && nomeOrigem.get(l.setor_id)) || "outro setor",
    }));
  }

  const fetchMetas = useCallback(async () => {
    if (!empresa?.id) return;
    setLoadingMetas(true);
    try {
      const { data, error } = await supabase.from("metas").select("*")
        .eq("empresa_id", empresa.id).eq("mes", mes).eq("ano", ano);
      if (error) throw error;
      const loaded: Meta[] = (data ?? []) as Meta[];
      setMetasDoMes(loaded as unknown as MetaLinhaBruta[]);
      const newInputs: Record<string, MetaInput> = {};
      const maxExtras: Record<TipoMeta, number> = { setor: 0, divisao: 0, equipe: 0, operador: 0 };
      for (const m of loaded) {
        if (!m?.referencia_id) continue;
        const v = Number(m.meta_valor) || 0;
        const extras = (Array.isArray(m.metas_extras) ? m.metas_extras : [])
          .map(e => Number(e) || 0).filter(e => e > 0);
        const ind = Number(m.meta_indireta_valor) || 0;
        newInputs[m.referencia_id] = {
          meta_valor: fmtNum(v),
          meta_ho:    fmtNum(v * getHoPercentual()),
          extras:     extras.map(fmtNum),
          extras_ho:  extras.map(e => fmtNum(e * getHoPercentual())),
          proporcional: m.meta_proporcional === true,
          // `ativa && valor > 0` e não só a flag: a constraint do banco garante
          // o par, mas uma linha gravada antes da migration vem com a coluna no
          // default e a leitura tem de sobreviver a isso.
          indiretaAtiva:    m.meta_indireta_ativa === true && ind > 0,
          meta_indireta:    fmtNum(ind),
          meta_indireta_ho: fmtNum(ind * getHoPercentual()),
        };
        if (m.tipo && extras.length > maxExtras[m.tipo]) maxExtras[m.tipo] = extras.length;
      }
      setInputMetas(newInputs);
      setGravadas(new Set(Object.keys(newInputs)));
      setExtraCampos(maxExtras);
      /*
       * A semente das assinaturas: o que o banco acabou de devolver JÁ está
       * gravado. Sem isto, o primeiro blur em cada linha regravaria as metas
       * do mês inteiro sem ninguém ter mudado nada — e trocar de mês
       * carregaria o mês novo e o reescreveria em seguida.
       */
      const semente: Record<string, string> = {};
      for (const id of Object.keys(newInputs)) {
        semente[id] = assinaturaDaLinha(newInputs[id]);
      }
      assinaturasSalvas.current = semente;
      setEstadoLinhas({});
    } catch (err: unknown) {
      toast.error("Erro ao carregar metas", { description: err instanceof Error ? err.message : String(err) });
    } finally { setLoadingMetas(false); }
  }, [empresa?.id, mes, ano]);

  // Config mensal (feriados + quartis) — PP
  const fetchConfig = useCallback(async () => {
    if (!empresa?.id || !temConfigMes) { setConfigCarregada(true); return; }
    const { data, dbAtiva, porSetor, porSetorAtiva, porPessoa, porPessoaAtiva } = await getMetasConfig(empresa.id, mes, ano);
    const doBanco = {
      feriados:       data?.feriados ?? [],
      quartis:        data?.quartis ?? QUARTIS_PADRAO,
      contarDiaAtual: data?.contar_dia_atual === true,
    };
    setConfigDbAtiva(dbAtiva);
    setDiasPorSetor(porSetor ?? {});
    setDiasPorSetorAtiva(porSetorAtiva);
    setDiasPorPessoa(porPessoa ?? {});
    setDiasPorPessoaAtiva(porPessoaAtiva === true);
    setConfigLida(`${empresa.id}|${mes}|${ano}`);
    setVersaoConfig(v => v + 1);
    setFeriados(doBanco.feriados);
    setQuartis(doBanco.quartis);
    setContarDiaAtual(doBanco.contarDiaAtual);
    setConfigOriginal(doBanco);
    setConfigCarregada(true);
  }, [empresa?.id, temConfigMes, mes, ano]);

  // Trava de meta por setor (Fase 1 de validação) ─────────────────────────────
  const [validacao, setValidacao] = useState<MetaValidacaoStatus | null>(null);
  const [validandoAcao, setValidandoAcao] = useState(false);
  const [mostrarReabrir, setMostrarReabrir] = useState(false);
  const [motivoReabrir, setMotivoReabrir] = useState("");

  const fetchValidacao = useCallback(async () => {
    if (!empresa?.id || !setorSelecionado) { setValidacao(null); return; }
    setValidacao(await getMetaValidacaoStatus(empresa.id, setorSelecionado, mes, ano));
  }, [empresa?.id, setorSelecionado, mes, ano]);

  const metaValidada = validacao?.status === "validado";
  /*
   * Mês fechado (01/10/2026): metas, dias úteis e comissão de um mês já
   * fechado são só leitura — a mesma régua do cadeado de acordos, com a mesma
   * saída (só o super admin, desde 29/10). O banco recusa do mesmo
   * jeito (20261001130000); aqui é para a tela não oferecer o que não grava.
   */
  const fechamento = useFechamentoMes(`${ano}-${String(mes).padStart(2, "0")}`);
  const metaTravada = metaValidada || fechamento.bloqueado;

  async function handleValidarMeta() {
    if (!empresa?.id || !setorSelecionado) return;
    setValidandoAcao(true);
    const { ok, erro } = await validarMetaSetor(empresa.id, setorSelecionado, mes, ano);
    setValidandoAcao(false);
    if (!ok) {
      toast.error(
        erro === "sem_metas_para_validar"
          ? "Preencha ao menos uma meta deste setor antes de validar."
          : "Sem permissão para validar esta meta.",
      );
      return;
    }
    toast.success("Meta do setor validada — só um admin pode reabrir para editar.");
    await fetchValidacao();
  }

  async function handleReabrirMeta() {
    if (!podeExcluirMetas && !podeExcluirDiasUteis) return;
    if (!empresa?.id || !setorSelecionado) return;
    if (!motivoReabrir.trim()) { toast.warning("Informe o motivo da reabertura."); return; }
    setValidandoAcao(true);
    const { ok, erro } = await reabrirMetaSetor(empresa.id, setorSelecionado, mes, ano, motivoReabrir.trim());
    setValidandoAcao(false);
    if (!ok) {
      toast.error(erro === "motivo_obrigatorio" ? "Informe o motivo da reabertura." : "Sem permissão para reabrir.");
      return;
    }
    toast.success("Meta do setor reaberta para edição.");
    setMostrarReabrir(false);
    setMotivoReabrir("");
    await fetchValidacao();
  }

  // Seleção é do setor e do mês em tela: trocar qualquer um dos dois a desfaz.
  useEffect(() => {
    setSelecionadosOp([]);
    setMetaLote(emptyInput());
    setExtrasLote(0);
  }, [setorSelecionado, mes, ano]);

  useEffect(() => { fetchSetores(); }, [fetchSetores]);
  useEffect(() => { fetchEquipes(); }, [fetchEquipes]);
  useEffect(() => { fetchOperadores(); }, [fetchOperadores]);
  // Configs de Direto/Extra: uma vez por empresa, não por setor. A cascata
  // resolve setor, equipe e usuário a partir da mesma lista.
  useEffect(() => {
    if (!isPP || !empresa?.id) { setDiretoExtraConfigs([]); return; }
    let cancelado = false;
    void fetchDiretoExtraConfigs(empresa.id).then(cfgs => {
      if (!cancelado) setDiretoExtraConfigs(cfgs);
    });
    return () => { cancelado = true; };
  }, [isPP, empresa?.id]);
  useEffect(() => { fetchMetas(); }, [fetchMetas]);
  useEffect(() => { void fetchConfig(); }, [fetchConfig]);
  useEffect(() => { void fetchValidacao(); }, [fetchValidacao]);

  // Equipes de treinamento: data de início salva na hora (equipes.treinamento_inicio)
  const [salvandoTreino, setSalvandoTreino] = useState<string | null>(null);
  async function setTreinamentoInicio(equipeId: string, dataISO: string) {
    const valor = dataISO || null;
    setEquipes(prev => prev.map(e => e.id === equipeId ? { ...e, treinamento_inicio: valor } : e));
    setSalvandoTreino(equipeId);
    try {
      const { error } = await supabase.from("equipes").update({ treinamento_inicio: valor }).eq("id", equipeId);
      if (error) throw error;
    } catch (err: unknown) {
      toast.error("Erro ao salvar início do treinamento", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setSalvandoTreino(null);
    }
  }
  const equipesTreinamento = equipes.filter(e => e.treinamento);

  // ── Salvamento automático ─────────────────────────────────────────────────
  //
  // Duas frentes independentes, como sempre foram: a META (tabela `metas`,
  // policy `metas_editar`) e a CONFIG DO MÊS (tabela `metas_config_mes`, policy
  // `metas_editar_dias_uteis`). O que mudou é o gatilho — antes um botão para
  // as duas, agora cada uma no momento em que a pessoa termina de mexer nela.

  /**
   * O payload de UMA linha.
   *
   * `input` chega por parâmetro, e não de `getInput`, porque as caixas de
   * seleção chamam isto no mesmo `onChange` que muda o estado: ler o estado
   * aqui gravaria o valor anterior da caixa.
   */
  const montarPayload = useCallback((
    tipo: TipoMeta, referenciaId: string, input: MetaInput,
  ): Omit<Meta, "id"> | null => {
    if (!empresa?.id) return null;
    return {
      tipo,
      referencia_id: referenciaId,
      empresa_id: empresa.id,
      meta_valor: parseBRL(input.meta_valor),
      meta_acordos: 0,
      meta_proporcional: input.proporcional,
      // Metas extras (2ª, 3ª…), nas duas empresas desde a comissão por meta: só
      // as preenchidas contam; em branco é ignorado.
      metas_extras: input.extras.map(parseBRL).filter(v => v > 0),
      // Meta indireta [PP]: só para OPERADOR com Direto/Extra ativo. As duas
      // chaves só viajam quando a opção é oferecida — `fn_metas_upsert` só
      // sobrescreve as colunas quando elas vêm no payload, então a tela da
      // BookPlay (que nunca as manda) não zera ninguém.
      ...(isPP && tipo === "operador" && comDiretoExtra.has(referenciaId) ? {
        meta_indireta_ativa: input.indiretaAtiva,
        meta_indireta_valor: parseBRL(input.meta_indireta),
      } : {}),
      mes,
      ano,
    };
  }, [empresa?.id, isPP, comDiretoExtra, mes, ano]);

  /**
   * Grava UMA linha, se ela mudou.
   *
   * A linha é a unidade e não o campo: meta e meta H.O. são o mesmo número em
   * duas leituras, e as extras da BookPlay viajam no mesmo `upsert`.
   *
   * Silencioso no caminho feliz — o selo verde ao lado do nome é a confirmação.
   * O `toast` fica para o que a pessoa precisa saber: recusa da RLS, setor
   * validado, erro de rede.
   */
  const salvarLinha = useCallback(async (
    tipo: TipoMeta, referenciaId: string, patch?: Partial<MetaInput>,
  ) => {
    if (!empresa?.id || !podeGerenciarMetas || metaTravada) return;

    const input = { ...(inputMetas[referenciaId] ?? emptyInput()), ...(patch ?? {}) };
    const payload = montarPayload(tipo, referenciaId, input);
    if (!payload) return;

    const assinatura = assinaturaDaLinha(input);
    // Passar o cursor sem digitar não escreve nada.
    if (assinaturasSalvas.current[referenciaId] === assinatura) return;

    /*
     * Linha em branco continua não virando linha no banco — é o comportamento
     * do botão que saiu. Apagar o valor de quem já tem meta NÃO apaga a meta:
     * para tirar a meta de alguém existe a lixeira da linha, e um campo
     * limpo por engano não pode zerar a meta do mês de ninguém.
     */
    const vazia = payload.meta_valor <= 0 && !(Number(payload.meta_indireta_valor) > 0);
    if (vazia) return;

    setEstadoLinhas(e => ({ ...e, [referenciaId]: "salvando" }));

    try {
      const { salvos, bloqueados, error } = await upsertMetas([payload]);
      if (error) throw new Error(error);

      if (bloqueados.length > 0) {
        setEstadoLinhas(e => ({ ...e, [referenciaId]: "erro" }));
        toast.warning("Meta não salva — setor já validado.", {
          description: "Peça a um admin para reabrir antes de editar.",
        });
        return;
      }

      assinaturasSalvas.current[referenciaId] = assinatura;
      setGravadas(g => new Set(g).add(referenciaId));
      setEstadoLinhas(e => ({ ...e, [referenciaId]: "salvo" }));
      // O selo some sozinho: ele confirma, não fica de enfeite.
      window.setTimeout(() => {
        setEstadoLinhas(e => {
          // Só apaga o próprio «salvo»: a linha pode ter sido editada de novo
          // nesses 2,5 s e já estar em «salvando».
          if (e[referenciaId] !== "salvo") return e;
          const resto = { ...e };
          delete resto[referenciaId];
          return resto;
        });
      }, 2500);

      /*
       * O aviso «esteve de férias» morre aqui, e é o único lugar onde isso
       * pode acontecer: ele existe para quem está digitando a meta, e a meta
       * acabou de ser digitada.
       *
       * Best-effort: falhar aqui não pode desfazer o salvamento, que é o que a
       * pessoa pediu. O pior caso é o aviso aparecer de novo.
       */
      if (salvos > 0 && tipo === "operador") {
        const op = operadores.find(o => o.id === referenciaId);
        if (op?.ferias_ate) {
          try {
            await limparAvisoDeFerias([referenciaId]);
            setOperadores(atual => atual.map(o =>
              o.id === referenciaId ? { ...o, ferias_ate: null } : o));
          } catch { /* o aviso reaparece na próxima abertura, e só */ }
        }
      }
    } catch (err: unknown) {
      setEstadoLinhas(e => ({ ...e, [referenciaId]: "erro" }));
      toast.error("Erro ao salvar a meta", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  }, [
    empresa?.id, podeGerenciarMetas, metaTravada, inputMetas, montarPayload,
    operadores,
  ]);

  // ── Meta em lote ──────────────────────────────────────────────────────────
  // Os mesmos pares de conversão das linhas, sobre o formulário do lote.
  function mudarLote(patch: Partial<MetaInput>) {
    setMetaLote(atual => ({ ...atual, ...patch }));
  }
  function loteValor(v: string) {
    mudarLote(isPP ? { meta_valor: v, meta_ho: fmtNum(parseBRL(v) * getHoPercentual()) } : { meta_valor: v });
  }
  function loteHO(v: string) {
    mudarLote({ meta_ho: v, meta_valor: fmtNum(parseBRL(v) / getHoPercentual()) });
  }
  function loteExtra(idx: number, v: string) {
    setMetaLote(atual => {
      const extras = [...atual.extras];
      extras[idx] = v;
      if (!isPP) return { ...atual, extras };
      const extrasHO = [...atual.extras_ho];
      extrasHO[idx] = fmtNum(parseBRL(v) * getHoPercentual());
      return { ...atual, extras, extras_ho: extrasHO };
    });
  }
  function loteExtraHO(idx: number, v: string) {
    setMetaLote(atual => {
      const extrasHO = [...atual.extras_ho];
      extrasHO[idx] = v;
      const extras = [...atual.extras];
      extras[idx] = fmtNum(parseBRL(v) / getHoPercentual());
      return { ...atual, extras, extras_ho: extrasHO };
    });
  }

  /**
   * Grava o formulário do lote em todos os selecionados, num `upsert` só.
   *
   * Cada linha recebe a mesma gravação que receberia se a meta fosse digitada
   * nela: meta, extras e proporcional substituídos; a meta indireta só para quem
   * tem Direto/Extra (`montarPayload` decide). Quem o banco recusa por setor
   * validado fica marcado com erro, como na linha.
   */
  const aplicarLote = useCallback(async () => {
    if (!empresa?.id || !podeGerenciarMetas || metaTravada) return;
    const ids = selecionadosOp.filter(id => operadores.some(o => o.id === id));
    if (ids.length === 0) return;
    if (parseBRL(metaLote.meta_valor) <= 0) {
      toast.warning("Preencha a meta antes de confirmar.");
      return;
    }

    const extrasPreenchidas = metaLote.extras.map(parseBRL).filter(v => v > 0);
    const linhaDe = (id: string): MetaInput => {
      const indireta = comDiretoExtra.has(id) && metaLote.indiretaAtiva;
      return {
        meta_valor: fmtNum(parseBRL(metaLote.meta_valor)),
        meta_ho: fmtNum(parseBRL(metaLote.meta_valor) * getHoPercentual()),
        extras: extrasPreenchidas.map(fmtNum),
        extras_ho: extrasPreenchidas.map(v => fmtNum(v * getHoPercentual())),
        proporcional: metaLote.proporcional,
        indiretaAtiva: indireta,
        meta_indireta: indireta ? metaLote.meta_indireta : "",
        meta_indireta_ho: indireta ? metaLote.meta_indireta_ho : "",
      };
    };
    const payloads = ids
      .map(id => montarPayload("operador", id, linhaDe(id)))
      .filter((p): p is NonNullable<typeof p> => p !== null);

    setAplicandoLote(true);
    setEstadoLinhas(e => ({ ...e, ...Object.fromEntries(ids.map(id => [id, "salvando" as EstadoLinha])) }));
    try {
      const { bloqueados, error } = await upsertMetas(payloads);
      if (error) throw new Error(error);

      const recusados = new Set(bloqueados.map(b => b.referencia_id));
      const gravados = ids.filter(id => !recusados.has(id));

      setInputMetas(prev => ({ ...prev, ...Object.fromEntries(gravados.map(id => [id, linhaDe(id)])) }));
      for (const id of gravados) assinaturasSalvas.current[id] = assinaturaDaLinha(linhaDe(id));
      setGravadas(g => new Set([...g, ...gravados]));
      setEstadoLinhas(e => ({
        ...e,
        ...Object.fromEntries(ids.map(id => [id, (recusados.has(id) ? "erro" : "salvo") as EstadoLinha])),
      }));
      window.setTimeout(() => {
        setEstadoLinhas(e => {
          const resto = { ...e };
          for (const id of gravados) if (resto[id] === "salvo") delete resto[id];
          return resto;
        });
      }, 2500);
      setExtraCampos(p => ({ ...p, operador: Math.max(p.operador, extrasPreenchidas.length) }));

      if (recusados.size > 0) {
        toast.warning(`${recusados.size} meta(s) não salva(s) — setor já validado.`, {
          description: "Peça a um admin para reabrir antes de editar.",
        });
      }
      if (gravados.length > 0) {
        toast.success(`Meta aplicada a ${gravados.length} ${gravados.length === 1 ? "operador" : "operadores"}.`);
        setSelecionadosOp([]);
        setMetaLote(emptyInput());
        setExtrasLote(0);
      }

      // O aviso «esteve de férias» sai de quem acabou de receber a meta.
      const deFerias = gravados.filter(id => operadores.find(o => o.id === id)?.ferias_ate);
      if (deFerias.length > 0) {
        try {
          await limparAvisoDeFerias(deFerias);
          setOperadores(atual => atual.map(o => (deFerias.includes(o.id) ? { ...o, ferias_ate: null } : o)));
        } catch { /* o aviso reaparece na próxima abertura, e só */ }
      }
    } catch (err: unknown) {
      setEstadoLinhas(e => ({ ...e, ...Object.fromEntries(ids.map(id => [id, "erro" as EstadoLinha])) }));
      toast.error("Erro ao aplicar a meta em lote", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setAplicandoLote(false);
    }
  }, [
    empresa?.id, podeGerenciarMetas, metaTravada, selecionadosOp, operadores, metaLote,
    comDiretoExtra, montarPayload,
  ]);

  /**
   * Exclui a meta do mês das linhas pedidas, depois da confirmação.
   *
   * A tela só limpa o que o banco devolveu como excluído: a RLS recusa em
   * silêncio (sem `metas_excluir` ou setor validado), e limpar tudo mostraria
   * como apagada uma meta que continua valendo.
   */
  const confirmarExclusao = useCallback(async () => {
    if (!excluindo || !empresa?.id || !podeExcluirMetas || metaTravada) return;
    const { tipo, ids } = excluindo;

    setExcluindoAgora(true);
    const { excluidas, error } = await excluirMetas({ empresaId: empresa.id, mes, ano, tipo, referenciaIds: ids });
    setExcluindoAgora(false);
    setExcluindo(null);

    if (error) {
      toast.error("Erro ao excluir a meta", { description: error });
      return;
    }

    const saiu = new Set(excluidas);
    if (saiu.size > 0) {
      setInputMetas(prev => {
        const resto = { ...prev };
        for (const id of saiu) delete resto[id];
        return resto;
      });
      for (const id of saiu) delete assinaturasSalvas.current[id];
      setGravadas(g => new Set([...g].filter(id => !saiu.has(id))));
      setMetasDoMes(prev => prev.filter(m => !(m.tipo === tipo && m.referencia_id && saiu.has(m.referencia_id))));
      setEstadoLinhas(e => {
        const resto = { ...e };
        for (const id of saiu) delete resto[id];
        return resto;
      });
      setSelecionadosOp(sel => sel.filter(id => !saiu.has(id)));
      toast.success(saiu.size === 1 ? "Meta excluída." : `${saiu.size} metas excluídas.`);
    }

    const recusadas = ids.length - saiu.size;
    if (recusadas > 0) {
      toast.warning(recusadas === 1 ? "Uma meta não foi excluída." : `${recusadas} metas não foram excluídas.`, {
        description: "Seu cargo não pode excluir metas, o setor está validado ou a meta já tinha sido apagada.",
      });
    }
  }, [excluindo, empresa?.id, podeExcluirMetas, metaTravada, mes, ano]);

  /**
   * Grava os dias úteis, feriados e quartis do mês.
   *
   * Separada da meta de propósito: outra tabela, outra permissão, outra policy.
   * Uma meta que o banco recusou não pode levar junto o feriado que a pessoa
   * acabou de cadastrar.
   */
  const salvarConfigMes = useCallback(async () => {
    if (!empresa?.id || !perfil?.id) return;
    if (fechamento.impedir("alterar dias úteis e quartis deste mês")) return;
    if (!(temConfigMes && configDbAtiva && configAlterada && podeEditarConfigGeral)) return;

    setSalvandoTudo(true);
    const { error } = await upsertMetasConfig({
      empresaId: empresa.id, mes, ano,
      feriados, quartis, contarDiaAtual, atualizadoPor: perfil.id,
    });
    setSalvandoTudo(false);

    if (error) {
      toast.error("Erro ao salvar os dias úteis do mês", { description: error });
      return;
    }
    // O novo retrato: daqui para a frente, salvar meta não reescreve isto.
    setConfigOriginal({ feriados, quartis, contarDiaAtual });
  }, [
    empresa?.id, perfil?.id, temConfigMes, configDbAtiva, configAlterada,
    podeEditarConfigGeral, mes, ano, feriados, quartis, contarDiaAtual, fechamento,
  ]);

  /*
   * O calendário do mês não tem «perder o foco».
   *
   * Adicionar um feriado, arrastar um quartil e marcar «contar o dia de hoje»
   * são cliques, não campos — então o gatilho é o silêncio: 800 ms depois da
   * última mexida. Sem a espera, arrastar um quartil de 25 para 30 mandaria
   * uma escrita por pixel.
   */
  useEffect(() => {
    if (!configAlterada) return;
    const t = window.setTimeout(() => { void salvarConfigMes(); }, 800);
    return () => window.clearTimeout(t);
  }, [configAlterada, salvarConfigMes]);

  const setorNome = setores.find(s => s.id === setorSelecionado)?.nome ?? "";
  const cidadeDoSetorEmTela = setores.find(s => s.id === setorSelecionado)?.cidade?.nome ?? null;
  // Férias para vários setores de uma vez: só a gestão (02/12/2026, ticket 21).
  const outrosSetoresParaFerias = useMemo(
    () => ehGestao
      ? setoresDosFiltros(setores)
        .filter(s => s.id !== setorSelecionado && s.ativo !== false)
        .map(s => ({ id: s.id, nome: s.nome, cidade: s.cidade?.nome ?? null }))
      : [],
    [ehGestao, setores, setorSelecionado],
  );
  const divisoesDoSetorAtual = useMemo(
    () => divisoesDoSetor(todasDivisoes, setorSelecionado),
    [todasDivisoes, setorSelecionado],
  );

  // O cartão do setor só nasce da leitura do mês em tela (ver `configLida`).
  const podeCartaoDoSetor = temConfigMes && configDbAtiva && configCarregada && diasPorSetorAtiva
    && !!setorSelecionado && !!empresa?.id && !!perfil?.id && configLida === `${empresa?.id}|${mes}|${ano}`;
  // Quem não é da gestão vê o do setor no lugar do geral (ver `ehGestao`).
  const setorNoLugarDaGeral = !ehGestao && podeCartaoDoSetor;
  const cartaoDiasDoSetor = (automatico: boolean) => (
    <CardDiasUteisSetor
      key={`${setorSelecionado}|${versaoConfig}|${automatico}`}
      empresaId={empresa?.id ?? ""}
      perfilId={perfil?.id ?? ""}
      setorId={setorSelecionado}
      setorNome={setorNome}
      mes={mes}
      ano={ano}
      geral={{ feriados, contarDiaAtual }}
      excecao={diasPorSetor[setorSelecionado] ?? null}
      onExcecao={mudouExcecaoDoSetor}
      podeEditar={podeEditarDiasUteis && !fechamento.bloqueado}
      podeExcluir={podeExcluirDiasUteis && !fechamento.bloqueado}
      impedir={fechamento.impedir}
      automatico={automatico}
      outrosSetores={outrosSetoresParaFerias}
      cidadeDoSetor={cidadeDoSetorEmTela}
      excecoes={diasPorSetor}
    />
  );

  /*
   * Os operadores do setor para a aba Comissão, com a ORIGEM de cada um.
   *
   * O clone aparece sob a equipe deste setor em que foi clonado, mas a comissão
   * é calculada pelo usuário original: setor e equipe de origem.
   */
  const operadoresComissao = useMemo(() => operadores
    .filter(op => typeof op?.id === "string" && op.id.length > 0)
    .map(op => ({
      id: op.id,
      nome: op.nome,
      setorOrigemId: op.setor_id ?? null,
      equipeOrigemId: op.clonadoDe ? (op.equipeOrigemId ?? null) : op.equipe_id,
      equipeAquiId: op.equipe_id,
      clonadoDe: op.clonadoDe ?? null,
    })), [operadores]);
  /** Alguma linha ainda no ar? É o que o rodapé anuncia. */
  const gravando = salvandoTudo
    || Object.values(estadoLinhas).some(e => e === "salvando");
  // ── Dias úteis da pessoa (meta proporcional, 09/11/2026) ──────────────────
  // A régua do setor DE ORIGEM da pessoa: é dela que os dias personalizados
  // partem. Desde 11/12/2026 a pessoa também põe os dias de férias do setor
  // no fim do mês (dezembro); feriado do setor continua fora.
  const mesChave = `${ano}-${String(mes).padStart(2, "0")}`;
  const feriadosDoSetorDe = (op: Operador) => diasUteisDoSetor(
    { data: { feriados, contar_dia_atual: contarDiaAtual }, porSetor: diasPorSetor },
    op.setor_id ?? (setorSelecionado || null),
  ).feriados;
  const podeEditarDiasDaPessoa = podeGerenciarMetas && !metaTravada && diasPorPessoaAtiva;

  async function salvarDiasDaPessoa(op: Operador, dias: string[] | null): Promise<boolean> {
    if (!empresa?.id || !perfil?.id) return false;
    if (dias === null) {
      if (!diasPorPessoa[op.id]) return true;
      const { excluiu, error } = await removerDiasUteisPessoa({ perfilId: op.id, mes, ano });
      if (error || !excluiu) {
        toast.error("Não foi possível voltar aos dias do setor", { description: error ?? "Sem permissão para editar metas." });
        return false;
      }
      setDiasPorPessoa(atual => { const n = { ...atual }; delete n[op.id]; return n; });
      toast.success(`${op.nome} volta a seguir os dias úteis do setor.`);
      return true;
    }
    const { error } = await upsertDiasUteisPessoa({
      empresaId: empresa.id, perfilId: op.id, mes, ano, dias, atualizadoPor: perfil.id,
    });
    if (error) {
      toast.error("Não foi possível gravar os dias úteis", { description: error });
      return false;
    }
    setDiasPorPessoa(atual => ({ ...atual, [op.id]: { mes: mesChave, dias } }));
    toast.success(`Dias úteis de ${op.nome}: ${dias.length} no mês.`);
    return true;
  }

  /** Marcar a proporcional abre a escolha dos dias; desmarcar volta ao setor. */
  function aoMudarProporcionalDoOperador(op: Operador, v: boolean) {
    onChangeProporcional(op.id, v);
    if (!diasPorPessoaAtiva) return;
    if (v && podeEditarDiasDaPessoa) setEditandoDias(op);
    if (!v && diasPorPessoa[op.id]) void salvarDiasDaPessoa(op, null);
  }

  function diasUteisDaLinha(op: Operador) {
    if (!diasPorPessoaAtiva) return undefined;
    const proprio = diasPorPessoa[op.id];
    return {
      personalizado: !!proprio,
      rotulo: proprio ? `${proprio.dias.length} dias (personalizado)` : "Segue o setor",
      onAbrir: () => setEditandoDias(op),
    };
  }

  const operadoresVisiveis = operadores
    .filter(op => typeof op?.id === "string" && op.id.length > 0)
    .filter(op => !equipeFiltroOp || op.equipe_id === equipeFiltroOp);
  const podeLote = podeGerenciarMetas && !metaTravada;
  const podeExcluirLinha = (id: string) => podeExcluirMetas && !metaTravada && gravadas.has(id);
  const selecionadosComMeta = selecionadosOp.filter(id => podeExcluirLinha(id));
  const marcados = new Set(selecionadosOp);
  const todosVisiveisMarcados = operadoresVisiveis.length > 0 && operadoresVisiveis.every(op => marcados.has(op.id));
  const loteComIndireta = selecionadosOp.some(id => comDiretoExtra.has(id));
  function marcarOperador(id: string, v: boolean) {
    setSelecionadosOp(atual => (v ? [...new Set([...atual, id])] : atual.filter(x => x !== id)));
  }
  function marcarVisiveis(v: boolean) {
    const ids = operadoresVisiveis.map(op => op.id);
    setSelecionadosOp(atual => (v ? [...new Set([...atual, ...ids])] : atual.filter(x => !ids.includes(x))));
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm"
            className="mb-2 h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground -ml-1"
            onClick={voltar}>
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar
          </Button>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" /> Configurar Metas
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Defina metas mensais por setor, equipe e operador.
          </p>
        </div>
        <MonthNavigator mes={mes} ano={ano} onChange={(m, a) => { setMes(m); setAno(a); }} />
      </div>

      <Separator />

      {/* Seletor de setor (admin) — acima das abas: vale para Metas e para Comissão */}
      {isAdmin && (
        <div className="flex items-center gap-3">
          <Label className="text-sm font-medium shrink-0 flex items-center gap-1.5">
            <Building2 className="h-4 w-4 text-muted-foreground" /> Setor
          </Label>
          {loadingSetores ? <Skeleton className="h-9 w-56" /> : (
            <Select value={setorSelecionado} onValueChange={setSetorSelecionado}>
              <SelectTrigger className="w-56 h-9"><SelectValue placeholder="Selecione um setor" /></SelectTrigger>
              <SelectContent>
                {/* Sem setor de sistema, e sem inativo do mês corrente em diante —
                    `lib/setoresDosFiltros`. */}
                {setoresDosFiltros(setores, { mes: `${ano}-${String(mes).padStart(2, "0")}` })
                  .filter(s => typeof s?.id === "string" && s.id.length > 0).map(s => (
                  <SelectItem key={s.id} value={s.id}>{String(s.nome ?? "")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      <Tabs value={abaMetas} onValueChange={setAbaMetas} className="space-y-6">
        {podeVerComissao && (
          <TabsList>
            <TabsTrigger value="metas">Metas</TabsTrigger>
            <TabsTrigger value="comissao">Comissão</TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="metas" className="mt-0 space-y-6">
      {isPP && (
        <CardPercentualHO
          mes={`${ano}-${String(mes).padStart(2, '0')}`}
          podeEditar={podeGerenciarMetas}
        />
      )}
      {/* ── Config do mês (PP + BookPlay): dias úteis + feriados + quartis ──
          A gestão vê a geral; os outros, o cartão do setor no lugar dela. */}
      {temConfigMes && configDbAtiva && configCarregada && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {setorNoLugarDaGeral ? cartaoDiasDoSetor(true) : (
            <CardDiasUteisGeral
              mes={mes}
              ano={ano}
              feriados={feriados}
              onFeriados={setFeriados}
              contarDiaAtual={contarDiaAtual}
              onContarDiaAtual={setContarDiaAtual}
              totalDiasUteis={totalDiasUteis}
              diasTrabalhados={diasTrabalhados}
              podeEditar={podeEditarConfigGeral}
              className="h-full"
            />
          )}
          <CardQuartis
            quartis={quartis}
            onChange={setQuartis}
            podeEditar={podeEditarConfigGeral}
            daGestao={!ehGestao}
            className="h-full"
          />
        </div>
      )}

      {!setorSelecionado && !loadingSetores && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            {isAdmin ? "Selecione um setor para configurar as metas." : "Você não está associado a nenhum setor."}
          </CardContent>
        </Card>
      )}

      {setorSelecionado && (
        <>
          {/* Dias úteis próprios do setor — a exceção à configuração geral.
              Só a gestão o vê aqui; os outros já o têm no lugar do geral. */}
          {podeCartaoDoSetor && !setorNoLugarDaGeral && cartaoDiasDoSetor(false)}

          {/* Equipes de treinamento — data de início + dias úteis reduzidos */}
          {equipesTreinamento.length > 0 && (
            <CardEquipesTreinamento
              equipes={equipesTreinamento}
              mes={mes}
              ano={ano}
              feriados={reguaDoSetor.feriados}
              diasUteisDoMesCheio={diasUteisDoSetorEmTela}
              onInicio={(id, data) => void setTreinamentoInicio(id, data)}
              salvando={salvandoTreino}
              podeEditar={podeGerenciarMetas}
            />
          )}

          {/* Mês fechado: tudo aqui é só leitura (ou o aviso de quem passa por cima). */}
          {fechamento.fechado && (
            <div className={cn(
              "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm",
              fechamento.liberadoPorCargo
                ? "border-amber-500/40 bg-amber-500/10"
                : "border-border bg-muted/30",
            )}>
              <CadeadoMes mensagem={fechamento.mensagem} liberado={fechamento.liberadoPorCargo} variante="icone" />
              <p className="text-xs text-foreground">{fechamento.mensagem}</p>
            </div>
          )}

          {/* Trava de meta do setor (Fase 1 de validação) */}
          <div className={cn(
            "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm",
            metaValidada ? "border-emerald-600/30 bg-emerald-600/10" : "border-border bg-muted/20",
          )}>
            {metaValidada
              ? <Lock className="h-4 w-4 text-emerald-600 shrink-0" />
              : <LockOpen className="h-4 w-4 text-muted-foreground shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground">
                {metaValidada
                  ? `Meta validada${validacao?.validadoEm ? " em " + new Date(validacao.validadoEm).toLocaleDateString("pt-BR") : ""}`
                  : "Meta ainda não validada"}
              </p>
              <p className="text-xs text-muted-foreground">
                {metaValidada
                  ? "Ninguém edita até um admin reabrir."
                  : "Só administrador/super_admin valida. Depois de validada, ninguém edita sem reabrir."}
              </p>
            </div>
            {isAdmin && !metaValidada && (
              <Button size="sm" variant="outline" className="gap-1.5 shrink-0"
                disabled={validandoAcao} onClick={handleValidarMeta}>
                <ShieldCheck className="h-3.5 w-3.5" /> Validar meta do setor
              </Button>
            )}
            {isAdmin && metaValidada && !mostrarReabrir && (
              <Button size="sm" variant="outline" className="gap-1.5 shrink-0"
                onClick={() => setMostrarReabrir(true)}>
                <LockOpen className="h-3.5 w-3.5" /> Reabrir
              </Button>
            )}
          </div>
          {isAdmin && metaValidada && mostrarReabrir && (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 -mt-3">
              <Input
                className="h-8 text-sm flex-1"
                placeholder="Motivo da reabertura (obrigatório)"
                value={motivoReabrir}
                onChange={e => setMotivoReabrir(e.target.value)}
              />
              <Button size="sm" disabled={validandoAcao || !motivoReabrir.trim()} onClick={handleReabrirMeta}>
                Confirmar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setMostrarReabrir(false); setMotivoReabrir(""); }}>
                Cancelar
              </Button>
            </div>
          )}

          {/* Meta do Setor */}
          <SectionCard title="Meta do Setor"
            description={`Metas globais para o setor ${setorNome} em ${MESES[mes - 1]}/${ano}`}
            icon={<Building2 className="h-4 w-4" />}>
            {loadingMetas ? <Skeleton className="h-8 w-full my-2" /> : (
              <>
                <MetaRow label={setorNome || "Setor"} sublabel="Meta consolidada do setor"
                  icon={<Building2 className="h-4 w-4" />}
                  input={getInput(setorSelecionado)}
                  onGravar={(patch) => void salvarLinha("setor", setorSelecionado, patch)}
                  onExcluir={podeExcluirLinha(setorSelecionado)
                    ? () => setExcluindo({ tipo: "setor", ids: [setorSelecionado], rotulo: `do setor ${setorNome}` })
                    : undefined}
                  estado={estadoLinhas[setorSelecionado]}
                  disabled={!podeGerenciarMetas || metaTravada}
                  mostrarHO={isPP}
                  numExtras={extraCampos.setor}
                  onChangeExtra={(i, v) => onChangeExtra(setorSelecionado, i, v)}
                  onChangeExtraHO={(i, v) => onChangeExtraHO(setorSelecionado, i, v)}
                  onChangeValor={v => onChangeValor(setorSelecionado, v)}
                  onChangeHO={v => onChangeHO(setorSelecionado, v)}
                  proporcional={getInput(setorSelecionado).proporcional}
                  onChangeProporcional={v => onChangeProporcional(setorSelecionado, v)} />
                {podeGerenciarMetas && (
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground mt-1"
                    onClick={() => setExtraCampos(p => ({ ...p, setor: p.setor + 1 }))}>
                    <Plus className="h-3.5 w-3.5" /> Adicionar {extraCampos.setor + 2}ª meta
                  </Button>
                )}
              </>
            )}
          </SectionCard>

          {/* Meta por Divisão — só no setor que tem divisões (05/11/2026) */}
          {divisoesDoSetorAtual.length > 0 && (
            <SectionCard title="Meta por Divisão"
              description={`Metas separadas dentro de ${setorNome}. A meta do setor acima continua valendo para o setor inteiro.`}
              icon={<Layers className="h-4 w-4" />} badge={divisoesDoSetorAtual.length}>
              {loadingMetas ? <Skeleton className="h-8 w-full my-2" /> : (
                <>
                  {divisoesDoSetorAtual.map(d => (
                    <MetaRow key={d.id} label={d.nome}
                      sublabel={`Divisão · ${d.equipes.length} ${d.equipes.length === 1 ? 'equipe' : 'equipes'}`
                        + (d.recebedores.length ? ` · ${d.recebedores.length} sem equipe` : '')}
                      icon={<Layers className="h-4 w-4" />}
                      input={getInput(d.id)}
                      onGravar={(patch) => void salvarLinha("divisao", d.id, patch)}
                      onExcluir={podeExcluirLinha(d.id)
                        ? () => setExcluindo({ tipo: "divisao", ids: [d.id], rotulo: `da divisão ${d.nome}` })
                        : undefined}
                      estado={estadoLinhas[d.id]}
                      disabled={!podeGerenciarMetas || metaTravada}
                      mostrarHO={isPP}
                      numExtras={extraCampos.divisao}
                      onChangeExtra={(i, v) => onChangeExtra(d.id, i, v)}
                      onChangeExtraHO={(i, v) => onChangeExtraHO(d.id, i, v)}
                      onChangeValor={v => onChangeValor(d.id, v)}
                      onChangeHO={v => onChangeHO(d.id, v)}
                      proporcional={getInput(d.id).proporcional}
                      onChangeProporcional={v => onChangeProporcional(d.id, v)} />
                  ))}
                  {podeGerenciarMetas && (
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground mt-1"
                      onClick={() => setExtraCampos(p => ({ ...p, divisao: p.divisao + 1 }))}>
                      <Plus className="h-3.5 w-3.5" /> Adicionar {extraCampos.divisao + 2}ª meta (todas as divisões)
                    </Button>
                  )}
                </>
              )}
            </SectionCard>
          )}

          {/* Meta por Equipe */}
          <SectionCard title="Meta por Equipe"
            description={`Metas individuais por equipe do setor ${setorNome}`}
            icon={<Users className="h-4 w-4" />} badge={equipes.length}>
            {loadingEquipes ? (
              <div className="space-y-2 py-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : equipes.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma equipe encontrada neste setor.</p>
            ) : (
              <div>
                {equipes.filter(eq => typeof eq?.id === "string" && eq.id.length > 0).map(eq => (
                  <MetaRow key={eq.id} label={String(eq.nome ?? "")}
                    sublabel={divisoesDoSetorAtual.length
                      ? `Equipe · ${divisaoDaEquipe(divisoesDoSetorAtual, eq.id)?.nome ?? 'sem divisão'}`
                      : "Equipe"}
                    icon={<Users className="h-4 w-4" />}
                    input={getInput(eq.id)}
                    onGravar={(patch) => void salvarLinha("equipe", eq.id, patch)}
                    onExcluir={podeExcluirLinha(eq.id)
                      ? () => setExcluindo({ tipo: "equipe", ids: [eq.id], rotulo: `da equipe ${eq.nome}` })
                      : undefined}
                    estado={estadoLinhas[eq.id]}
                    disabled={!podeGerenciarMetas || metaTravada}
                    mostrarHO={isPP}
                    numExtras={extraCampos.equipe}
                    onChangeExtra={(i, v) => onChangeExtra(eq.id, i, v)}
                    onChangeExtraHO={(i, v) => onChangeExtraHO(eq.id, i, v)}
                    onChangeValor={v => onChangeValor(eq.id, v)}
                    onChangeHO={v => onChangeHO(eq.id, v)}
                    proporcional={getInput(eq.id).proporcional}
                    onChangeProporcional={v => onChangeProporcional(eq.id, v)} />
                ))}
                {podeGerenciarMetas && (
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground mt-1"
                    onClick={() => setExtraCampos(p => ({ ...p, equipe: p.equipe + 1 }))}>
                    <Plus className="h-3.5 w-3.5" /> Adicionar {extraCampos.equipe + 2}ª meta (todas as equipes)
                  </Button>
                )}
              </div>
            )}
          </SectionCard>

          {/* Meta por Operador */}
          <SectionCard title="Meta por Operador"
            description={`Metas individuais por operador do setor ${setorNome}`}
            icon={<User className="h-4 w-4" />} badge={operadoresVisiveis.length}>
            <p className="text-[11px] text-muted-foreground pb-2">
              1ª Meta = meta do operador; da 2ª em diante, as metas extras. A comissão
              por meta usa estas faixas.
            </p>
            {/* Filtro por equipe + seleção para a meta em lote */}
            {(equipes.length > 0 || podeLote) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2 mb-1 border-b border-border">
                {podeLote && operadoresVisiveis.length > 0 && (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={todosVisiveisMarcados}
                      onChange={(e) => marcarVisiveis(e.target.checked)}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-xs text-muted-foreground">
                      {equipeFiltroOp ? "Selecionar os da equipe" : "Selecionar todos"}
                    </span>
                  </label>
                )}
                {equipes.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-xs text-muted-foreground shrink-0">Equipe:</span>
                    <Select value={equipeFiltroOp || "__todas__"}
                      onValueChange={(v) => setEquipeFiltroOp(v === "__todas__" ? "" : v)}>
                      <SelectTrigger className="h-8 w-48 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__todas__">Todas as equipes</SelectItem>
                        {equipes.map(eq => (
                          <SelectItem key={eq.id} value={eq.id}>{String(eq.nome ?? "")}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {selecionadosOp.length > 0 && (
                  <span className="text-xs font-medium text-primary">
                    {`${selecionadosOp.length} ${selecionadosOp.length === 1 ? "selecionado" : "selecionados"}`}
                  </span>
                )}
              </div>
            )}

            {/* Meta em lote: o formulário de uma linha, para todos os marcados */}
            {podeLote && selecionadosOp.length > 0 && (
              <div className="mb-2 rounded-lg border border-primary/40 bg-primary/5 px-3 pt-2 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {`Meta para ${selecionadosOp.length} ${selecionadosOp.length === 1 ? "operador selecionado" : "operadores selecionados"}`}
                  </p>
                  <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground"
                    onClick={() => setSelecionadosOp([])}>
                    Limpar seleção
                  </Button>
                </div>
                <MetaRow
                  label="Selecionados"
                  sublabel="Vale para todos os marcados"
                  icon={<Users className="h-4 w-4" />}
                  input={metaLote}
                  onGravar={() => { /* o lote só grava no Confirmar */ }}
                  disabled={aplicandoLote}
                  mostrarHO={isPP}
                  numExtras={extrasLote}
                  onChangeExtra={loteExtra}
                  onChangeExtraHO={loteExtraHO}
                  onChangeValor={loteValor}
                  onChangeHO={loteHO}
                  proporcional={metaLote.proporcional}
                  onChangeProporcional={v => mudarLote({ proporcional: v })}
                  permiteIndireta={loteComIndireta}
                  onChangeIndiretaAtiva={v => mudarLote(v
                    ? { indiretaAtiva: true }
                    : { indiretaAtiva: false, meta_indireta: "", meta_indireta_ho: "" })}
                  onChangeIndireta={v => mudarLote({ meta_indireta: v, meta_indireta_ho: fmtNum(parseBRL(v) * getHoPercentual()) })}
                  onChangeIndiretaHO={v => mudarLote({ meta_indireta_ho: v, meta_indireta: fmtNum(parseBRL(v) / getHoPercentual()) })}
                />
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground"
                    disabled={aplicandoLote}
                    onClick={() => setExtrasLote(n => n + 1)}>
                    <Plus className="h-3.5 w-3.5" /> Adicionar {extrasLote + 2}ª meta
                  </Button>
                  {selecionadosComMeta.length > 0 && (
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-destructive hover:text-destructive"
                      disabled={aplicandoLote}
                      onClick={() => setExcluindo({
                        tipo: "operador",
                        ids: selecionadosComMeta,
                        rotulo: selecionadosComMeta.length === 1
                          ? `de ${operadores.find(o => o.id === selecionadosComMeta[0])?.nome ?? "1 operador"}`
                          : `de ${selecionadosComMeta.length} operadores selecionados`,
                      })}>
                      <Trash2 className="h-3.5 w-3.5" />
                      {`Excluir a meta de ${selecionadosComMeta.length} ${selecionadosComMeta.length === 1 ? "selecionado" : "selecionados"}`}
                    </Button>
                  )}
                  <Button size="sm" className="h-8 gap-1.5 ml-auto"
                    disabled={aplicandoLote || parseBRL(metaLote.meta_valor) <= 0}
                    onClick={() => void aplicarLote()}>
                    {aplicandoLote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    {`Confirmar para ${selecionadosOp.length} ${selecionadosOp.length === 1 ? "operador" : "operadores"}`}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground pt-1">
                  Substitui a meta, as metas extras e a meta proporcional de cada selecionado.
                  {loteComIndireta && " A meta indireta vale só para quem tem Direto/Extra."}
                </p>
              </div>
            )}
            {loadingOperadores ? (
              <div className="space-y-2 py-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : operadoresVisiveis.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {operadores.length === 0
                  ? "Nenhum operador encontrado neste setor."
                  : "Nenhum operador nesta equipe."}
              </p>
            ) : (
              <div>
                {operadoresVisiveis.map(op => (
                  <MetaRow key={op.id} label={String(op.nome ?? "")}
                    sublabel={op.clonadoDe ? `Operador · clone de ${op.clonadoDe} — meta compartilhada` : "Operador"}
                    icon={<User className="h-4 w-4" />}
                    aviso={<AvisoVoltouDeFerias situacao={op.situacao} feriasAte={op.ferias_ate} />}
                    input={getInput(op.id)}
                    onGravar={(patch) => void salvarLinha("operador", op.id, patch)}
                    onExcluir={podeExcluirLinha(op.id)
                      ? () => setExcluindo({ tipo: "operador", ids: [op.id], rotulo: `de ${op.nome}` })
                      : undefined}
                    estado={estadoLinhas[op.id]}
                    disabled={!podeGerenciarMetas || metaTravada}
                    mostrarHO={isPP}
                    numExtras={extraCampos.operador}
                    onChangeExtra={(i, v) => onChangeExtra(op.id, i, v)}
                    onChangeExtraHO={(i, v) => onChangeExtraHO(op.id, i, v)}
                    onChangeValor={v => onChangeValor(op.id, v)}
                    onChangeHO={v => onChangeHO(op.id, v)}
                    proporcional={getInput(op.id).proporcional}
                    onChangeProporcional={v => aoMudarProporcionalDoOperador(op, v)}
                    diasUteis={diasUteisDaLinha(op)}
                    permiteIndireta={comDiretoExtra.has(op.id)}
                    onChangeIndiretaAtiva={v => onChangeIndiretaAtiva(op.id, v)}
                    onChangeIndireta={v => onChangeIndireta(op.id, v)}
                    onChangeIndiretaHO={v => onChangeIndiretaHO(op.id, v)}
                    selecao={podeLote ? { marcado: marcados.has(op.id), onMudar: v => marcarOperador(op.id, v) } : undefined} />
                ))}
                {podeGerenciarMetas && (
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground mt-1"
                    onClick={() => setExtraCampos(p => ({ ...p, operador: p.operador + 1 }))}>
                    <Plus className="h-3.5 w-3.5" /> Adicionar {extraCampos.operador + 2}ª meta (todos os operadores)
                  </Button>
                )}
              </div>
            )}
          </SectionCard>

          {/* ── Rodapé: o que o botão dizia, sem o botão ──────────────────
              Ele sobrevive porque a régua continua existindo: setor validado
              recusa a gravação, e sem esta linha a pessoa digitaria a meta
              inteira sem entender por que nada acontece. */}
          <div className="flex items-center gap-3 pt-2 pb-6 sticky bottom-0 bg-background/80 backdrop-blur-sm border-t border-border -mx-4 px-4 mt-2">
            <p className="flex flex-1 items-center gap-1.5 text-xs text-muted-foreground">
              {gravando ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando…</>
              ) : metaTravada ? (
                <><Lock className="h-3.5 w-3.5" /> Meta deste setor está validada — peça a
                  um admin para reabrir antes de editar.</>
              ) : !podeGerenciarMetas ? (
                <>Você não tem permissão para editar metas.</>
              ) : !setorSelecionado ? (
                <>Selecione um setor para começar.</>
              ) : (
                <><Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-500" /> Cada meta é salva
                  sozinha ao sair do campo. Campo em branco não apaga a meta de ninguém — para isso, use a lixeira da linha.</>
              )}
            </p>
          </div>
        </>
      )}
        </TabsContent>

        {podeVerComissao && (
          <TabsContent value="comissao" className="mt-0">
            {!setorSelecionado || !empresa?.id ? (
              <Card className="border-dashed">
                <CardContent className="py-10 text-center text-muted-foreground text-sm">
                  {isAdmin ? "Selecione um setor para ver a comissão." : "Você não está associado a nenhum setor."}
                </CardContent>
              </Card>
            ) : (
              <AbaComissao
                empresaId={empresa.id}
                setorId={setorSelecionado}
                setorNome={setorNome}
                ano={ano}
                mes={mes}
                isPaguePlay={isPP}
                metaTravada={metaTravada}
                motivoTrava={!metaValidada && fechamento.bloqueado ? fechamento.mensagem : undefined}
                equipes={equipes.map(e => ({ id: e.id, nome: e.nome }))}
                operadores={operadoresComissao}
                metas={metasDoMes}
              />
            )}
          </TabsContent>
        )}
      </Tabs>

      <DialogDiasDaPessoa
        aberto={editandoDias !== null}
        nome={editandoDias?.nome ?? ""}
        mes={mesChave}
        feriadosDoSetor={editandoDias ? feriadosDoSetorDe(editandoDias) : []}
        diasAtuais={editandoDias ? diasPorPessoa[editandoDias.id]?.dias ?? null : null}
        somenteLeitura={!podeEditarDiasDaPessoa}
        onSalvar={dias => (editandoDias ? salvarDiasDaPessoa(editandoDias, dias) : Promise.resolve(false))}
        onFechar={() => setEditandoDias(null)} />

      <AlertDialog open={excluindo !== null} onOpenChange={aberto => { if (!aberto && !excluindoAgora) setExcluindo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{`Excluir a meta ${excluindo?.rotulo ?? ""}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {`A meta de ${MESES[mes - 1]}/${ano} é apagada, com as metas extras e a meta indireta. Os painéis e a comissão deixam de ter essa meta. Não dá para desfazer: para voltar, é preciso digitar a meta de novo.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindoAgora}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={excluindoAgora}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); void confirmarExclusao(); }}
            >
              Excluir meta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
