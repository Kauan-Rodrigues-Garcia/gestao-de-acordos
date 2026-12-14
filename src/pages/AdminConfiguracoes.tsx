import { useEffect, useRef, useState } from 'react';
import { useSubAbaUso } from '@/providers/RastreioUsoProvider';
import { copiarTexto } from '@/lib/clipboard';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Settings, MessageSquare, Plus, Save, Trash2, Edit, Check, Database, CheckCircle2, AlertTriangle, Copy, Building2, ShieldCheck, ClipboardList, ArrowLeftRight, Tag, FileText, Briefcase, PartyPopper, type LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { supabase, ModeloMensagem } from '@/lib/supabase';
import { toast } from 'sonner';
import { useEmpresa } from '@/hooks/useEmpresa';
import { produtoDaEmpresa } from '@/lib/produto';
import { useAuth } from '@/hooks/useAuth';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { useQuery } from '@tanstack/react-query';
import { lerPainel } from '@/components/AvisoNascimento/banco';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import AdminPermissoes from '@/pages/AdminPermissoes';
import AdminLogs from '@/pages/AdminLogs';
import AdminDiretoExtra from '@/pages/AdminDiretoExtra';
import AdminTags from '@/components/admin/AdminTags';
import AcessoMultiempresa from '@/components/admin/AcessoMultiempresa';
import LiberacaoChat from '@/components/admin/LiberacaoChat';
import SenhaInicialLiberacaoConfig from '@/components/admin/SenhaInicialLiberacaoConfig';
import CrachaPedidoConfig from '@/components/admin/CrachaPedidoConfig';
import AdminDocumentacoes from '@/pages/AdminDocumentacoes';
import AdminCargos from '@/components/admin/AdminCargos';
import ImportarAcordosCard from '@/components/admin/ImportarAcordosCard';
import AbaEventos from '@/components/admin/AbaEventos';

/**
 * Link do SQL Editor. No Supabase Cloud ele sai do próprio endereço do projeto;
 * no Supabase do servidor da empresa (Studio self-hosted) vem de VITE_SUPABASE_STUDIO_URL.
 */
function linkSqlEditor(): string {
  const studio = import.meta.env.VITE_SUPABASE_STUDIO_URL?.trim().replace(/\/+$/, '');
  if (studio) return `${studio}/project/default/sql/new`;
  const ref = import.meta.env.VITE_SUPABASE_URL?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
  return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : 'https://supabase.com/dashboard';
}

const MIGRATION_SQL = `ALTER TABLE public.acordos
  ADD COLUMN IF NOT EXISTS instituicao TEXT;

CREATE INDEX IF NOT EXISTS idx_acordos_instituicao
  ON public.acordos(instituicao)
  WHERE instituicao IS NOT NULL;`;

export default function AdminConfiguracoes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab') ?? 'geral';
  const [modelos, setModelos] = useState<ModeloMensagem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState<ModeloMensagem | null>(null);
  const [form, setForm] = useState({ nome: '', conteudo: '' });
  const [saving, setSaving] = useState(false);
  const { empresa, tenantSlug } = useEmpresa();
  const { perfil } = useAuth();
  const { temPermissao } = useCargoPermissoes();
  // Card "Banco de Dados / Migrations". Era `isPerfilAdmin`; agora sai do
  // painel, como o resto. Continua sendo defesa em profundidade — o
  // `ProtectedRoute` da rota já barra quem não tem `ver_configuracoes`.
  const podeVerBancoDados = temPermissao('ver_banco_dados');
  // Aba "Multiempresa": só super_admin. Esconder aqui é conveniência — quem
  // decide são as RPCs e o trigger em `perfis` (migration 20260818300000).
  const ehSuperAdmin = perfil?.perfil === 'super_admin';

  /*
   * Configurações é de toda operação, mas duas abas de dentro NÃO são.
   *
   * «Direto e Extra» classifica recebimento de acordo; «Tags» são rótulos de
   * acordo. As duas apareciam sem condição nenhuma, e o Comercial abria
   * Configurações e encontrava vocabulário de cobrança — vazio, porque o dado é
   * isolado por empresa, mas presente.
   *
   * O cabeçalho de `AdminDiretoExtra.tsx` chegava a dizer que a aba «é exibida
   * para todas as empresas». Era verdade quando «todas» eram BookPlay e
   * PaguePlay. A Fase 0 cuidou das abas do MENU; estas vivem um nível abaixo,
   * dentro da tela, e nenhuma régua as alcançava.
   */
  const ehCobranca = produtoDaEmpresa(empresa, tenantSlug) === 'cobranca';
  const podeVerGeral = temPermissao('config_sub_geral');
  const podeVerPermissoes = temPermissao('config_sub_permissoes');
  const podeVerDiretoExtra = ehCobranca && temPermissao('config_sub_direto_extra');
  const podeVerTags = ehCobranca && temPermissao('config_sub_tags');
  const podeVerLogs = temPermissao('ver_logs');
  const podeVerDocumentacoes = temPermissao('config_sub_documentacoes');
  const podeVerMultiempresa = temPermissao('config_sub_multiempresa');
  // Setores com o Ranking de quitação, e os prêmios. A função do banco confere a chave de novo.
  const podeConfigurarRankingQuitacao = ehCobranca && temPermissao('ranking_quitacao_configurar');
  /*
   * O menu da tela, por assunto (03/11/2026). Eram oito abas numa fileira, e a
   * Geral juntava de tudo: crachá, corrida, sirene, chat, ranking, banco de
   * dados, importação e modelos de mensagem, um embaixo do outro.
   *
   * Agora cada coisa mora no seu grupo, e todo evento ou gincana tem a aba
   * Eventos e gincanas. As chaves não mudaram: Eventos e Banco de dados eram
   * cards da Geral, e continuam pedindo `config_sub_geral` além da sua própria.
   */
  // O Aviso de nascimento veio da Geral (18/11/2026). Quem o acompanha é quem o
  // banco deixa (`fn_nascimento_painel`): a mesma leitura do card decide se a
  // pessoa entra em Eventos por ele — sem lista de cargo no código.
  const { data: avisosNascimento } = useQuery({
    queryKey: ['aviso-nascimento'], queryFn: lerPainel, enabled: podeVerGeral,
    refetchInterval: 60_000, staleTime: 30_000, retry: false,
  });
  const veAvisoNascimento = (avisosNascimento?.length ?? 0) > 0;
  const podeVerEventos = podeVerGeral && (ehSuperAdmin || podeConfigurarRankingQuitacao || veAvisoNascimento);
  const podeVerDados = podeVerGeral && podeVerBancoDados;
  const secoes: { titulo: string; abas: { id: string; rotulo: string; icone: LucideIcon; visivel: boolean }[] }[] = [
    { titulo: 'Operação', abas: [
      { id: 'geral', rotulo: 'Geral', icone: Settings, visivel: podeVerGeral },
      { id: 'eventos', rotulo: 'Eventos e gincanas', icone: PartyPopper, visivel: podeVerEventos },
    ] },
    { titulo: 'Acesso', abas: [
      { id: 'permissoes', rotulo: 'Permissões', icone: ShieldCheck, visivel: podeVerPermissoes },
      // Cargos: quem vê as permissões vê o cadastro; editar é do Super Admin,
      // como no banco (policies de `cargos`).
      { id: 'cargos', rotulo: 'Cargos', icone: Briefcase, visivel: podeVerPermissoes },
      { id: 'multiempresa', rotulo: 'Multiempresa', icone: Building2, visivel: podeVerMultiempresa },
    ] },
    { titulo: 'Cobrança', abas: [
      { id: 'direto_extra', rotulo: 'Direto e Extra', icone: ArrowLeftRight, visivel: podeVerDiretoExtra },
      { id: 'tags', rotulo: 'Tags', icone: Tag, visivel: podeVerTags },
    ] },
    { titulo: 'Sistema', abas: [
      { id: 'dados', rotulo: 'Banco de dados', icone: Database, visivel: podeVerDados },
      { id: 'logs', rotulo: 'Logs', icone: ClipboardList, visivel: podeVerLogs },
      { id: 'documentacoes', rotulo: 'Documentações', icone: FileText, visivel: podeVerDocumentacoes },
    ] },
  ];
  const secoesVisiveis = secoes
    .map(secao => ({ ...secao, abas: secao.abas.filter(aba => aba.visivel) }))
    .filter(secao => secao.abas.length > 0);
  const abasVisiveis = secoesVisiveis.flatMap(secao => secao.abas.map(aba => aba.id));
  const tabAtiva = abasVisiveis.includes(tabFromUrl) ? tabFromUrl : abasVisiveis[0];
  // Monitoramento de uso: a aba aberta. As de dentro (Logs, Permissões…) vêm no nível 2.
  useSubAbaUso(tabAtiva);
  const selecionarAba = (aba: string) => {
    if (!abasVisiveis.includes(aba)) return;
    const novosParametros = new URLSearchParams(searchParams);
    novosParametros.set('tab', aba);
    setSearchParams(novosParametros, { replace: true });
  };

  // ── Schema status ─────────────────────────────────────────────────────────
  const [schemaStatus, setSchemaStatus] = useState<'checking' | 'ok' | 'missing'>('checking');
  const [sqlCopiado, setSqlCopiado] = useState(false);

  useEffect(() => {
    // Evita probe desnecessário quando o usuário nem verá o card
    if (!podeVerBancoDados) return;
    (async () => {
      const { error } = await supabase.from('acordos').select('instituicao').limit(0);
      setSchemaStatus(!error ? 'ok' : 'missing');
    })();
  }, [podeVerBancoDados]);

  // Timer guardado em ref: antes era um setTimeout solto que dava setState depois
  // de sair da página, e o `.then()` sem catch deixava o botão mudo quando a
  // cópia falhava.
  const timerCopiadoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timerCopiadoRef.current) clearTimeout(timerCopiadoRef.current);
  }, []);

  async function copiarSQL() {
    const ok = await copiarTexto(MIGRATION_SQL, 'SQL copiado', 'Não foi possível copiar o SQL.');
    if (!ok) return;
    setSqlCopiado(true);
    if (timerCopiadoRef.current) clearTimeout(timerCopiadoRef.current);
    timerCopiadoRef.current = setTimeout(() => {
      timerCopiadoRef.current = null;
      setSqlCopiado(false);
    }, 3000);
  }

  async function fetchModelos(empresaId?: string) {
    if (!empresaId) {
      console.warn('[AdminConfiguracoes] empresa do site indisponível durante carregamento dos modelos');
      setModelos([]);
      setLoading(false);
      return;
    }

    const query = supabase
      .from('modelos_mensagem')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('criado_em');
    const { data } = await query;
    setModelos((data as ModeloMensagem[]) || []);
    setLoading(false);
  }

  useEffect(() => { fetchModelos(empresa?.id); }, [empresa?.id]);

  function abrirCriar() {
    setEditando(null);
    setForm({ nome: '', conteudo: '' });
    setDialogOpen(true);
  }

  function abrirEditar(m: ModeloMensagem) {
    setEditando(m);
    setForm({ nome: m.nome, conteudo: m.conteudo });
    setDialogOpen(true);
  }

  async function salvar() {
    if (!form.nome || !form.conteudo) { toast.error('Preencha todos os campos'); return; }
    setSaving(true);
    if (editando) {
      const { error } = await supabase.from('modelos_mensagem').update({ nome: form.nome, conteudo: form.conteudo }).eq('id', editando.id);
      if (!error) toast.success('Modelo atualizado!'); else toast.error('Erro ao atualizar');
    } else {
      // Sem empresa carregada o banco recusaria (empresa_id é obrigatório): mesma
      // mensagem de antes, sem a ida ao banco.
      const empresaId = empresa?.id;
      const { error } = empresaId
        ? await supabase.from('modelos_mensagem').insert({
          nome: form.nome,
          conteudo: form.conteudo,
          empresa_id: empresaId,
        })
        : { error: new Error('empresa não carregada') };
      if (!error) toast.success('Modelo criado!'); else toast.error('Erro ao criar');
    }
    setSaving(false);
    setDialogOpen(false);
    fetchModelos(empresa?.id);
  }

  async function toggleAtivo(m: ModeloMensagem) {
    await supabase.from('modelos_mensagem').update({ ativo: !m.ativo }).eq('id', m.id);
    fetchModelos(empresa?.id);
  }

  async function excluir(id: string) {
    if (!confirm('Excluir este modelo?')) return;
    await supabase.from('modelos_mensagem').delete().eq('id', id);
    toast.success('Modelo excluído');
    fetchModelos(empresa?.id);
  }

  const variaveis = ['{{nome_cliente}}', '{{nr_cliente}}', '{{valor}}', '{{vencimento}}'];

  return (
    <div className="h-full flex flex-col">
      {/* Cabeçalho */}
      <div className="px-6 pt-6 pb-0">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <Settings className="w-5 h-5 text-primary" /> Configurações
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Operação, eventos, acesso e sistema da empresa</p>
            {empresa && (
              <p className="text-xs text-muted-foreground/70 mt-1 flex items-center gap-1">
                <Building2 className="w-3 h-3" />
                Configurações de <span className="font-medium text-foreground">{empresa.nome}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Abas internas, em grupos na mesma fileira (o app já tem o menu lateral) */}
      {tabAtiva ? <Tabs value={tabAtiva} onValueChange={selecionarAba} className="flex min-h-0 flex-1 flex-col">
        <div className="px-6 border-b border-border">
          <TabsList className="h-10 bg-transparent p-0 gap-0">
            {secoesVisiveis.map((secao, i) => (
              <div key={secao.titulo} role="group" aria-label={secao.titulo} title={secao.titulo}
                className="flex h-full shrink-0 items-center">
                {/* O divisor entre os grupos: Operação | Acesso | Cobrança | Sistema */}
                {i > 0 && <span aria-hidden className="mx-1.5 h-5 w-px bg-border" />}
                {secao.abas.map(({ id, rotulo, icone: Icone }) => (
                  <TabsTrigger
                    key={id}
                    value={id}
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 h-10 text-sm gap-2"
                  >
                    <Icone className="w-4 h-4" /> {rotulo}
                  </TabsTrigger>
                ))}
              </div>
            ))}
          </TabsList>
        </div>

        {/* ─── Aba: Geral ──────────────────────────────────────────────── */}
        {podeVerGeral && <TabsContent value="geral" className="mt-0 min-w-0 flex-1 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto space-y-6">

          {/* Tema, gincana, votação ou aviso para o salão NÃO entra aqui: vai para
              «Eventos e gincanas» (`AbaEventos`). Lá estão, desde 18/11/2026,
              também o Tema de Natal, o Quebra-nozes e o Aviso de nascimento. */}

          {/* ── Pedido do crachá (26/10/2026): liga/desliga o cartão e mostra quem
              respondeu, por setor. Ligar é do super_admin; ler é de quem abre
              esta aba — `fn_cracha_pedido_painel` cobra `config_sub_geral`. */}
          <CrachaPedidoConfig />

          {/* ── Chat interno ─────────────────────────────────────────────
              A trava de LANÇAMENTO, que é outra coisa das permissões: ela
              segura até o administrador, e o painel de Cargos só passa a
              mandar depois que ela abre. Só super_admin vira — a policy
              `chat_config_update` confere de novo no banco. */}
          {ehSuperAdmin && <LiberacaoChat />}

          {/* ── Senha inicial (10/11/2026): a hora em que a troca passa a ser
              obrigatória para quem ainda estava com a senha igual para todo
              mundo, e quantos faltam. Temporário. Só super_admin — as funções
              `fn_senha_inicial_*` conferem de novo no banco. */}
          {ehSuperAdmin && <SenhaInicialLiberacaoConfig />}

          {/* Modelos de mensagem */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" /> Modelos de Mensagem WhatsApp
                </CardTitle>
                <Button size="sm" onClick={abrirCriar}>
                  <Plus className="w-4 h-4 mr-2" /> Novo Modelo
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {/* Variáveis disponíveis */}
              <div className="mb-4 p-3 bg-muted/30 rounded-lg">
                <p className="text-xs font-medium text-muted-foreground mb-2">Variáveis disponíveis para personalização:</p>
                <div className="flex flex-wrap gap-2">
                  {variaveis.map(v => (
                    <code key={v} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded font-mono">{v}</code>
                  ))}
                </div>
              </div>

              {loading ? (
                <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
              ) : (
                <div className="space-y-3">
                  {modelos.map(m => (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="border border-border rounded-lg p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-semibold text-foreground">{m.nome}</p>
                            {m.ativo && <span className="text-xs bg-success/10 text-success px-1.5 py-0.5 rounded-full">Ativo</span>}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{m.conteudo}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Switch checked={m.ativo} onCheckedChange={() => toggleAtivo(m)} />
                          <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => abrirEditar(m)}>
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive hover:bg-destructive/10" onClick={() => excluir(m.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          </div>
        </TabsContent>}

        {/* ─── Aba: Eventos e gincanas ────────────────────────────────── */}
        {podeVerEventos && <TabsContent value="eventos" className="mt-0 min-w-0 flex-1 overflow-y-auto p-6">
          <AbaEventos ehSuperAdmin={ehSuperAdmin} veAvisoNascimento={veAvisoNascimento} podeConfigurarRankingQuitacao={podeConfigurarRankingQuitacao} />
        </TabsContent>}

        {/* ─── Aba: Banco de dados ─────────────────────────────────────── */}
        {podeVerDados && <TabsContent value="dados" className="mt-0 min-w-0 flex-1 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto space-y-6">

          {/* ── Status do Banco de Dados ─────────────────────────────── */}
          {/* Gate: visível apenas para Admin e Super Admin (item #8) */}
          {podeVerBancoDados && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" /> Banco de Dados / Migrations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-lg border border-border">
                {schemaStatus === 'checking' && (
                  <div className="w-4 h-4 rounded-full border-2 border-muted-foreground border-t-primary animate-spin mt-0.5 flex-shrink-0" />
                )}
                {schemaStatus === 'ok' && (
                  <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-500 mt-0.5 flex-shrink-0" />
                )}
                {schemaStatus === 'missing' && (
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    Coluna <code className="font-mono text-xs bg-muted px-1 py-0.5 rounded">acordos.instituicao</code>
                    {schemaStatus === 'ok'   && <span className="ml-2 text-xs text-green-600 font-normal">✓ Disponível</span>}
                    {schemaStatus === 'missing' && <span className="ml-2 text-xs text-amber-600 font-normal">⚠ Pendente</span>}
                  </p>
                  {schemaStatus === 'missing' && (
                    <div className="mt-2 space-y-2">
                      <p className="text-xs text-muted-foreground">
                        A coluna <code className="font-mono">instituicao</code> ainda não existe na tabela.
                        Execute o SQL abaixo no <strong>Supabase Dashboard → SQL Editor</strong>.
                        Até lá, a instituição será salva em "Observações" como fallback.
                      </p>
                      <div className="relative">
                        <pre className="text-xs bg-muted/60 rounded p-3 font-mono overflow-x-auto whitespace-pre-wrap border border-border">
{MIGRATION_SQL}
                        </pre>
                        <Button
                          size="sm"
                          variant="outline"
                          className="absolute top-2 right-2 h-7 text-xs gap-1.5"
                          onClick={copiarSQL}
                        >
                          {sqlCopiado ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {sqlCopiado ? 'Copiado!' : 'Copiar SQL'}
                        </Button>
                      </div>
                      <a
                        href={linkSqlEditor()}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary underline underline-offset-2"
                      >
                        Abrir SQL Editor do projeto →
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          )}

          {/* Importar acordos de volta a um operador. Mesmo gate do card acima:
              só Admin/Super Admin, porque grava tabulação no nome de terceiros. */}
          {podeVerBancoDados && <ImportarAcordosCard />}

          </div>
        </TabsContent>}

        {/* ─── Aba: Permissões ─────────────────────────────────────────── */}
        {podeVerPermissoes && <TabsContent value="permissoes" className="mt-0 min-w-0 flex-1 overflow-y-auto">
          <AdminPermissoes />
        </TabsContent>}

        {/* ─── Aba: Cargos ─────────────────────────────────────────────── */}
        {podeVerPermissoes && <TabsContent value="cargos" className="mt-0 min-w-0 flex-1 overflow-y-auto p-6">
          <AdminCargos podeEditar={ehSuperAdmin} />
        </TabsContent>}

        {/* ─── Aba: Direto e Extra ─────────────────────────────────────── */}
        {podeVerDiretoExtra && (
        <TabsContent value="direto_extra" className="mt-0 min-w-0 flex-1 overflow-y-auto">
          <AdminDiretoExtra />
        </TabsContent>
        )}

        {/* ─── Aba: Tags ───────────────────────────────────────────────── */}
        {podeVerTags && (
        <TabsContent value="tags" className="mt-0 min-w-0 flex-1 overflow-y-auto p-6">
          <AdminTags />
        </TabsContent>
        )}

        {/* ─── Aba: Logs ───────────────────────────────────────────────── */}
        {podeVerLogs && (
        <TabsContent value="logs" className="mt-0 min-w-0 flex-1 overflow-y-auto">
          <AdminLogs />
        </TabsContent>
        )}

        {/* ─── Aba: Documentações LGPD ─────────────────────────────────── */}
        {podeVerDocumentacoes && <TabsContent value="documentacoes" className="mt-0 min-w-0 flex-1 overflow-y-auto">
          <AdminDocumentacoes />
        </TabsContent>}

        {/* ─── Aba: Multiempresa (só super_admin) ──────────────────────── */}
        {podeVerMultiempresa && (
        <TabsContent value="multiempresa" className="mt-0 min-w-0 flex-1 overflow-y-auto p-6">
          <AcessoMultiempresa />
        </TabsContent>
        )}

      </Tabs> : (
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
          Nenhuma aba interna de Configurações foi liberada para este cargo.
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg" aria-describedby="cfg-modelo-desc">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar Modelo' : 'Novo Modelo de Mensagem'}</DialogTitle>
            <DialogDescription id="cfg-modelo-desc" className="sr-only">{editando ? 'Editar modelo de mensagem' : 'Criar novo modelo de mensagem WhatsApp'}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Nome do Modelo *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex: Lembrete Padrão" className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Mensagem *</Label>
              <Textarea value={form.conteudo} onChange={e => setForm(f => ({ ...f, conteudo: e.target.value }))}
                placeholder="Use {{nome_cliente}}, {{nr_cliente}}, {{valor}}, {{vencimento}}"
                className="text-sm resize-none" rows={5} />
            </div>
            <div className="flex flex-wrap gap-2">
              {variaveis.map(v => (
                <button key={v} type="button"
                  onClick={() => setForm(f => ({ ...f, conteudo: f.conteudo + v }))}
                  className="text-xs bg-primary/10 text-primary hover:bg-primary/20 px-2 py-1 rounded font-mono transition-colors"
                >{v}</button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button size="sm" onClick={salvar} disabled={saving} className="gap-2">
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
