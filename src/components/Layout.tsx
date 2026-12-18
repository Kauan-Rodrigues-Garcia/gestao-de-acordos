/**
 * src/components/Layout.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Layout principal da aplicação com sidebar de navegação responsiva.
 *
 * ## Funcionalidades
 * - Sidebar colapsável (desktop) / drawer (mobile)
 * - Navegação adaptativa por perfil (RBAC): exibe apenas os itens permitidos
 * - Photo de perfil em tempo real via Supabase Storage (canal Realtime)
 * - Multi-tenant: adapta logo e tema conforme `tenantSlug`
 * - Dark/Light mode via `ThemeToggle`
 * - Indicador de usuários online via `usePresence`
 *
 * @param children - Conteúdo da página atual
 *
 * @example
 * ```tsx
 * // Uso típico (já configurado em App.tsx via LayoutWrapper)
 * <Layout>
 *   <Dashboard />
 * </Layout>
 * ```
 */
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useState, useRef, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut, Menu, X, ChevronRight,
  Camera, Loader2, Trash2, Bell, MessageCircle, BarChart2, KeyRound, ArrowUpDown,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { useCargos } from '@/hooks/useCargos';
import { useTicketsAcesso } from '@/hooks/useTicketsAcesso';
import { useJornadaAbas } from '@/hooks/useJornadaAbas';
import { useOuvidoriaCofen } from '@/hooks/useOuvidoriaCofen';
import { ROUTE_PATHS, PERFIL_LABELS, PERFIL_COLORS } from '@/lib/index';
import { useTenant } from '@/lib/tenant-config';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ordenarMenu } from '@/lib/menuLateralOrdem';
import { abasDoMenu, itemAcesoDoMenu } from '@/lib/menuLateral';
import { produtoDaEmpresa } from '@/lib/produto';
import {
  gravarVersao, mobileNesteEndereco, ofereceVersaoCelular as ofereceIconeCelular, urlNoApp,
} from '@/lib/mobile/preferencia';
import { useMenuLateralOrdem } from '@/hooks/useMenuLateralOrdem';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './ThemeToggle';
import { HelpDrawer } from './HelpDrawer';
import { OnboardingTour } from './OnboardingTour';
import { DesafioMenu } from './DesafioMenu';
import { BarraDosDesafios } from './DesafioCobranca/BarraDosDesafios';
import { CorridaDaSorte } from './Corrida';
import { SorteioAoVivo } from './DesafioVale/aoVivo';
import { ChefeDeTeste } from './Corrida/guerra/ChefeDeTeste';
import { PalcoDoOrganizador } from './Corrida/admin/PalcoDoOrganizador';
import { useDesafioEmCartaz } from '@/hooks/useDesafios';
import { AvisoNotificacaoHeader } from './AvisoNotificacaoHeader';
import { BotaoSomAmbiente } from './SomAmbiente/BotaoSomAmbiente';
import { BarraAtualizacao } from './BarraAtualizacao';
import { AutorizacaoDock } from './AutorizacaoDock';
import { BolhaChat } from '@/components/Chat/BolhaChat';
import { getImpersonacaoAtiva, sairImpersonacao } from '@/services/impersonacao.service';
import { CrachaPendente } from '@/components/CrachaPendente';
import { TemaNatalContext, cenaDaRota as cenaNatalDaRota, soParado as natalSoParado, temFundo as temFundoNatal } from '@/components/Natal/tema';
import { EVENTO_REINICIAR_ABERTURA, abrirNatal, desligarNatal, useNatal } from '@/components/Natal/previa';
import { VIDEOS as VIDEOS_NATAL, marcarAbertura } from '@/components/Natal/abertura';
import { guardarAssistiu } from '@/components/Natal/assistiuAbertura';
import { MarcaNatal } from '@/components/Natal/MarcaNatal';
import { SincelosDaMarca, SincelosDoTopo } from '@/components/Natal/Sincelos';
import '@/components/Natal/enfeiteDasPaginas.css';
import { abaDoCaminho, ROTA_DO_TREM, useTelaLarga } from '@/components/Natal/trem/rota';
// A virada do ano (dezembro/2026): fase do Natal — sem trem, com a roda-gigante (`Natal/virada/fase.ts`).
import { useVirada } from '@/components/Natal/virada/fase';
// GTA VI (18 e 19/11/2026): entra no lugar do Natal por dois dias (`Vi/tema.ts`).
import { TemaViContext, escolherVi, useVi } from '@/components/Vi/tema';
import { enviarEscolhaVi } from '@/components/Vi/registroEscolha';
import { MarcaVi } from '@/components/Vi/MarcaVi';
import { useNotificacoes } from '@/providers/NotificacoesProvider';
import { useEasterEggCriadores, DURACAO_ESCURECIMENTO_MS } from '@/hooks/useEasterEggCriadores';
// O overlay continua no Layout: a comemoração explode em QUALQUER página, não
// só onde ela é criada. Só a aba de criação mudou de lugar.
import { ComemoracaoOverlay } from './comemoracao/ComemoracaoOverlay';
import { SireneOverlay } from './Sirene/SireneOverlay';
import { AvisoVotacao } from './VotacaoLideres/AvisoVotacao';
import { AvisoVotacaoOpcoes } from './VotacaoOpcoes/AvisoVotacaoOpcoes';
import { AvisoArte } from './Artes/AvisoArte';
import { AvisoPlayerVolta } from './PlayerVolta/AvisoPlayerVolta';
import { AvisoRetrospectiva } from './Retrospectiva/AvisoRetrospectiva';
import { AvisoNascimento } from './AvisoNascimento/AvisoNascimento';
import { BingoNoSistema } from '@/pages/ModoTV/bingo/jogador/BingoNoSistema';
import { BatalhaNoSistema } from '@/pages/ModoTV/batalha/jogador/BatalhaNoSistema';
import { useModoLeve } from '@/lib/modoLeve';
import { useModoLeveZeradoPeloAdmin } from '@/lib/modoLeveZerado';
import { useTermoUso } from '@/hooks/useTermoUso';
import { useMarcarAtrasados } from '@/hooks/useMarcarAtrasados';
import { ChatplayOnboardingModal } from './ChatplayOnboardingModal';
import { TrocarSenhaModal } from './TrocarSenhaModal';
import { SeletorEmpresa } from './SeletorEmpresa';
import { PainelSobDemanda } from './PainelSobDemanda';
import { BotaoCalendario } from './Calendario/BotaoCalendario';
import { BarraRolagemLateral } from './BarraRolagemLateral';
import { ligarRolagemLateral } from '@/lib/rolagemLateral';
import { comNovaTentativa } from '@/lib/sobDemanda';
import { usePrecarregarQuandoOcioso } from '@/hooks/useSobDemanda';
import { useSobreposicaoUso } from '@/providers/RastreioUsoProvider';
import { useMarca } from '@/hooks/useMarca';
import { ouvirRegraDaSessao, regraDaSessaoAtual } from '@/lib/regraDoSetor';
import { DesfazTemaDaMarca } from '@/components/TemaDaMarca';
import { avisarFotoMudou, ouvirPedidoDeFoto } from '@/lib/fotoDoPerfil';

/*
 * Painéis que só aparecem com um clique — fora do pacote de entrada.
 *
 * O Layout monta em toda página. Importados estaticamente, estes painéis (e o
 * que eles puxam: o calendário do desempenho do dia, o serviço do analítico da
 * comissão, o cálculo do desafio) eram baixados antes da primeira tela, por
 * quem nunca abriria nenhum deles. Cada um vira um pedaço próprio; ver
 * `lib/sobDemanda.ts` para a segunda tentativa e `PainelSobDemanda` para o
 * boundary e a regra de montar só depois da primeira abertura.
 *
 * NÃO importe estes módulos estaticamente em nenhum arquivo que o Layout
 * carrega: um único import estático devolve o módulo ao pacote de entrada, e o
 * build só avisa com uma linha no meio do log.
 */
const carregarDesempenhoDia  = comNovaTentativa(() => import('./DesempenhoDia'));
const carregarPainelDesafio  = comNovaTentativa(() => import('./DesafioMenu/PainelDesafio'));
const carregarRecorteFoto    = comNovaTentativa(() => import('./ModalRecortarFoto'));
const carregarEditorMenu     = comNovaTentativa(() => import('@/components/MenuLateralEditor'));
const carregarCalendario     = comNovaTentativa(() => import('./Calendario/PainelCalendario'));

const DesempenhoDia     = lazy(() => carregarDesempenhoDia().then(m => ({ default: m.DesempenhoDia })));
const PainelDesafio     = lazy(() => carregarPainelDesafio().then(m => ({ default: m.PainelDesafio })));
const ModalRecortarFoto = lazy(() => carregarRecorteFoto().then(m => ({ default: m.ModalRecortarFoto })));
const MenuLateralEditor = lazy(() => carregarEditorMenu().then(m => ({ default: m.MenuLateralEditor })));
const PainelCalendario  = lazy(() => carregarCalendario().then(m => ({ default: m.PainelCalendario })));
// Tema de Natal: as camadas só descem com ele ligado.
const carregarNatal         = comNovaTentativa(() => import('@/components/Natal/CenaNatal'));
const FundoNatal        = lazy(() => carregarNatal().then(m => ({ default: m.FundoNatal })));
const CamadaNatal       = lazy(() => carregarNatal().then(m => ({ default: m.CamadaNatal })));
const SobreposicaoNatal = lazy(() => carregarNatal().then(m => ({ default: m.SobreposicaoNatal })));
const RevoadaNatal      = lazy(() => carregarNatal().then(m => ({ default: m.RevoadaNatal })));
// A abertura do Natal (o presente, o vídeo e a mensagem): só desce para quem ainda não abriu.
const AberturaNatal     = lazy(() => comNovaTentativa(() => import('@/components/Natal/presente/AberturaNatal'))()
  .then(m => ({ default: m.AberturaNatal })));
// Os quebra-nozes (o diretor e o head da cidade no pé da janela): a agenda fica leve; os bonecos só descem na hora.
const QuebraNozesNoSistema = lazy(() => comNovaTentativa(() => import('@/components/Natal/quebraNozes/sistema'))()
  .then(m => ({ default: m.QuebraNozesNoSistema })));
const carregarBotaoMusica = comNovaTentativa(() => import('@/components/Natal/BotaoMusicaNatal'));
const BotaoMusicaNatal  = lazy(() => carregarBotaoMusica().then(m => ({ default: m.BotaoMusicaNatal })));
// O trenzinho: a camada (trilho e trem) e as faixas do alto e do pé da aba.
const carregarTrem      = comNovaTentativa(() => import('@/components/Natal/trem/sistema'));
const CamadaDoTrem      = lazy(() => carregarTrem().then(m => ({ default: m.CamadaDoTrem })));
const FaixaDoTremTopo   = lazy(() => carregarTrem().then(m => ({ default: m.FaixaDoTremTopo })));
const FaixaDoTremFim    = lazy(() => carregarTrem().then(m => ({ default: m.FaixaDoTremFim })));
const MapaDaLinha       = lazy(() => carregarTrem().then(m => ({ default: m.MapaDaLinha })));
/** A abertura chama durante o vídeo: o código do tema desce antes de ele montar atrás do bilhete. */
// A roda-gigante da virada, no alto do Analítico (só em dezembro, `Natal/virada/`).
const FaixaDaRoda       = lazy(() => comNovaTentativa(() => import('@/components/Natal/virada/FaixaDaRoda'))().then(m => ({ default: m.FaixaDaRoda })));
// A foto da roda-gigante em qualquer tela (02/12/2026): o aviso do par, com som, e a foto pronta.
const FotoDaRodaGlobal  = lazy(() => comNovaTentativa(() => import('@/components/Natal/virada/FotoDaRodaGlobal'))().then(m => ({ default: m.FotoDaRodaGlobal })));
const prepararNatal = () => Promise.all([carregarNatal(), carregarTrem(), carregarBotaoMusica()]);
// GTA VI (18 e 19/11/2026): as camadas só descem no dia.
const carregarVi     = comNovaTentativa(() => import('@/components/Vi/CenaVi'));
const FundoVi        = lazy(() => carregarVi().then(m => ({ default: m.FundoVi })));
const FaixaVi        = lazy(() => carregarVi().then(m => ({ default: m.FaixaVi })));
const SobreposicaoVi = lazy(() => carregarVi().then(m => ({ default: m.SobreposicaoVi })));
// O convite (só para quem ainda não respondeu) e o botão da música (só com o tema ligado).
const ConviteVi      = lazy(() => comNovaTentativa(() => import('@/components/Vi/ConviteVi'))().then(m => ({ default: m.ConviteVi })));
const BotaoMusicaVi  = lazy(() => comNovaTentativa(() => import('@/components/Vi/BotaoMusicaVi'))().then(m => ({ default: m.BotaoMusicaVi })));
/*
 * A lista e o filtro mudaram de casa: `src/lib/menuLateral.ts`.
 *
 * O editor de ordem precisa desenhar o menu de OUTRO cargo, e reescrever o
 * filtro lá dentro criaria uma segunda régua — que envelheceria na primeira aba
 * nova. Aqui ficou só o consumo.
 */

export default function Layout({ children }: { children: React.ReactNode }) {
  const { perfil, signOut } = useAuth();
  const { empresa, branding } = useEmpresa();
  // O super admin pode desligar o modo leve de todos (29/10/2026). Ver `lib/modoLeveZerado.ts`.
  useModoLeveZeradoPeloAdmin(empresa?.id);
  const tenant = useTenant();
  /* Nome e cor pela cidade do setor da pessoa (Birigui BookPlay, Marília PaguePlay). */
  const marca = useMarca();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [painelDiaAberto, setPainelDiaAberto] = useState(false);
  const [painelDesafioAberto, setPainelDesafioAberto] = useState(false);
  const [calendarioAberto, setCalendarioAberto] = useState(false);
  // A área de conteúdo: a barra de rolagem lateral flutuante mede por ela
  // (`BarraRolagemLateral`), e as fileiras de abas rolam com o mouse no app
  // inteiro (`lib/rolagemLateral.ts`). Ver o defeito de 19/10/2026 lá.
  const areaConteudo = useRef<HTMLElement>(null);
  /** O `<nav>` do menu: o mapa da linha do trenzinho mora nele. */
  const menuLateral = useRef<HTMLElement>(null);
  useEffect(() => ligarRolagemLateral(), []);
  const [fotoUrl, setFotoUrl] = useState<string | null>((perfil as { foto_url?: string | null } | null)?.foto_url ?? null);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [deletandoFoto, setDeletandoFoto] = useState(false);
  // Foto escolhida no input aguardando recorte no modal
  const [fotoParaRecorte, setFotoParaRecorte] = useState<File | null>(null);
  const [perfilPopoverOpen, setPerfilPopoverOpen] = useState(false);
  const inputFotoRef = useRef<HTMLInputElement>(null);

  // ── Auto-hide / auto-show do sidebar ────────────────────────────────────────
  // Comportamento automático é opcional: checkbox discreta no rodapé do
  // sidebar, persistida por navegador. Desligada, o sidebar só muda pelo botão.
  const [autoRecolher, setAutoRecolher] = useState<boolean>(() => {
    try { return localStorage.getItem('sidebar-auto-recolher') !== '0'; } catch { return true; }
  });
  const autoHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoShowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearAutoTimers() {
    if (autoHideTimer.current) { clearTimeout(autoHideTimer.current); autoHideTimer.current = null; }
    if (autoShowTimer.current) { clearTimeout(autoShowTimer.current); autoShowTimer.current = null; }
  }

  function toggleAutoRecolher(ativo: boolean) {
    setAutoRecolher(ativo);
    if (!ativo) clearAutoTimers();
    try { localStorage.setItem('sidebar-auto-recolher', ativo ? '1' : '0'); } catch { /* noop */ }
  }

  function handleSidebarMouseEnter() {
    if (!autoRecolher) return;
    if (autoHideTimer.current) { clearTimeout(autoHideTimer.current); autoHideTimer.current = null; }
    if (!sidebarOpen) {
      autoShowTimer.current = setTimeout(() => setSidebarOpen(true), 1000);
    }
  }

  function handleSidebarMouseLeave() {
    if (!autoRecolher) return;
    if (autoShowTimer.current) { clearTimeout(autoShowTimer.current); autoShowTimer.current = null; }
    if (sidebarOpen) {
      autoHideTimer.current = setTimeout(() => setSidebarOpen(false), 3000);
    }
  }

  useEffect(() => () => clearAutoTimers(), []);

  // ── A foto do próprio perfil no menu ─────────────────────────────────────
  // Até 09/10/2026 era Postgres Changes em `perfis` — uma assinatura por aba
  // aberta (215), conferida no banco a cada mudança de qualquer perfil, só
  // para a foto trocada em OUTRA aba aparecer nesta. Agora: quem troca a foto
  // vê na hora (`handleFotoUpload`), e as outras abas releem ao voltar a ficar
  // visíveis — no máximo uma vez a cada 10 min, e num instante sorteado dos 10 s
  // seguintes (15/10/2026: a bruxa da caça trazia todo mundo de volta à aba no
  // mesmo segundo, e esta leitura saía junto de todas as abas).
  useEffect(() => {
    if (!perfil?.id) return;
    const perfilId = perfil.id;
    let ultimaLeitura = 0;
    let timerVolta: ReturnType<typeof setTimeout> | null = null;

    const sincronizar = () => {
      ultimaLeitura = Date.now();
      void supabase.from('perfis').select('foto_url').eq('id', perfilId).maybeSingle()
        .then(({ data }) => {
          if (data?.foto_url) setFotoUrl(data.foto_url as string);
        });
    };
    const aoVoltar = () => {
      if (document.visibilityState !== 'visible' || timerVolta) return;
      if (Date.now() - ultimaLeitura <= 10 * 60_000) return;
      timerVolta = setTimeout(() => { timerVolta = null; sincronizar(); }, Math.random() * 10_000);
    };

    sincronizar();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar);
      if (timerVolta) clearTimeout(timerVolta);
    };
  }, [perfil?.id]);

  // O trenzinho de Natal pede a foto (só entra na fila quem tem): abre o menu do perfil.
  useEffect(() => ouvirPedidoDeFoto(() => setPerfilPopoverOpen(true)), []);

  async function handleFotoUpload(file: File) {
    if (!perfil?.id) return;
    if (!file.type.startsWith('image/')) { toast.error('Arquivo inválido. Envie uma imagem.'); return; }
    if (file.size > 3 * 1024 * 1024) { toast.error('Imagem muito grande. Máximo 3 MB.'); return; }
    setUploadingFoto(true);
    try {
      const ext = file.name.split('.').pop() ?? 'jpg';
      const path = `avatars/${perfil.id}.${ext}`;
      const { error: upErr } = await supabase.storage.from('perfis').upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: { publicUrl } } = supabase.storage.from('perfis').getPublicUrl(path);
      const urlFinal = publicUrl + '?t=' + Date.now();
      const { error: dbErr } = await supabase.from('perfis').update({ foto_url: urlFinal }).eq('id', perfil.id);
      if (dbErr) throw dbErr;
      setFotoUrl(urlFinal);
      avisarFotoMudou();
      toast.success('Foto de perfil atualizada!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error('Erro ao enviar foto: ' + msg);
    } finally {
      setUploadingFoto(false);
    }
  }

  async function handleDeletarFoto() {
    if (!perfil?.id || !fotoUrl) return;
    setDeletandoFoto(true);
    try {
      // Remover do banco
      const { error: dbErr } = await supabase.from('perfis').update({ foto_url: null }).eq('id', perfil.id);
      if (dbErr) throw dbErr;
      // Tentar remover do storage (best-effort)
      const ext = fotoUrl.split('?')[0].split('.').pop() ?? 'jpg';
      await supabase.storage.from('perfis').remove([`avatars/${perfil.id}.${ext}`]);
      setFotoUrl(null);
      avisarFotoMudou();
      toast.success('Foto removida!');
      setPerfilPopoverOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error('Erro ao remover foto: ' + msg);
    } finally {
      setDeletandoFoto(false);
    }
  }

  // Regra de negócio: a do setor da pessoa quando há uma (ver `lib/regraDoSetor.ts`).
  const regraDoSetor = useSyncExternalStore(ouvirRegraDaSessao, regraDaSessaoAtual);
  const isPP = regraDoSetor ? regraDoSetor === 'cofen' : (tenant.isPaguePlay || empresa?.slug === 'pagueplay');
  // Nome e logo: pela cidade do setor (`useMarca`); sem ela, como a regra.
  const marcaPaguePlay = marca ? marca.nome === 'PaguePlay' : isPP;
  const userRole = perfil?.perfil ?? 'operador';
  // O tema de Halloween (os enfeites, a mensagem de outubro, o Mural, o
  // jumpscare e o álbum de insígnias) foi para `arquivo-morto/halloween/` em
  // 03/11/2026 — o README de lá diz como devolver tudo como estava.
  const { pathname } = useLocation();
  // Modo leve (`lib/modoLeve.ts`): do Natal fica só o que é parado.
  const leve = useModoLeve();
  // Tema de Natal (novembro): só o super_admin até a liberação em Configurações;
  // depois, todo mundo, a partir do presente (`Natal/previa.ts`).
  const {
    podeVer: podeVerNatal, estilo: estiloNatal, pessoa: pessoaNatal, aberto: natalAberto,
    presenteOculto, pronto: natalPronto, video: videoNatal, desligado: natalDesligado,
  } = useNatal();
  // GTA VI (18 e 19/11/2026, `Vi/tema.ts`): no dia o tema NÃO liga sozinho —
  // aparece o convite, e só quem ativa fica com ele no lugar do Natal (sem
  // estilo, nada do Natal aparece). Quem recusa, ou desliga depois no menu de
  // temas, fica com o Natal dela, como em qualquer outro dia.
  const vi = useVi(pessoaNatal);
  const natal = vi.ligado ? null : estiloNatal;
  // `data-vi` no <html>: a folha do tema troca a fonte dos títulos (`Vi/vi.css`).
  useEffect(() => {
    if (!vi.ligado) return;
    document.documentElement.setAttribute('data-vi', '');
    return () => document.documentElement.removeAttribute('data-vi');
  }, [vi.ligado]);
  // A resposta entra na contagem de quem ativou. No localhost não: o banco é o de produção.
  useEffect(() => {
    if (import.meta.env.DEV || !vi.noDia || !vi.escolha || !perfil?.id) return;
    void enviarEscolhaVi(perfil.id, vi.escolha);
  }, [vi.noDia, vi.escolha, perfil?.id]);
  const interruptorVi = useMemo(
    () => (vi.noDia
      ? { ligado: vi.ligado, aoMudar: (ligado: boolean) => escolherVi(pessoaNatal, ligado ? 'sim' : 'nao') }
      : undefined),
    [vi.noDia, vi.ligado, pessoaNatal],
  );
  // «Tema de Natal» no menu de temas: só para quem já tem o Natal (presente aberto).
  // Com o do GTA VI na tela ele não teria efeito, então some.
  const interruptorNatal = useMemo(
    () => (podeVerNatal && natalAberto && !vi.ligado
      ? { ligado: !natalDesligado, aoMudar: (ligado: boolean) => desligarNatal(pessoaNatal, !ligado) }
      : undefined),
    [podeVerNatal, natalAberto, natalDesligado, pessoaNatal, vi.ligado],
  );
  // O tema entra no meio da abertura (atrás do bilhete), com ela ainda na tela:
  // a abertura fica montada até avisar que terminou.
  const [aberturaNatalViva, setAberturaNatalViva] = useState(false);
  // «Reiniciar a abertura» da prévia: outra chave, outra abertura, do zero.
  const [chaveAbertura, setChaveAbertura] = useState(0);
  useEffect(() => {
    const reiniciar = () => { setAberturaNatalViva(false); setChaveAbertura(k => k + 1); };
    window.addEventListener(EVENTO_REINICIAR_ABERTURA, reiniciar);
    return () => window.removeEventListener(EVENTO_REINICIAR_ABERTURA, reiniciar);
  }, []);
  const cenaNatal = useMemo(() => {
    if (!natal) return null;
    const cena = cenaNatalDaRota(pathname, natal);
    return leve ? natalSoParado(cena) : cena;
  }, [pathname, natal, leve]);
  // O trenzinho de Natal: um trem só, no mesmo relógio e nas mesmas abas para as duas regras
  // (`ROTA_DO_TREM`: Dashboard, Acordos e Analítico). Nunca no celular.
  const telaLarga = useTelaLarga();
  // Na virada (dezembro) o trem sai; no alto do Analítico entra a roda-gigante.
  const fasevirada = useVirada();
  const virada = !!natal && fasevirada;
  const tremNaAba = natal && telaLarga && !virada ? abaDoCaminho(pathname) : null;
  const rodaNaAba = virada && telaLarga && abaDoCaminho(pathname) === 'analitico';
  // O gelo debaixo da barra do topo (06/11/2026): só onde o alto da página
  // está livre. Dashboard tem o varal, Acordos o chalé e o Analítico o trilho
  // — gelo ali seria enfeite em cima de enfeite.
  const geloNoTopo = !!natal && !tremNaAba && !rodaNaAba && !(cenaNatal && (cenaNatal.luzes || cenaNatal.guirlanda || cenaNatal.chale));
  // O gorro e o azevinho no título das telas sem Natal próprio
  // (`Natal/enfeiteDasPaginas.css`). O Pix tem os dele.
  const enfeiteNoTitulo = geloNoTopo && pathname !== ROUTE_PATHS.PIX_AUTOMATICO;
  // `valorDoCargo` é o que o editor de ordem usa para desenhar o menu de OUTRO
  // cargo: ele responde «o que este cargo concede», sem aplicar exceção de
  // pessoa nenhuma — que é exatamente a pergunta de uma prévia por cargo.
  // O cadastro de cargos editado pelo painel: lido uma vez e aplicado nas
  // listas de cargo (`lib/cargos.ts`, «O cadastro vivo»).
  useCargos();
  const { temPermissao, temPermissaoExplicita, valorDoCargo, loading: permLoading } = useCargoPermissoes();
  const acessoTickets   = useTicketsAcesso();
  // Abas Acesso/Retenção do Jornada: pelo subgrupo da pessoa.
  const jornada         = useJornadaAbas();
  // Ouvidoria: só quem alcança um setor de regra Cofen (a chave e o setor).
  const ouvidoria       = useOuvidoriaCofen();
  // Mesmo estado que o painel (ChatNotificacoes) usa — antes o header tinha um
  // canal e um SELECT count próprios, que podiam divergir da lista por instantes.
  const { naoLidas, animarBadge } = useNotificacoes();
  const { precisaAceitar, loading: termoLoading } = useTermoUso();
  useMarcarAtrasados();

  /*
   * O tutorial saiu do caminho? Vem do PRÓPRIO tutorial (`onFinished`), e não
   * só de `perfil.tour_visto_em`: na conta nova o tutorial grava a data no
   * banco, mas o perfil em memória não muda — e quem espera por ele (o crachá
   * pendente) só seguia depois de recarregar a página (achado em 01/10/2026).
   */
  const [tourResolvido, setTourResolvido] = useState(false);
  const aoResolverTour = useCallback(() => setTourResolvido(true), []);
  const tourJaVisto = !!perfil?.tour_visto_em || tourResolvido;

  /*
   * A campanha que o menu anuncia.
   *
   * Gate por `analitico_sub_desafios`, e não por cargo: é a MESMA chave que
   * decide se a aba de Desafios existe, e um campo no menu para quem não pode
   * abrir a aba seria uma porta que não abre. O recorte de QUAIS campanhas
   * continua sendo da RLS (`desafios_escopo_*`), que a RPC já aplicou.
   */
  const { destaque: desafioDestaque } = useDesafioEmCartaz(
    !permLoading && temPermissao('analitico_sub_desafios'),
  );

  // (Favicon por empresa é aplicado no root em TenantThemeApplier — vale para
  //  todas as páginas, inclusive a de login.)

  // ── Chatplay modal (PaguePlay only) ─────────────────────────────────────────
  const [chatplayOnboardingOpen, setChatplayOnboardingOpen] = useState(false);

  // ── Troca de senha 1x (botão de chave) ──────────────────────────────────────
  const [senhaModalOpen, setSenhaModalOpen] = useState(false);
  const [senhaTrocadaLocal, setSenhaTrocadaLocal] = useState(false);
  const mostrarBotaoSenha = !!perfil?.id && !perfil?.senha_alterada && !senhaTrocadaLocal;

  /*
   * As abas que ESTA pessoa enxerga.
   *
   * A régua mora em `lib/menuLateral.ts` e é a mesma que o editor de ordem usa
   * para desenhar a prévia de cada cargo. Ela não é barreira de segurança:
   * quem manda no dado é a RLS.
   *
   * `permLoading` continua escondendo tudo enquanto as permissões carregam —
   * pintar o menu completo e recolher meio segundo depois é pior do que abrir
   * com ele vazio.
   */
  const produto = produtoDaEmpresa(empresa, tenant.slug);
  // O ícone do celular abre o app: operador e elite no celular; super admin em
  // qualquer aparelho, para testar (ele escolhe um operador lá dentro). Desde
  // 07/10/2026 o app mora em `app.gestaodeacordos.com.br`: fora dele o ícone
  // abre o app numa aba nova (lá a pessoa entra com a própria senha).
  const ofereceVersaoCelular = produto === 'cobranca' && ofereceIconeCelular(perfil?.perfil);

  const navItems = useMemo(() => abasDoMenu({
    cargo: userRole,
    produto,
    isPaguePlay: isPP,
    isBookplay: tenant.slug === 'bookplay',
    temPermissao: chave => !permLoading && temPermissao(chave),
    acessoTickets: acessoTickets.podeVerAba,
    abasJornada: { acesso: jornada.acesso, retencao: jornada.retencao },
    ouvidoria: ouvidoria.setores.length > 0,
    // Chave explícita: o acesso total do administrador não abre o Quadro.
    quadroPessoal: !permLoading && (userRole === 'super_admin' || temPermissaoExplicita('ver_quadro_pessoal')),
  }), [
    userRole, produto, isPP, tenant.slug, permLoading, temPermissao, temPermissaoExplicita,
    acessoTickets.podeVerAba, jornada.acesso, jornada.retencao, ouvidoria.setores.length,
  ]);

  /*
   * Ordem configuravel, aplicada DEPOIS do filtro de permissao.
   *
   * A ordem e so apresentacao: reposiciona o que a pessoa ja podia ver e nunca
   * traz de volta uma aba que o filtro acima descartou. Inverter os dois passos
   * transformaria uma preferencia visual em concessao de acesso.
   */
  const {
    ordem: ordemMenu, ordens: ordensMenu, aplicar: aplicarOrdemMenu,
  } = useMenuLateralOrdem(empresa?.id, userRole);
  const navItensOrdenados = useMemo(
    () => ordenarMenu(navItems, ordemMenu),
    [navItems, ordemMenu],
  );
  const [editorMenuAberto, setEditorMenuAberto] = useState(false);
  const itemAceso = useMemo(
    () => itemAcesoDoMenu(pathname, navItensOrdenados),
    [pathname, navItensOrdenados],
  );

  // As gavetas tapam a tela: enquanto abertas, o tempo é delas no monitoramento.
  useSobreposicaoUso('gaveta/desempenho-dia', painelDiaAberto);
  useSobreposicaoUso('gaveta/desafio', painelDesafioAberto);
  useSobreposicaoUso('gaveta/editor-menu', editorMenuAberto);
  useSobreposicaoUso('gaveta/calendario', calendarioAberto);

  /*
   * O Calendário do setor não é aba: é um botão no topo que abre o painel por
   * cima da tela (pedido de 06/10/2026). Quem vê é `ver_calendario`, nas duas
   * operações que têm setor — cobrança e Comercial.
   */
  const veCalendario = !permLoading && temPermissao('ver_calendario')
    && (produto === 'cobranca' || produto === 'comercial');
  const podeEditarMenu = perfil?.perfil === 'super_admin';

  /*
   * Pré-carrega, quando a tela assenta, só os painéis que ESTA pessoa consegue
   * abrir: desafio sem campanha em cartaz e editor de menu fora do super_admin
   * seriam download sem clique possível. O recorte de foto fica de fora — abre
   * depois de escolher um arquivo, e essa espera não se nota.
   */
  const temDesafio = !!desafioDestaque;
  const precarregarPaineis = useMemo(() => [
    carregarDesempenhoDia,
    ...(temDesafio ? [carregarPainelDesafio] : []),
    ...(podeEditarMenu ? [carregarEditorMenu] : []),
  ], [temDesafio, podeEditarMenu]);
  usePrecarregarQuandoOcioso(precarregarPaineis);

  const initials = perfil?.nome?.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() || '?';
  const nomeSetor = (perfil?.setores as { nome?: string } | undefined)?.nome || null;

  async function handleSignOut() {
    // No «Entrar como», sair é voltar à conta do super admin (ver `signOut`).
    if (getImpersonacaoAtiva()) { await sairImpersonacao(); return; }
    await signOut();
    navigate(ROUTE_PATHS.LOGIN);
  }

  /*
   * Easter Egg do logo — cinco cliques rápidos abrem o Creators Lab.
   *
   * Vive AQUI, no corpo do Layout, e os dois lugares onde o logo aparece (barra
   * lateral e gaveta do celular) compartilham o mesmo contador — o que é o
   * certo: são o mesmo logo, em telas diferentes.
   */
  /*
   * O quinto clique NÃO navega na hora.
   *
   * Ele acende o escurecimento: a tela do Gestão some devagar, e só quando
   * está preta a rota muda. Sem essa pausa, a pessoa sai de uma lista de
   * acordos e cai numa tela de terminal em um quadro — o que o olho lê como
   * defeito, não como passagem. O Lab já abre em preto, então a emenda é
   * invisível.
   */
  const [abrindoLab, setAbrindoLab] = useState(false);
  const easterEgg = useEasterEggCriadores(() => setAbrindoLab(true));
  // Fora do ar para todos desde 28/10/2026 (Cleber): só o super admin abre o
  // Lab. Para os outros o logo volta a ser só o logo.
  const labLiberado = perfil?.perfil === 'super_admin';

  useEffect(() => {
    if (!abrindoLab) return;
    const t = setTimeout(() => navigate(ROUTE_PATHS.CREATORS_LAB), DURACAO_ESCURECIMENTO_MS);
    return () => clearTimeout(t);
  }, [abrindoLab, navigate]);

  /**
   * O conteúdo da barra lateral é um ELEMENTO, não um componente.
   *
   * Era `const SidebarContent = () => (…)`, declarado no corpo do Layout e usado
   * como `<SidebarContent />`. Um componente declarado dentro de outro ganha
   * identidade nova a cada render, e o React trata identidade nova como TIPO
   * novo: desmonta a barra inteira e monta outra no lugar. A cada troca de rota,
   * a cada notificação que chega, a cada tecla digitada em qualquer estado deste
   * componente.
   *
   * Foi o que produziu o defeito visual relatado — "troco de tela e somem todas
   * as letras do menu". Os rótulos são `motion.span` com
   * `initial={{ opacity: 0 }}`: remontar reinicia cada um do zero, e uma
   * animação interrompida no meio (ou iniciada com a aba em segundo plano, onde
   * o navegador congela o `requestAnimationFrame` que a move) fica parada em
   * `opacity: 0`. O texto some e só volta na próxima remontagem — que é o que
   * "trocar de aba de novo" provocava.
   *
   * Como elemento, a barra é reconciliada pela posição na árvore: o estado, o
   * scroll da navegação e as animações sobrevivem à troca de rota.
   *
   * O mesmo elemento aparece em dois lugares (desktop e gaveta do celular).
   * Elemento React é descrição imutável, não instância — cada lugar reconcilia o
   * seu, sem interferência.
   */
  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-5 border-b border-sidebar-border', natal && 'relative z-[3]')}>
        {/* Natal: o gelo debaixo da marca, só com o menu aberto. */}
        {natal && (sidebarOpen || mobileOpen) && <SincelosDaMarca />}
        {/* O logo continua sendo só o logo. O clique não navega, não abre menu
            e não impede nada — só é contado. Quem clicar uma vez sem querer não
            percebe diferença nenhuma (ver `useEasterEggCriadores`). */}
        <button
          type="button"
          onClick={labLiberado ? easterEgg.aoClicar : undefined}
          title={branding.appName}
          aria-label={branding.appName}
          className={cn(
            'w-8 h-8 flex-shrink-0 flex items-center justify-center rounded transition-transform',
            labLiberado && easterEgg.descoberto && 'creators-logo-marca',
            // Reação progressiva: nada, nada, leve, falha curta, interferência.
            labLiberado && easterEgg.estagio === 2 && 'scale-105',
            labLiberado && easterEgg.estagio === 3 && 'creators-logo-eco',
            labLiberado && easterEgg.estagio === 4 && 'creators-logo-forte',
          )}
        >
          {marcaPaguePlay
            ? <img src="/logo-pagueplay.png" alt="Logo PaguePLAY" className="w-8 h-8 object-contain" />
            : <img src="/logo-bookplay.png" alt="Logo BookPlay" className="w-8 h-8 object-contain" />
          }
        </button>
        <AnimatePresence>
          {(sidebarOpen || mobileOpen) && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-hidden">
              {vi.ligado
                ? <MarcaVi nome={branding.appName} />
                : natal
                ? <MarcaNatal nome={branding.appName} leve={leve} />
                : (
                  <div>
                    <p className="font-bold text-sm text-sidebar-foreground leading-none">{branding.appName}</p>
                    {marca && <p className="text-[11px] text-sidebar-foreground/70 leading-none mt-1">{marca.nome}</p>}
                  </div>
                )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav */}
      <nav ref={menuLateral} className={cn('flex-1 px-2 py-3 space-y-0.5 overflow-y-auto', natal && telaLarga && 'relative')}>
        {/* O mapa da linha do trenzinho de Natal: a linha na beirada do menu, as estações nas abas da rota. */}
        {natal && telaLarga && !virada && <Suspense fallback={null}><MapaDaLinha rota={ROTA_DO_TREM} nav={menuLateral} /></Suspense>}
        {navItensOrdenados.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setMobileOpen(false)}
            // Um item aceso por vez: o de caminho mais específico. Ver
            // `itemAcesoDoMenu` — o prefixo do NavLink acendia «Vendas» em
            // toda sub-rota de /vendas.
            className={() => cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
              item.to === itemAceso
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              // GTA VI (18 e 19/11/2026): a aba acesa ganha o tubo de neon.
              vi.ligado && item.to === itemAceso && 'vi-aceso',
            )}
          >
            <item.icon className="w-4 h-4 flex-shrink-0" />
            <AnimatePresence>
              {(sidebarOpen || mobileOpen) && (
                // `data-alvo-feitico`: a cabeçada do Cavalo da Guerra derruba o nome (só visual, ver Corrida/guerra/alvos.js).
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 truncate" data-alvo-feitico="aba">
                  {item.label}
                </motion.span>
              )}
            </AnimatePresence>
          </NavLink>
        ))}

        {/*
          Editar a ordem do menu. So super_admin, e dentro do <nav> de
          proposito: o botao edita esta lista, entao mora nela. Com a barra
          recolhida sobra so o icone, como nos demais itens.
        */}
        {podeEditarMenu && (
          <button
            type="button"
            onClick={() => setEditorMenuAberto(true)}
            title="Editar a ordem do menu"
            className={cn(
              'flex w-full items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
              'text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground',
            )}
          >
            <ArrowUpDown className="w-4 h-4 flex-shrink-0" />
            <AnimatePresence>
              {(sidebarOpen || mobileOpen) && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 truncate text-left">
                  Editar menu
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        )}

      </nav>

      <Separator className="bg-sidebar-border" />

      {/*
        A campanha em cartaz — logo ACIMA do Desempenho do Dia.

        As duas são a mesma coisa em espírito: o que a pessoa quer olhar de
        relance sem sair da tela em que está. A diferença é que esta é uma
        imagem — o GIF que quem montou a campanha escolheu —, e uma imagem
        convida a clicar de um jeito que um ícone não.

        Some sozinho quando não há campanha no ar, quando a campanha não pediu
        para ser fixada, ou para quem a régua de `desafios_escopo_*` não
        alcança — a RPC já devolve vazio nesses casos, e a decisão é da RLS.
      */}
      {desafioDestaque && (
        <DesafioMenu
          desafio={desafioDestaque}
          expandido={sidebarOpen || mobileOpen}
          aberto={painelDesafioAberto}
          onToggle={() => setPainelDesafioAberto(v => !v)}
        />
      )}

      {/*
        Desempenho do Dia — nas DUAS operações desde a versão 2.0.
        Era exclusivo da PaguePlay porque só ela tinha H.O.; o painel agora lê o
        analítico, que a BookPlay também alimenta, e o alternador de unidade é
        que fica escondido lá.

        Gate por permissão e não por slug: é a mesma fonte da aba Analítico, e
        quem não pode ver o Analítico não deveria ver o dia dele por outra porta.
      */}
      {temPermissao('ver_analitico') && (
        <div className="px-2 pt-2">
          <button
            onClick={() => setPainelDiaAberto(v => !v)}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
              painelDiaAberto
                ? 'bg-violet-500/15 text-violet-500'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
            )}
            title="Desempenho do Dia"
          >
            <BarChart2 className="w-4 h-4 flex-shrink-0" />
            <AnimatePresence>
              {(sidebarOpen || mobileOpen) && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 truncate text-left"
                >
                  Desempenho do Dia
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      )}

      {/*
        A Comissão saiu do menu em 14/09/2026: voltou a ser card do Dashboard, ao
        lado do «Progresso da meta» (`CardComissaoDashboard`). A liderança
        consulta a dos operadores na aba Comissão da tela de Metas.
      */}

      {/* Recolhimento automático do sidebar (desktop) — discreto */}
      {sidebarOpen && (
        <label className="hidden md:flex items-center gap-2 px-5 pt-2 cursor-pointer select-none text-[11px] text-sidebar-foreground/45 hover:text-sidebar-foreground/75 transition-colors">
          <input
            type="checkbox"
            checked={autoRecolher}
            onChange={e => toggleAutoRecolher(e.target.checked)}
            className="h-3 w-3 accent-primary cursor-pointer"
          />
          Recolher automaticamente
        </label>
      )}

      {/* User info */}
      <div className="p-3">
        <div className={cn('flex items-center gap-3 p-2 rounded-lg', (sidebarOpen || mobileOpen) ? 'bg-sidebar-accent' : 'justify-center')}>
          <Avatar className="w-8 h-8 flex-shrink-0">
            {fotoUrl && <AvatarImage src={fotoUrl} alt={perfil?.nome ?? ''} className="object-cover" />}
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">{initials}</AvatarFallback>
          </Avatar>
          <AnimatePresence>
            {(sidebarOpen || mobileOpen) && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-sidebar-foreground truncate">{perfil?.nome ?? '...'}</p>
                <p className="text-xs text-sidebar-foreground/60 flex items-center gap-1">
                  <span className={cn('inline-block px-1.5 py-0 rounded text-[10px] font-medium', PERFIL_COLORS[userRole])}>
                    {PERFIL_LABELS[userRole]}
                  </span>
                  {nomeSetor && <span className="truncate">· {nomeSetor}</span>}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          {(sidebarOpen || mobileOpen) && (
            <Button variant="ghost" size="icon" className="w-7 h-7 text-sidebar-foreground/50 hover:text-destructive flex-shrink-0" onClick={handleSignOut}>
              <LogOut className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const conteudo = (
    <main ref={areaConteudo} data-natal-enfeite={enfeiteNoTitulo ? '' : undefined} className={cn('flex-1 overflow-y-auto', natal && 'relative', (tremNaAba || rodaNaAba) && 'isolate', (cenaNatal && temFundoNatal(cenaNatal)) || vi.ligado ? 'z-[1] bg-transparent' : 'bg-background')}>
      {/* GTA VI (18 e 19/11/2026), em toda aba: a faixa do alto abre o espaço da arte, que fica atrás e troca sozinha. */}
      {vi.ligado && <Suspense fallback={null}><FaixaVi /></Suspense>}
      {/* As camadas do Natal moram no alto do conteúdo e rolam com a página. */}
      {cenaNatal && <Suspense fallback={null}><CamadaNatal cena={cenaNatal} leve={leve} /></Suspense>}
      {/* O trem corre por trás do conteúdo (`isolate` no <main> segura o z-index dele)
          e aparece inteiro nas faixas do alto e do pé. */}
      {tremNaAba && (
        <Suspense fallback={null}>
          <CamadaDoTrem aba={tremNaAba} rota={ROTA_DO_TREM} raiz={areaConteudo} leve={leve} />
          <FaixaDoTremTopo aba={tremNaAba} rota={ROTA_DO_TREM} />
        </Suspense>
      )}
      {rodaNaAba && <Suspense fallback={null}><FaixaDaRoda meuId={perfil?.id ?? null} leve={leve} /></Suspense>}
      {virada && perfil?.id && <Suspense fallback={null}><FotoDaRodaGlobal meuId={perfil.id} /></Suspense>}
      {children}
      {tremNaAba && <Suspense fallback={null}><FaixaDoTremFim aba={tremNaAba} rota={ROTA_DO_TREM} meuId={perfil?.id ?? null} /></Suspense>}
      <BarraRolagemLateral raiz={areaConteudo} />
    </main>
  );

  return (
    <TemaNatalContext.Provider value={natal}>
    <TemaViContext.Provider value={vi.ligado}>
    <DesfazTemaDaMarca />
    <div className="flex h-screen bg-background overflow-hidden">
      {/* O fio de 2 px que substituiu os esqueletos de releitura. Fica fora do
          fluxo e acima de tudo: aparecer e sumir não move um pixel do conteúdo,
          e ele só acende quando a busca passa de 320 ms. */}
      <BarraAtualizacao />

      {/* Desktop Sidebar. `data-chefona-livre`: com o Cavalo da Guerra na tela, o
          clique na barra lateral continua sendo clique (e não tiro). */}
      <motion.aside
        data-chefona-livre=""
        animate={{ width: sidebarOpen ? 240 : 64 }}
        transition={{ duration: 0.2, ease: 'easeInOut' }}
        className="hidden md:flex flex-col bg-sidebar border-r border-sidebar-border overflow-hidden flex-shrink-0"
        onMouseEnter={handleSidebarMouseEnter}
        onMouseLeave={handleSidebarMouseLeave}
      >
        {sidebarContent}
      </motion.aside>

      {/* Mobile Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setMobileOpen(false)} />
            <motion.aside data-chefona-livre="" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed left-0 top-0 bottom-0 w-64 bg-sidebar border-r border-sidebar-border z-50 md:hidden">
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className={cn('relative h-14 border-b border-border bg-card flex items-center px-4 gap-3 flex-shrink-0', geloNoTopo && 'z-[12]', vi.ligado && 'vi-topo')}>
          {geloNoTopo && <SincelosDoTopo />}
          <Button variant="ghost" size="icon" className="w-8 h-8 shrink-0"
            onClick={() => {
              if (window.innerWidth >= 768) {
                clearAutoTimers();
                setSidebarOpen(prev => !prev);
              } else {
                setMobileOpen(prev => !prev);
              }
            }}>
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </Button>

          {/* O Calendário do setor: o mês e o que há hoje, a um clique. */}
          <BotaoCalendario
            empresaId={empresa?.id}
            perfilId={perfil?.id}
            meuSetorId={perfil?.setor_id ?? null}
            ativo={veCalendario}
            onAbrir={() => setCalendarioAberto(true)}
          />

          {/* O aviso de notificação nova mora AQUI, no vão que já era vazio
              entre o menu e o bloco de ações — e é ele mesmo que faz o papel do
              antigo `flex-1`. Assim o aviso não pode cobrir botão nenhum: ele é
              um item de flex, não um card flutuante. Ver o cabeçalho do
              arquivo para o que isso substituiu. */}
          <AvisoNotificacaoHeader />

          {/* Os desafios na barra: o Desafio Cobrança (a folga; quem vê, o
              banco decide) e o desafio do dia de quem participa (mesma chave
              da aba Desafios). Com os dois, o ⇄ escolhe qual fica à vista.
              Ver `DesafioCobranca/BarraDosDesafios.tsx`. */}
          <BarraDosDesafios ativoDia={!permLoading && temPermissao('analitico_sub_desafios')} />

          {/* `shrink-0`: o bloco de ações tem tamanho próprio e não cede espaço
              para o aviso. Quem aperta quando a janela encolhe é o aviso, que
              trunca o texto — nunca os botões. */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Troca de empresa — só super_admin, e o componente some sozinho
                para os demais e durante impersonação. */}
            <SeletorEmpresa />
            {/* Chatplay config — PaguePlay only */}
            {isPP && (
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  'w-8 h-8 relative',
                  perfil?.tampermonkey_configured
                    ? 'text-violet-500 hover:text-violet-600'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                title={perfil?.tampermonkey_configured ? 'Chatplay configurado' : 'Configurar Chatplay'}
                onClick={() => setChatplayOnboardingOpen(true)}
              >
                <MessageCircle className="w-4 h-4" />
                {!perfil?.tampermonkey_configured && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-violet-500" />
                )}
              </Button>
            )}
            {/* Trocar senha 1x — some após a primeira troca */}
            {mostrarBotaoSenha && (
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 relative text-amber-700 dark:text-amber-500 hover:text-amber-800 dark:hover:text-amber-600"
                title="Alterar minha senha"
                aria-label="Alterar minha senha"
                onClick={() => setSenhaModalOpen(true)}
              >
                <KeyRound className="w-4 h-4" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500" />
              </Button>
            )}
            {/* Som ambiente — as músicas de fábrica, o YouTube e a rádio. O
                motor vive fora do React — trocar de página não para a música.
                Ver `components/SomAmbiente/motor.ts`. Desde 23/10/2026 só o
                super_admin tem o player; até 03/11/2026 ele vinha com o tema
                de Halloween (só em outubro) e os demais viam a lápide
                `PlayerSeFoi`, que foi para o arquivo morto com o tema. Para
                devolver aos demais, monte `<BotaoSomAmbiente>` sem `completo`
                (a versão enxuta, sem YouTube e com volume até 50%). */}
            {userRole === 'super_admin' && <BotaoSomAmbiente perfilId={perfil?.id} completo />}
            {/* Música de Natal — a mesma para todos, ao mesmo tempo
                (`Natal/musica.ts`). Para o super_admin, fica ao lado do player. */}
            {natal && (
              <Suspense fallback={<span className="h-8 w-8 shrink-0" />}>
                <BotaoMusicaNatal />
              </Suspense>
            )}
            {/* GTA VI (18 e 19/11/2026): a música do tema mora no mesmo lugar da de Natal. */}
            {vi.ligado && (
              <Suspense fallback={<span className="h-8 w-8 shrink-0" />}>
                <BotaoMusicaVi />
              </Suspense>
            )}
            {/* Sino — indica novas sem abrir o painel.
                O sino BALANÇA e o número PULSA quando chega notificação: o
                badge sozinho, num canto de 16 px, passava despercebido em quem
                está olhando para o meio da tela. `animarBadge` vem do provider
                e dura 900 ms. */}
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 text-muted-foreground hover:text-foreground relative"
              title={naoLidas > 0 ? `${naoLidas} notificação${naoLidas > 1 ? 'ões' : ''} não lida${naoLidas > 1 ? 's' : ''}` : 'Notificações'}
              aria-label={`Notificações${naoLidas > 0 ? ` — ${naoLidas} não lida${naoLidas > 1 ? 's' : ''}` : ''}`}
              data-notif-sino
              onClick={() => document.querySelector<HTMLButtonElement>('[data-notif-trigger]')?.click()}
            >
              <Bell className={`w-4 h-4 ${animarBadge ? 'animate-sino' : ''}`} />
              {naoLidas > 0 && (
                <>
                  {/* Halo que se expande uma vez, atrás do número. */}
                  {animarBadge && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-destructive/50 animate-ping" />
                  )}
                  <span
                    className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-destructive text-[9px] font-bold text-white flex items-center justify-center leading-none ring-2 ring-background transition-transform duration-200 ${animarBadge ? 'scale-125' : 'scale-100'}`}
                  >
                    {naoLidas > 99 ? '99+' : naoLidas}
                  </span>
                </>
              )}
            </Button>
            <HelpDrawer />
            <ThemeToggle natal={interruptorNatal} vi={interruptorVi} />
            {/* Perfil no header — clicável para upload de foto */}
            <Popover open={perfilPopoverOpen} onOpenChange={setPerfilPopoverOpen}>
              <PopoverTrigger asChild>
                {/* `text-left` não é detalhe: botão centraliza o texto por padrão,
                    e com o nome e a linha do cargo de larguras diferentes o nome
                    ficava deslocado para dentro. As duas linhas têm altura fixa
                    (16 px) e a foto tem a altura das duas — daí o alinhamento. */}
                <button className="flex min-w-0 items-center gap-2.5 pl-2 border-l border-border text-left hover:opacity-80 transition-opacity cursor-pointer" title="Clique para alterar foto de perfil">
                  <div className="relative shrink-0">
                    <Avatar className="w-8 h-8">
                      {fotoUrl && <AvatarImage src={fotoUrl} alt={perfil?.nome ?? ''} className="object-cover" />}
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">{initials}</AvatarFallback>
                    </Avatar>
                    <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-background border border-border rounded-full flex items-center justify-center">
                      <Camera className="w-2 h-2 text-muted-foreground" />
                    </span>
                  </div>
                  {/* Só a partir de 1024 px: abaixo disso a barra não cabe e o
                      sair era empurrado para fora (19/10/2026). */}
                  <div className="hidden min-w-0 flex-col gap-0.5 lg:flex">
                    <p className="max-w-[220px] truncate text-xs font-semibold leading-4 text-foreground">{perfil?.nome ?? 'Carregando...'}</p>
                    <p className="flex h-4 min-w-0 items-center gap-1 text-[11px] leading-4 text-muted-foreground">
                      <span className={cn('inline-flex h-4 shrink-0 items-center whitespace-nowrap rounded border px-1.5 text-[10px] font-medium leading-none', PERFIL_COLORS[userRole])}>
                        {PERFIL_LABELS[userRole]}
                      </span>
                      {nomeSetor && <span className="max-w-[200px] truncate" title={nomeSetor}>· {nomeSetor}</span>}
                    </p>
                  </div>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-4" align="end">
                <div className="space-y-3">
                  <p className="text-sm font-semibold">Foto de perfil</p>
                  {/* Preview */}
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="w-14 h-14">
                        {fotoUrl && <AvatarImage src={fotoUrl} alt={perfil?.nome ?? ''} className="object-cover" />}
                        <AvatarFallback className="bg-primary text-primary-foreground text-lg font-bold">{initials}</AvatarFallback>
                      </Avatar>
                    </div>
                    <div>
                      <p className="text-xs font-medium">{perfil?.nome}</p>
                      <p className="text-[11px] text-muted-foreground">{perfil?.email}</p>
                    </div>
                  </div>
                  {/* Upload */}
                  <input
                    ref={inputFotoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        if (!file.type.startsWith('image/')) {
                          toast.error('Arquivo inválido. Envie uma imagem.');
                        } else {
                          // Abre o modal de recorte antes do upload
                          setFotoParaRecorte(file);
                        }
                      }
                      e.target.value = '';
                    }}
                  />
                  <Button
                    className="w-full gap-2"
                    size="sm"
                    disabled={uploadingFoto}
                    onClick={() => inputFotoRef.current?.click()}
                  >
                    {uploadingFoto ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Enviando...</>
                    ) : (
                      <><Camera className="w-3.5 h-3.5" /> {fotoUrl ? 'Alterar foto' : 'Adicionar foto'}</>
                    )}
                  </Button>
                  {fotoUrl && (
                    <Button
                      variant="outline"
                      className="w-full gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      size="sm"
                      disabled={deletandoFoto}
                      onClick={handleDeletarFoto}
                    >
                      {deletandoFoto ? (
                        <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Removendo...</>
                      ) : (
                        <><Trash2 className="w-3.5 h-3.5" /> Excluir foto</>
                      )}
                    </Button>
                  )}
                  <p className="text-[11px] text-muted-foreground text-center">
                    JPG, PNG ou GIF · Máx. 3 MB
                  </p>
                </div>
              </PopoverContent>
            </Popover>

            {ofereceVersaoCelular && (
              <Button
                variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground"
                title="Versão para celular" aria-label="Versão para celular"
                onClick={() => {
                  if (mobileNesteEndereco()) { gravarVersao('mobile'); navigate(ROUTE_PATHS.MOBILE); }
                  else window.open(urlNoApp(ROUTE_PATHS.MOBILE), '_blank', 'noopener');
                }}
              >
                <Smartphone className="w-4 h-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground hover:text-destructive" onClick={handleSignOut}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </header>

        {/* A Corrida da Sorte (20/10/2026): a escolha do bichinho, o convite e o
            palco aparecem por cima de tudo, só para quem foi chamado. Leve: o
            palco só desce quando a pessoa está numa corrida. Ver `Corrida/index.tsx`. */}
        <CorridaDaSorte />
        {/* O sorteio ao vivo do Desafio do Vale (26/11/2026): só para quem está na plateia. */}
        <SorteioAoVivo />
        {/* O «Testar o Cavalo da Guerra só na minha tela» do card da Corrida (só monta com o teste solto). */}
        <ChefeDeTeste />
        {/* O «Assistir» e o «Testar só na minha tela» do card da Corrida: aqui, trocar de aba não fecha. */}
        <PalcoDoOrganizador />

        {/* Expand toggle */}
        <button
          onClick={() => { clearAutoTimers(); setSidebarOpen(!sidebarOpen); }}
          className="hidden md:flex absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-card border border-border rounded-full items-center justify-center shadow-sm z-10 hover:bg-accent transition-colors"
          style={{ left: sidebarOpen ? '228px' : '52px' }}
        >
          <ChevronRight className={cn('w-3 h-3 transition-transform', sidebarOpen && 'rotate-180')} />
        </button>

        {/* Caixa própria para as camadas do tema: a coluna de fora não pode
            virar `relative`, senão o botão de recolher o menu muda de lugar.
            Fica sempre, com ou sem Natal: trocar a caixa quando o tema entra
            (atrás do bilhete da abertura) montava a página de novo. */}
        <div className="relative flex-1 min-h-0 flex flex-col bg-background">
          {cenaNatal && <Suspense fallback={null}>{temFundoNatal(cenaNatal) && <FundoNatal cena={cenaNatal} leve={leve} />}</Suspense>}
          {vi.ligado && <Suspense fallback={null}><FundoVi /></Suspense>}
          {conteudo}
          {/* GTA VI: «Missão cumprida» ao salvar acordo, em qualquer aba. */}
          {vi.ligado && <Suspense fallback={null}><SobreposicaoVi /></Suspense>}
          {cenaNatal && (
            <Suspense fallback={null}>
              <SobreposicaoNatal cena={cenaNatal} />
            </Suspense>
          )}
          {/* O trenó do Papai Noel: de vez em quando, em qualquer aba (como os morcegos do Halloween). */}
          {natal && <Suspense fallback={null}><RevoadaNatal ativo={natal === 'detalhado' && !leve && !virada} /></Suspense>}
        </div>
        {/* Os quebra-nozes: em qualquer aba, para a cidade inteira ao mesmo tempo (`Natal/quebraNozes/sistema.tsx`). No modo leve, em quadrinhos.
            Não dependem do tema da pessoa (Cleber, 18/11/2026): aparecem com o GTA VI ativo, com o Natal desligado e com o presente fechado. */}
        {podeVerNatal && perfil?.id && (
          <Suspense fallback={null}>
            <QuebraNozesNoSistema pessoaId={perfil.id} pessoaNome={perfil.nome ?? ''} pessoaFoto={fotoUrl} setorId={perfil.setor_id ?? null} empresaId={empresa?.id ?? null} leve={leve} todasAsCidades={userRole === 'super_admin'} />
          </Suspense>
        )}
        {/* GTA VI (18 e 19/11/2026): o convite, para quem ainda não respondeu. Espera o
            termo, o tutorial e a troca de senha, e nunca aparece na impersonação
            (as mesmas travas do presente do Natal). */}
        {vi.noDia && vi.escolha === null && !!perfil?.id && !termoLoading && !precisaAceitar && tourJaVisto && perfil?.senha_troca_obrigatoria !== true && !getImpersonacaoAtiva() && (
          <Suspense fallback={null}>
            <ConviteVi
              aoAtivar={() => escolherVi(pessoaNatal, 'sim')}
              aoRecusar={() => escolherVi(pessoaNatal, 'nao')}
            />
          </Suspense>
        )}
        {/* (16/11/2026) O painel de prévia do Natal — os botões de teste do tema e dos
            quebra-nozes, que só existiam no `npm run dev` — saiu da tela a pedido do
            Cleber. O componente continua em `Natal/PreviaNatal.tsx`; os atalhos
            `?natal=…` do endereço (`Natal/previa.ts`) seguem valendo no dev. */}
        {/* O presente do Natal: uma vez por pessoa, depois do termo e do tutorial,
            e nunca na impersonação. `?natal=presente` (ou a prévia) devolve.
            Espera o banco dizer se a pessoa já abriu em outro computador. */}
        {/* A troca de senha obrigatória (senha resetada) vem antes: o presente
            fica na camada mais alta da tela e cobriria o modal (09/11/2026). */}
        {(aberturaNatalViva || (podeVerNatal && natalPronto && !natalAberto && !termoLoading && !precisaAceitar && tourJaVisto && perfil?.senha_troca_obrigatoria !== true && !getImpersonacaoAtiva())) && (
          <Suspense fallback={null}>
            <AberturaNatal
              key={chaveAbertura}
              oculto={presenteOculto}
              aoPreparar={prepararNatal}
              // O vídeo da cidade do setor: Marília vê o de Marília; o resto, o de Birigui.
              video={VIDEOS_NATAL[videoNatal]}
              aoMarcar={evento => {
                marcarAbertura(evento, videoNatal);
                // Viu inteiro: o card da música não avisa (sem esperar o banco).
                if (evento === 'assistiu') guardarAssistiu(perfil?.id);
              }}
              // `flushSync`: «a abertura segue viva» entra antes de «o presente
              // foi aberto» (que chega por `useSyncExternalStore`, num render à
              // parte) — senão um render sem as duas desmontava o bilhete.
              aoTemaEntrar={() => { flushSync(() => setAberturaNatalViva(true)); abrirNatal(pessoaNatal); marcarAbertura('liberou', videoNatal); }}
              aoTerminar={() => setAberturaNatalViva(false)}
            />
          </Suspense>
        )}
        {/* `onFinished`: o crachá pendente espera o tutorial sair do caminho,
            sem recarregar a página. */}
        <OnboardingTour
          precisaAceitar={precisaAceitar}
          termoLoading={termoLoading}
          onFinished={aoResolverTour}
        />
        {/* Crachá pendente (26/10/2026): canto de baixo à esquerda, depois do
            menu, no lugar onde ficava a pesquisa de experiência. */}
        <CrachaPendente
          liberado={!termoLoading && !precisaAceitar && tourJaVisto}
          esquerda={sidebarOpen ? 240 : 64}
        />
      </div>

      <PainelSobDemanda aberto={painelDiaAberto} nome="Desempenho do dia">
        <DesempenhoDia
          aberto={painelDiaAberto}
          onClose={() => setPainelDiaAberto(false)}
        />
      </PainelSobDemanda>

      <PainelSobDemanda aberto={calendarioAberto} nome="Calendário" onFalha={() => setCalendarioAberto(false)}>
        <PainelCalendario aberto={calendarioAberto} onClose={() => setCalendarioAberto(false)} />
      </PainelSobDemanda>

      {/* O andamento da campanha, na gaveta que o campo do menu abre. */}
      <PainelSobDemanda aberto={painelDesafioAberto} nome="Desafio">
        <PainelDesafio
          desafio={desafioDestaque}
          aberto={painelDesafioAberto}
          onClose={() => setPainelDesafioAberto(false)}
        />
      </PainelSobDemanda>


      {isPP && (
        <ChatplayOnboardingModal
          open={chatplayOnboardingOpen}
          onClose={() => setChatplayOnboardingOpen(false)}
          onConfirmed={() => setChatplayOnboardingOpen(false)}
        />
      )}

      {/* Gaveta de autorizações — canto inferior direito, em QUALQUER tela.
          Fica aqui, e não numa rota, porque autorizar é uma interrupção: do
          outro lado há um operador parado esperando, e obrigar o líder a sair
          do que está fazendo devolveria a espera que este fluxo eliminou.
          Some sozinha quando não há nada a mostrar. */}
      {/* O recuo acompanha o menu: 240 px aberto, 64 recolhido, mais 16 de
          respiro. Sem isto a gaveta abria POR CIMA do menu lateral. */}
      <AutorizacaoDock recuoEsquerda={(sidebarOpen ? 240 : 64) + 16} />
      {/* Votação da Liderança (04/11/2026): «Votar agora» / «Ver resultado» no canto. Ver `VotacaoLideres/AvisoVotacao.tsx`. */}
      <AvisoVotacao recuoEsquerda={(sidebarOpen ? 240 : 64) + 16} />
      {/* Votação de opções (16/11/2026): abre sozinha para quem vota; pílula no pé até votar. */}
      <AvisoVotacaoOpcoes />
      {/* Artes para todos (17/11/2026): o card lançado em Eventos abre sozinho, uma vez por pessoa. */}
      <AvisoArte />
      {/* O player vai voltar (30/11/2026): líder e gerência escolhem as músicas da base. */}
      <AvisoPlayerVolta />
      {/* Retrospectiva 2026 (18/12/2026): o vídeo carrega antes no computador; lançado, abre na capa e só minimiza até o fim. */}
      <AvisoRetrospectiva />
      {/* Aviso de nascimento (18/11/2026): a cegonha traz o livro só para o setor do aviso. */}
      <AvisoNascimento />

      {/* Chat interno — mesma quina do dock de autorizações, um degrau acima.
          Fica fora das rotas de propósito: conversar não é uma tela, é uma
          interrupção em cima do que a pessoa está fazendo. Some sozinho para
          quem não tem `ver_chat` (e, enquanto a trava `chat_config` estiver
          fechada, para todo mundo que não for super_admin). */}
      <BolhaChat />

      {/* Comemoração de meta — explode no topo, em qualquer página, para quem
          for do setor dos homenageados. Não bloqueia cliques. */}
      <ComemoracaoOverlay />

      {/* A sirene (29/10/2026): luz e som nos horários do setor. Ver `Sirene/sirene.ts`. */}
      <SireneOverlay />

      {/* O Bingo do Modo TV (30/10/2026): a cartela de quem está numa partida.
          Durante «Entrar como» aparece só para ver — o grito não age pela pessoa. */}
      <BingoNoSistema perfilId={perfil?.id} somenteVer={!!getImpersonacaoAtiva()} />
      {/* A Batalha Naval do Modo TV (17/12/2026): o card de quem participa. */}
      <BatalhaNoSistema menuAberto={sidebarOpen} somenteVer={!!getImpersonacaoAtiva()} />

      {/* Troca de senha 1x */}
      {perfil?.id && (
        <TrocarSenhaModal
          open={senhaModalOpen}
          onOpenChange={setSenhaModalOpen}
          perfilId={perfil.id}
          onTrocada={() => setSenhaTrocadaLocal(true)}
        />
      )}

      {/*
        Escurecimento antes do Creators Lab.
        ───────────────────────────────────────────────────────────────────────
        Três camadas em 1,15 s: o preto que engole a tela, uma interferência
        curta por cima e, no fim, o risco horizontal de tubo desligando. Quando
        o risco some, a rota já mudou e quem está atrás é o Lab.

        Fica FORA da `AnimatePresence` do resto porque não tem saída: a página
        inteira é substituída, e animar a saída de algo que vai ser desmontado
        pela navegação só gera trabalho perdido.

        O movimento aqui é curto e sem piscar, e não passa pelo controle de
        movimento do Lab — este é o Gestão, e é o único ponto em que ele mostra
        que o Lab existe.
      */}
      {abrindoLab && (
        <div className="fixed inset-0 z-[200] overflow-hidden" aria-hidden="true">
          <motion.div
            className="absolute inset-0 bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.82, ease: [0.4, 0, 0.6, 1] }}
          />
          <motion.div
            className="absolute inset-0"
            style={{
              background:
                'repeating-linear-gradient(0deg, rgba(252,238,10,.10) 0 1px, transparent 1px 4px)',
              mixBlendMode: 'screen',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.9, 0.15, 0.7, 0] }}
            transition={{ duration: 0.95, times: [0, 0.35, 0.55, 0.75, 1], ease: 'linear' }}
          />
          <motion.div
            className="absolute left-0 right-0 top-1/2 h-[2px] origin-center bg-[#FCEE0A]"
            style={{ boxShadow: '0 0 24px rgba(252,238,10,.9)' }}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: [0, 1, 1, 0.02], opacity: [0, 1, 1, 0] }}
            transition={{ delay: 0.62, duration: 0.5, times: [0, 0.3, 0.7, 1], ease: 'easeInOut' }}
          />
        </div>
      )}

      {/*
        Editor da ordem do menu. Renderizado UMA vez aqui, e nao dentro da
        barra: a barra e montada duas vezes (desktop e mobile) e dois dialogos
        com o mesmo estado brigariam pelo foco.

        Ele nao recebe mais a lista pronta: recebe o CONTEXTO e monta a previa
        de cada cargo com `abasDoMenu`, a mesma regua que pintou a barra ao
        lado. Passar a lista de quem esta editando faria a previa do operador
        mostrar as abas do super_admin.
      */}
      {podeEditarMenu && (
        <PainelSobDemanda aberto={editorMenuAberto} nome="Editor do menu">
          <MenuLateralEditor
            aberto={editorMenuAberto}
            onFechar={() => setEditorMenuAberto(false)}
            empresaId={empresa?.id}
            perfilId={perfil?.id}
            ordens={ordensMenu}
            produto={produto}
            isPaguePlay={isPP}
            isBookplay={tenant.slug === 'bookplay'}
            valorDoCargo={valorDoCargo}
            ticketsLiberadoParaLideranca={acessoTickets.liberadoParaLideranca}
            aoSalvar={aplicarOrdemMenu}
          />
        </PainelSobDemanda>
      )}

      {/* Recorte da foto de perfil antes do upload */}
      <PainelSobDemanda aberto={!!fotoParaRecorte} nome="Recorte da foto">
        <ModalRecortarFoto
          arquivo={fotoParaRecorte}
          onCancelar={() => setFotoParaRecorte(null)}
          onConfirmar={async (foto) => {
            setFotoParaRecorte(null);
            await handleFotoUpload(foto);
            setPerfilPopoverOpen(false);
          }}
        />
      </PainelSobDemanda>
    </div>
    </TemaViContext.Provider>
    </TemaNatalContext.Provider>
  );
}
