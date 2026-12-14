/**
 * src/components/ProtectedRoute.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Guards de rota baseados em autenticação e perfil (RBAC).
 *
 * ## Componentes exportados
 *
 * ### `ProtectedRoute`
 * Redireciona para `/login` se o usuário não estiver autenticado.
 * Redireciona para `/` (dashboard) se o perfil do usuário não estiver na
 * lista `roles` ou `allowedProfiles`.
 *
 * @param children        - Conteúdo protegido
 * @param roles           - Lista de perfis permitidos (ex: ['administrador'])
 * @param allowedProfiles - Sinônimo de `roles` (retrocompatibilidade)
 *
 * @example
 * ```tsx
 * // Rota acessível por qualquer usuário autenticado
 * <ProtectedRoute>
 *   <Dashboard />
 * </ProtectedRoute>
 *
 * // Rota restrita a administradores
 * <ProtectedRoute allowedProfiles={['administrador', 'super_admin']}>
 *   <AdminConfiguracoes />
 * </ProtectedRoute>
 * ```
 *
 * ### `PublicRoute`
 * Redireciona para `/` se o usuário **já estiver** autenticado.
 * Usado nas páginas de Login e Registro.
 *
 * @example
 * ```tsx
 * <PublicRoute>
 *   <Login />
 * </PublicRoute>
 * ```
 */
import { useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/lib/index';
import { Skeleton } from '@/components/ui/skeleton';
import { SeguraCortina } from '@/components/Preloader/CortinaAbertura';
import { SeguraCortinaVi } from '@/components/Vi/CortinaVi';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { useEmpresa } from '@/hooks/useEmpresa';
import { produtoDaEmpresa, produtoPermite, type Produto } from '@/lib/produto';

interface ProtectedRouteProps {
  children: React.ReactNode;
  roles?: string[];
  allowedProfiles?: string[];
  /** Chave de permissão configurável: se o usuário tiver essa permissão,
   *  ganha acesso independente do perfil (allowedProfiles fica como fallback). */
  requiredPermissao?: string;
  /**
   * Em quais PRODUTOS esta rota existe. Lista branca: sem ela, a rota vale em
   * qualquer produto — que é o padrão certo só para as rotas genéricas (perfil,
   * termos, 404).
   *
   * Existe porque esconder o item do menu não fecha porta nenhuma: até 25/08 um
   * usuário do Comercial digitava `/acordos` na barra de endereço e a tela de
   * cobrança abria, com `ver_acordos` herdado da semeadura. Menu é conforto;
   * rota é a porta.
   */
  produtos?: readonly Produto[];
  /** Mantém o layout aberto e mostra uma mensagem em vez de redirecionar. */
  mostrarSemAcesso?: boolean;
  /**
   * Para onde vai quem não tem `requiredPermissao`, mas tem a porta ao lado.
   *
   * Existe para `/`: o Assistente ADM não tem o Dashboard da cobrança, e a tela
   * inicial dele é o Dashboard – ADM. Sem isto ele entraria no sistema lendo
   * «aba não liberada». Quem decide continua sendo a chave — nada aqui pergunta
   * cargo ou setor —, e a rota de destino exige `permissao`, então não há laço.
   *
   * Aceita uma lista desde a Cantina (22/10/2026): quem atende a cantina também
   * não tem o Dashboard, e a tela inicial dele é o Painel da Cantina. A
   * primeira porta que a pessoa tem é a que vale.
   */
  alternativa?: { permissao: string; rota: string } | readonly { permissao: string; rota: string }[];
}

export function ProtectedRoute({
  children, roles, allowedProfiles, requiredPermissao, produtos, mostrarSemAcesso = false,
  alternativa,
}: ProtectedRouteProps): React.ReactElement | null {
  const { user, perfil, loading, perfilLoading } = useAuth();
  const { temPermissao, loading: permLoading } = useCargoPermissoes();
  const { empresa, tenantSlug, loading: empresaLoading } = useEmpresa();

  /*
   * O esqueleto só na PRIMEIRA carga.
   *
   * Trocar a página inteira por um esqueleto DESMONTA tudo o que estava
   * dentro, e todo estado local vai junto: a aba interna aberta, o filtro
   * escolhido, a rolagem, o formulário meio preenchido. Na primeira carga isso
   * não custa nada — não havia nada para perder. Numa recarga de fundo custa
   * tudo.
   *
   * E recarga de fundo acontece o tempo todo: o supabase-js REEMITE
   * `SIGNED_IN` quando a aba volta ao foco, e `useEmpresa` ouvia esse evento.
   * Sair do navegador e voltar levava a pessoa de volta para a primeira aba
   * interna da tela. A causa foi corrigida lá; esta guarda existe para que a
   * próxima fonte de recarga não recrie o mesmo sintoma — são três flags de
   * carregamento diferentes desembocando neste único `if`.
   */
  const jaMostrou = useRef(false);
  const perfilRequerido = roles ?? allowedProfiles;
  const carregando = loading || (requiredPermissao && permLoading) || (produtos && empresaLoading)
    || (!requiredPermissao && perfilRequerido && !perfil && perfilLoading);

  if (carregando && !jaMostrou.current) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        {/* A sessão carregando segura a cortina de abertura. */}
        <SeguraCortina />
        {/* GTA VI (18 e 19/11/2026): a cortina da Rockstar fica enquanto a sessão carrega. */}
        <SeguraCortinaVi />
        <div className="space-y-3 w-64">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
    );
  }

  /* Marca no MESMO passo em que entrega o conteúdo: um `useEffect` rodaria
     também nos caminhos que redirecionam, e a rota passaria a se lembrar de
     ter mostrado uma tela que ninguém viu. */
  const liberar = (): React.ReactElement => {
    jaMostrou.current = true;
    return <>{children}</> as React.ReactElement;
  };

  if (!user) return <Navigate to={ROUTE_PATHS.LOGIN} replace />;

  /*
   * O produto vem ANTES de cargo e permissão, porque é pergunta de outra ordem.
   *
   * Cargo e permissão respondem «esta pessoa pode ver?». Esta responde «isto
   * sequer existe aqui?». Um vendedor com `ver_acordos` ligado por engano na
   * semeadura continua fora de `/acordos`: acordo não é coisa do Comercial, e
   * nenhuma permissão faz virar.
   */
  if (produtos && !produtoPermite(produtos, produtoDaEmpresa(empresa, tenantSlug))) {
    return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
  }

  if (requiredPermissao) {
    /**
     * Uma pergunta só, feita a quem sabe responder.
     *
     * Este guard lia `permissoes[chave]` direto — o mapa do CARGO. Com isso ele
     * era cego para a exceção por pessoa das Permissões 2.0: desligar
     * `ver_analitico` para a Aline salvava certo, o menu escondia certo, e a
     * rota deixava entrar assim mesmo, porque o cargo `operador` concede.
     *
     * `temPermissao` já resolve as quatro camadas (admin → exceção da pessoa →
     * permissão do cargo → negado). Reimplementar a regra aqui foi o que fez os
     * dois lados divergirem.
     *
     * O antigo fallback para `allowedProfiles` também saiu. Ele existia para
     * chave ausente no banco, e ausência não existe mais: a migration
     * `20260815154058` preencheu todo o catálogo em todo cargo, e a trigger em
     * `empresas` faz empresa nova nascer completa. Pior, o fallback abria a
     * rota inteira quando ela não declarava `allowedProfiles` — que é o caso de
     * `/analitico`, `/campanha-facil` e `/solicitacoes-whatsapp`.
     * Ausência agora nega, como em todo o resto do sistema.
     */
    if (!temPermissao(requiredPermissao)) {
      const portas = alternativa === undefined ? [] : 'permissao' in alternativa ? [alternativa] : alternativa;
      const porta = portas.find(a => temPermissao(a.permissao));
      if (porta) {
        return <Navigate to={porta.rota} replace />;
      }
      if (mostrarSemAcesso) {
        return (
          <div className="flex min-h-[50vh] items-center justify-center p-8 text-center">
            <div>
              <p className="font-medium text-foreground">Esta aba não foi liberada para seu cargo.</p>
              <p className="mt-1 text-sm text-muted-foreground">Escolha no menu uma das abas disponíveis.</p>
            </div>
          </div>
        );
      }
      return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
    }
    return liberar();
  }

  // Sem requiredPermissao: verificação por perfil (comportamento original)
  // Sem perfil não há cargo para conferir — e a rota NÃO libera. Até 30/10/2026
  // o `perfil &&` deixava passar: com o perfil carregando ou que não veio
  // (internet ruim), Modo TV e Creators Lab abriam para qualquer pessoa logada.
  if (perfilRequerido) {
    if (!perfil) return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
    if (perfil.perfil !== 'super_admin' && !perfilRequerido.includes(perfil.perfil)) {
      return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
    }
  }

  return liberar();
}

export function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        {/* A sessão carregando segura a cortina de abertura. */}
        <SeguraCortina />
        <SeguraCortinaVi />
        <div className="space-y-3 w-64">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  if (user) return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
  return <>{children}</>;
}
